// In-memory backend for browser tests. Mirrors the server's PERMISSION rules (not its SQL): shift gating, role limits, owner-only reports.
import { DEFAULT_RULES, priceFor, roundMinutes, dayPassPrice, type PricingRule, type CustomerType } from '../../../packages/pricing-engine/src';
import { parseCode } from '../../shared/checkin';
import type { HoursRow } from '../../shared/hours';
import { demoCustomers } from '../../shared/demo-data';
import type * as A from './api';

const SPACES: A.Space[] = [
  { code: 'floor1', name: 'الدور الأول — منطقة عامة', kind: 'floor' }, { code: 'floor2', name: 'الدور الثاني — بزنس', kind: 'floor' },
  { code: 'room_small', name: 'غرفة خاصة صغيرة', kind: 'room' }, { code: 'classroom', name: 'كلاس روم', kind: 'classroom' },
];
const uid = () => Math.random().toString(16).slice(2, 10);
const forbid = () => { throw new Error('forbidden'); };

export class MockStaffApi implements A.StaffApi {
  users: Record<string, { password: string; role: A.Role; name: string | null }> = {
    'sara@x.co': { password: 'pw', role: 'shift', name: 'سارة' },
    'amr@x.co': { password: 'pw', role: 'admin', name: 'عمرو' },
    'boss@x.co': { password: 'pw', role: 'owner', name: null },
  };
  current: string | null = null;
  shiftOpen: { id: string; opening: number; cashIn: number } | null = null;
  customers: A.CustomerLite[] = [
    { id: 'c1', name: 'سلمى أحمد', phone: '01012345678', email: 's@example.com', customer_type: 'student', email_confirmed: true },
    { id: 'c2', name: 'نادر <img src=x onerror=alert(1)>', phone: '01112345678', email: 'n@example.com', customer_type: 'non_student', email_confirmed: true },
    { id: 'c3', name: 'منى', phone: '01212345678', email: 'm@example.com', customer_type: 'student', email_confirmed: false },
    ...demoCustomers().map((d) => ({ id: 'd' + d.n, name: d.name, phone: d.phone, email: d.email, customer_type: d.type, email_confirmed: true })),
  ];
  sessions: { id: string; customer_id: string; space_code: string; opened_at: string; status: 'active' | 'closed'; amount: number; paid: boolean; closed_at?: string }[] = [];
  orderList: (A.OrderRow & { lines: { item: string; qty: number }[] })[] = [];
  cats: A.MenuCategory[] = [{ id: 'k1', name: 'مشروبات', sort_order: 1 }];
  items: A.MenuItemRow[] = [
    { id: 'i1', category_id: 'k1', name: 'شاي', description: null, price: 15, active: true },
    { id: 'i2', category_id: 'k1', name: 'قهوة', description: null, price: 25, active: true },
  ];
  ruleList: A.RuleRow[] = [
    { id: 1, space_code: 'floor1', customer_type: 'student', hourly_rate: 15, day_cap: 60 },
    { id: 2, space_code: 'floor1', customer_type: 'non_student', hourly_rate: 20, day_cap: 80 },
  ];
  alertList: A.AlertRow[] = [
    { id: 2, at: '2026-11-20T12:00:00Z', kind: 'cash_mismatch', severity: 'critical', detail: { difference: -50 }, acked_at: null },
    { id: 1, at: '2026-11-20T10:00:00Z', kind: 'price_changed', severity: 'warn', detail: { space: 'floor1' }, acked_at: null },
  ];
  offerList: A.OfferRow[] = [
    { id: 'o1', name: 'كلاس روم — أسبوعي', period: 'weekly', space_code: 'classroom', minutes: 600, price: 400, valid_days: 7, active: true },
    { id: 'o2', name: 'كلاس روم — شهري', period: 'monthly', space_code: 'classroom', minutes: 2400, price: 1300, valid_days: 30, active: true },
  ];
  calls: { fn: string; args: unknown }[] = [];
  deleted: string[] = [];

  private get user() { return this.current ? this.users[this.current] : null; }
  private role() { return this.user?.role ?? null; }
  private need(...roles: A.Role[]) { if (!this.role() || !roles.includes(this.role()!)) forbid(); }
  private needShift() { if ((this.role() === 'shift' || this.role() === 'admin') && !this.shiftOpen) throw new Error('no_open_shift'); }
  private log(fn: string, args: unknown) { this.calls.push({ fn, args }); }
  private cust(id: string) { return this.customers.find((c) => c.id === id)!; }

  async me(): Promise<A.Me | null> {
    const u = this.user; if (!u) return null;
    return { role: u.role, name: u.name, open_shift_id: this.shiftOpen?.id ?? null };
  }
  async signIn(email: string, password: string) {
    const u = this.users[email];
    if (!u || u.password !== password) throw new Error('Invalid login credentials');
    this.current = email;
  }
  async signOut() { this.current = null; }
  async spaces() { return SPACES; }
  async rules(): Promise<PricingRule[]> { return DEFAULT_RULES; }

  async startShift(openingCash: number) {
    this.need('shift', 'admin');
    if (this.shiftOpen) throw new Error('shift_already_open');
    this.shiftOpen = { id: 'sh-' + uid(), opening: openingCash, cashIn: 0 };
    return this.shiftOpen.id;
  }
  async shiftSummary(): Promise<A.ShiftSummary> {
    this.need('shift', 'admin', 'owner'); if (!this.shiftOpen) throw new Error('no_open_shift');
    const s = this.shiftOpen;
    return { shift_id: s.id, opened_at: new Date().toISOString(), closed_at: null, opening_cash: s.opening, cash_in: s.cashIn, cash_out: 0, expected_cash: s.opening + s.cashIn,
      sessions_opened: this.sessions.length, sessions_closed: this.sessions.filter((x) => x.status === 'closed').length, orders_created: this.orderList.length,
      online_sales_during_shift: 0, unpaid_closed_sessions: this.sessions.filter((x) => x.status === 'closed' && !x.paid && x.amount > 0).length };
  }
  async closeShift(counted: number): Promise<A.CloseShiftResult> {
    this.need('shift', 'admin'); const s = this.shiftOpen; if (!s) throw new Error('no_open_shift');
    const expected = s.opening + s.cashIn; this.shiftOpen = null;
    return { shift_id: s.id, expected, counted, difference: counted - expected, unpaid_sessions: 0 };
  }

  async findCustomers(query: string) {
    this.need('shift', 'admin', 'owner');
    const t = query.trim().toLowerCase();
    return this.customers.filter((c) => !this.deleted.includes(c.id) && (!t || c.phone.includes(t) || c.name.toLowerCase().includes(t)));
  }
  async liveSessions(): Promise<A.LiveSession[]> {
    return this.sessions.filter((s) => s.status === 'active').map((s) => ({ ...s, name: this.cust(s.customer_id).name, phone: this.cust(s.customer_id).phone, customer_type: this.cust(s.customer_id).customer_type }));
  }
  async unpaidSessions(): Promise<A.UnpaidSession[]> {
    return this.sessions.filter((s) => s.status === 'closed' && !s.paid && s.amount > 0).map((s) => ({ id: s.id, customer_id: s.customer_id, name: this.cust(s.customer_id).name, phone: this.cust(s.customer_id).phone, space_code: s.space_code, amount: s.amount, closed_at: s.closed_at! }));
  }
  async openSession(customerId: string, space: string) {
    this.need('shift', 'admin', 'owner');
    if (this.role() === 'shift') this.needShift();
    if (!this.cust(customerId).email_confirmed) throw new Error('email_not_confirmed');
    if (this.sessions.some((s) => s.customer_id === customerId && s.status === 'active')) throw new Error('customer_already_has_active_session');
    const cap = this.caps[space]; if (cap != null && this.sessions.filter((x) => x.space_code === space && x.status === 'active').length >= cap) throw new Error('space_full');
    const s = { id: 'sess-' + uid(), customer_id: customerId, space_code: space, opened_at: new Date().toISOString(), status: 'active' as const, amount: 0, paid: false };
    this.sessions.push(s); this.log('openSession', { customerId, space });
    return s.id;
  }
  async closeSession(id: string): Promise<A.CloseResult> {
    this.need('shift', 'admin', 'owner'); if (this.role() === 'shift') this.needShift();
    const s = this.sessions.find((x) => x.id === id)!;
    const real = (Date.now() - new Date(s.opened_at).getTime()) / 60000, billed = roundMinutes(real);
    const type: CustomerType = this.cust(s.customer_id).customer_type;
    s.amount = billed ? priceFor(DEFAULT_RULES, s.space_code, type, billed, 0) : 0; s.status = 'closed'; s.closed_at = new Date().toISOString();
    return { session_id: id, real_minutes: real, billed_minutes: billed, amount: s.amount, day_pass: false, covered_by_pack: 0 };
  }
  async customerByCode(code: string): Promise<A.ScannedCustomer> {
    this.need('shift', 'admin', 'owner'); const id = await parseCode(code); if (!id) throw new Error('invalid_code');
    const c = this.customers.find((x) => x.id === id && !this.deleted.includes(x.id)); if (!c) throw new Error('customer_not_found');
    return { id: c.id, name: c.name, phone: c.phone, email: c.email, customer_type: c.customer_type, email_confirmed: c.email_confirmed,
      active_session: this.sessions.some((s) => s.customer_id === id && s.status === 'active'), first_visit: !this.sessions.some((s) => s.customer_id === id) };
  }
  async cashSessions(ids: string[]) {
    this.need('shift', 'admin'); this.needShift(); if (!ids.length) throw new Error('nothing_selected'); if (new Set(ids).size !== ids.length) throw new Error('duplicate_item');
    const list = ids.map((id) => this.sessions.find((x) => x.id === id) ?? (() => { throw new Error('session_not_found'); })());
    if (list.some((s) => s.status !== 'closed')) throw new Error('session_not_closed'); if (list.some((s) => s.paid)) throw new Error('session_not_payable');
    let total = 0; for (const s of list) { s.paid = true; total += s.amount; } this.shiftOpen!.cashIn += total; this.log('cashSessions', { ids });
    return { count: list.length, total };
  }
  whatsapps: Record<string, string | null> = {};
  async setWhatsapp(id: string, phone: string | null) { this.need('shift', 'admin', 'owner'); if (phone != null && !/^01[0125][0-9]{8}$/.test(phone)) throw new Error('invalid_phone'); this.whatsapps[id] = phone; }
  async customerProfile(id: string): Promise<A.CustomerProfile> {
    this.need('shift', 'admin', 'owner'); const c = this.cust(id); const mine = this.sessions.filter((s) => s.customer_id === id);
    const closed = mine.filter((s) => s.status === 'closed'); const count: Record<string, number> = {}; mine.forEach((s) => (count[s.space_code] = (count[s.space_code] ?? 0) + 1));
    return { id, name: c.name, phone: c.phone, whatsapp: this.whatsapps[id] ?? null, email: c.email, customer_type: c.customer_type, email_confirmed: c.email_confirmed, member_since: new Date().toISOString(), visits: closed.length,
      total_spent: closed.filter((s) => s.paid).reduce((a, s) => a + s.amount, 0), avg_minutes: 0, last_visit: mine.at(-1)?.opened_at ?? null, favorite_space: Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
      prepaid_minutes: 0, unpaid_amount: closed.filter((s) => !s.paid).reduce((a, s) => a + s.amount, 0), orders: this.orderList.filter((o) => o.customer_id === id).length, active_session: mine.some((s) => s.status === 'active') };
  }
  async cashSale(req: A.CashSaleReq) {
    this.need('shift', 'admin'); this.needShift(); this.log('cashSale', req);
    let amount = 0;
    if (req.kind === 'session') { const s = this.sessions.find((x) => x.id === req.session)!; if (s.paid) throw new Error('session_not_payable'); s.paid = true; amount = s.amount; }
    else if (req.kind === 'order') { const o = this.orderList.find((x) => x.id === req.order)!; if (o.payment_status === 'paid') throw new Error('order_already_paid'); o.payment_status = 'paid'; amount = o.total; }
    else if (req.kind === 'offer') { const o = this.offerList.find((x) => x.id === req.offer && x.active); if (!o) throw new Error('offer_not_found'); amount = o.price; }
    else if (req.kind === 'day_pass') amount = dayPassPrice(DEFAULT_RULES, req.space, this.cust(req.customer).customer_type) ?? forbid() as never;
    else amount = priceFor(DEFAULT_RULES, req.space, this.cust(req.customer).customer_type, req.hours * 60, 0);
    this.shiftOpen!.cashIn += amount;
    return { payment_id: 'pay-' + uid(), amount };
  }

  async menu() { return { categories: this.cats, items: this.items }; }
  async orders() { return this.orderList.filter((o) => o.status !== 'cancelled' && (o.status !== 'delivered' || o.payment_status === 'unpaid')); }
  async createOrder(customerId: string, sessionId: string | null, items: { item: string; qty: number }[]) {
    this.need('shift', 'admin', 'owner'); if (this.role() === 'shift') this.needShift(); this.log('createOrder', { customerId, sessionId, items });
    const total = items.reduce((s, i) => s + this.items.find((x) => x.id === i.item)!.price * i.qty, 0);
    const id = 'ord-' + uid();
    this.orderList.unshift({ id, customer_id: customerId, customer_name: this.cust(customerId).name, status: 'new', payment_status: 'unpaid', total, notes: null, created_at: new Date().toISOString(),
      items: items.map((i) => `${i.qty}× ${this.items.find((x) => x.id === i.item)!.name}`).join('، '), lines: items });
    return { order_id: id, total };
  }
  async setOrderStatus(id: string, status: 'preparing' | 'ready' | 'delivered') {
    this.need('shift', 'admin', 'owner'); if (this.role() === 'shift') this.needShift();
    const o = this.orderList.find((x) => x.id === id)!; o.status = status; this.log('setOrderStatus', { id, status });
  }
  async cancelOrder(id: string, reason: string) {
    this.need('shift', 'admin', 'owner'); if (this.role() === 'shift') this.needShift();
    if (reason.trim().length < 3) throw new Error('reason_required');
    this.orderList.find((x) => x.id === id)!.status = 'cancelled'; this.log('cancelOrder', { id, reason });
  }

  async addCustomer(c: { name: string; phone: string; email: string; type: CustomerType }) {
    this.need('admin', 'owner');
    if (this.customers.some((x) => x.phone === c.phone)) throw new Error('duplicate key value violates unique constraint "customers_phone_key"');
    this.customers.push({ id: 'c-' + uid(), name: c.name, phone: c.phone, email: c.email, customer_type: c.type, email_confirmed: true });
  }
  async deleteCustomer(id: string, reason: string) {
    this.need('admin', 'owner'); if (reason.trim().length < 3) throw new Error('reason_required');
    if (this.sessions.some((s) => s.customer_id === id && s.status === 'active')) throw new Error('customer_has_active_session');
    this.deleted.push(id); this.log('deleteCustomer', { id, reason });
  }
  async addMenuItem(i: { category_id: string; name: string; price: number; description?: string }) {
    this.need('admin', 'owner'); this.items.push({ id: 'i-' + uid(), category_id: i.category_id, name: i.name, description: i.description ?? null, price: i.price, active: true });
  }
  async setMenuItemActive(id: string, active: boolean) { this.need('admin', 'owner'); this.items.find((x) => x.id === id)!.active = active; }
  bookingList: { id: string; starts_at: string; ends_at: string; customer_name: string }[] = [];
  async classroomCalendar(f: string, t: string) { this.need('shift', 'admin', 'owner'); return this.bookingList.filter((b) => b.starts_at < t && b.ends_at > f).sort((a, b) => a.starts_at.localeCompare(b.starts_at)); }
  async bookClassroomFor(customer: string, s: string, e: string, note?: string) {
    this.need('shift', 'admin', 'owner'); this.log('bookClassroomFor', { customer, s, e, note });
    if (this.bookingList.some((b) => b.starts_at < e && b.ends_at > s)) throw new Error('slot_taken');
    const id = 'bk-' + uid(); this.bookingList.push({ id, starts_at: s, ends_at: e, customer_name: 'سلمى أحمد' }); return id;
  }
  async cancelBooking(id: string, reason: string) { this.need('shift', 'admin', 'owner'); this.log('cancelBooking', { id, reason }); this.bookingList = this.bookingList.filter((b) => b.id !== id); }
  staffRows: A.StaffRow[] = [{ id: 'st1', name: 'عمرو', role: 'admin', active: true }, { id: 'st2', name: 'سارة', role: 'shift', active: true }];
  async staffList() { this.need('admin', 'owner'); return this.staffRows; }
  async createStaff(s: A.NewStaff) {
    this.need('admin', 'owner'); this.log('createStaff', { ...s, password: '***' });
    if (this.role() === 'admin' && s.role !== 'shift') throw new Error('forbidden');
    if (s.email === 'owner@private-domain.test') throw new Error('email_unavailable');
    if (s.password.length < 10) throw new Error('weak_password');
    this.staffRows.push({ id: 'st-' + uid(), name: s.name, role: s.role, active: true });
  }
  async setStaffActive(id: string, active: boolean) { this.need('admin', 'owner'); this.staffRows.find((x) => x.id === id)!.active = active; this.log('setStaffActive', { id, active }); }
  async offers() { this.need('shift', 'admin', 'owner'); return this.offerList; }
  async addOffer(o: { name: string; period: 'weekly' | 'monthly'; space_code: string; minutes: number; price: number; valid_days: number }) {
    this.need('admin', 'owner'); this.offerList.push({ id: 'o-' + uid(), ...o, active: true }); this.log('addOffer', o);
  }
  async setOfferActive(id: string, active: boolean) { this.need('admin', 'owner'); this.offerList.find((x) => x.id === id)!.active = active; }
  async ruleRows() { this.need('admin', 'owner'); return this.ruleList; }
  async updateRule(id: number, hourly: number | null, cap: number | null) {
    this.need('admin', 'owner'); const r = this.ruleList.find((x) => x.id === id)!; r.hourly_rate = hourly; r.day_cap = cap; this.log('updateRule', { id, hourly, cap });
  }
  async adjustSession(id: string, iso: string, reason: string) { this.need('admin', 'owner'); if (reason.trim().length < 5) throw new Error('reason_required'); this.log('adjustSession', { id, iso, reason }); }

  async dashboard(from: string, to: string): Promise<A.Dashboard> {
    this.need('owner');
    return { from, to, open_alerts: this.alertList.filter((a) => !a.acked_at).length,
      totals: { paid_total: 505, cash_total: 305, online_total: 200, payments: 9 },
      revenue: [{ day: from, method: 'cash', kind: 'session', total: 305, n: 6 }],
      shifts: [{ id: 's1', staff: 'سارة', opened_at: from, closed_at: from, opening_cash: 100, expected_cash: 405, counted_cash: 355, difference: -50 }],
      staff_risk: [
        { staff_id: 'a', staff: 'سامي', cancellations: 4, time_adjustments: 1, deletions: 0, cash_difference: -50, stale_unpaid: 0, score: 16 },
        { staff_id: 'b', staff: 'سارة', cancellations: 0, time_adjustments: 0, deletions: 0, cash_difference: 0, stale_unpaid: 0, score: 0 },
      ] };
  }
  hoursRows: HoursRow[] = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, opens: '00:00:00', closes: '23:59:00' }));   // demo: always open (tests override)
  async hours() { this.need('shift', 'admin', 'owner'); return this.hoursRows; }
  async setHours(dow: number, opens: string | null, closes: string | null) {
    this.need('admin', 'owner'); if (dow < 0 || dow > 6) throw new Error('invalid_day');
    if ((opens == null) !== (closes == null) || (opens != null && closes != null && opens >= closes)) throw new Error('invalid_hours');
    this.hoursRows = this.hoursRows.map((h) => (h.dow === dow ? { dow, opens: opens && `${opens.slice(0, 5)}:00`, closes: closes && `${closes.slice(0, 5)}:00` } : h)); this.log('setHours', { dow, opens, closes });
  }
  caps: Record<string, number | null> = { floor1: 12, floor2: 8 };
  async occupancy(): Promise<A.OccupancyRow[]> {
    this.need('shift', 'admin', 'owner');
    return SPACES.map((sp) => { const used = this.sessions.filter((x) => x.space_code === sp.code && x.status === 'active').length; const cap = this.caps[sp.code] ?? null;
      return { space_code: sp.code, name: sp.name, capacity: cap, in_use: used, free: cap == null ? null : Math.max(cap - used, 0) }; });
  }
  async setCapacity(space: string, capacity: number | null) {
    this.need('admin', 'owner'); if (capacity != null && (capacity < 1 || capacity > 500)) throw new Error('invalid_capacity');
    if (!SPACES.some((s) => s.code === space)) throw new Error('space_not_found'); this.caps[space] = capacity; this.log('setCapacity', { space, capacity });
  }
  async firstVisits() { this.need('shift', 'admin', 'owner'); return this.sessions.filter((s) => s.status === 'active' && this.sessions.filter((y) => y.customer_id === s.customer_id).length <= 1).map((s) => s.customer_id); }
  async closeDay(date: string | null): Promise<A.DayReport> {
    this.need('admin', 'owner'); const d = date ?? new Date().toISOString().slice(0, 10); this.log('closeDay', { date });
    const paid = this.sessions.filter((s) => s.paid); const revenue = paid.reduce((a, s) => a + s.amount, 0);
    return { date: d, revenue, by_space: revenue ? { floor1: revenue } : {}, by_method: revenue ? { cash: revenue } : {}, by_kind: revenue ? { session: revenue } : {}, sessions_opened: this.sessions.length, sessions_still_active: this.sessions.filter((s) => s.status === 'active').length,
      unpaid_closed_sessions: this.sessions.filter((s) => s.status === 'closed' && !s.paid && s.amount > 0).length, unpaid_amount: this.sessions.filter((s) => s.status === 'closed' && !s.paid).reduce((a, s) => a + s.amount, 0),
      new_customers: 0, open_shifts: this.shiftOpen ? 1 : 0, cash_in: revenue, cash_out: 0 };
  }
  exportRows: A.PaymentExportRow[] = [];
  async exportPayments(from: string, to: string) { this.need('admin', 'owner'); if (to < from) throw new Error('invalid_range'); this.log('exportPayments', { from, to }); return this.exportRows; }
  claimList: A.WalletClaimRow[] = []; receiverList: A.ReceiverRow[] = [];
  async walletClaims() { this.need('shift', 'admin', 'owner'); return this.claimList; }
  async reviewClaim(id: string, approve: boolean, received: number | null, note?: string) {
    this.need('shift', 'admin', 'owner'); if (this.role() === 'shift') this.needShift(); this.log('reviewClaim', { id, approve, received, note });
    const c = this.claimList.find((x) => x.id === id); if (!c) throw new Error('claim_not_found');
    if (approve && received !== c.amount) throw new Error('amount_must_match');
    this.claimList = this.claimList.filter((x) => x.id !== id);
  }
  async receivers() { this.need('shift', 'admin', 'owner'); return this.receiverList; }
  async setReceiver(wallet: string, number: string, label: string, active: boolean) {
    this.need('admin', 'owner'); this.log('setReceiver', { wallet, number, label, active });
    this.receiverList = this.receiverList.filter((r) => !(r.wallet === wallet && r.number === number)); if (active) this.receiverList.push({ wallet, number, label });
  }
  async alerts() { this.need('owner'); return this.alertList; }
  async ackAlerts(ids: number[]) { this.need('owner'); this.alertList.forEach((a) => { if (ids.includes(a.id)) a.acked_at = new Date().toISOString(); }); this.log('ackAlerts', ids); }
}

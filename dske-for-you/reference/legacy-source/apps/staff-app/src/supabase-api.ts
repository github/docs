import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { HoursRow } from '../../shared/hours';
import type { CustomerType, PricingRule } from '../../../packages/pricing-engine/src';
import type * as A from './api';
import { COLS, orderPayload, cashSaleArgs, staffActiveArgs, calendarArgs, bookForArgs, cancelBookingArgs, reviewClaimArgs, receiverArgs, exportArgs, capacityArgs, closeDayArgs, hoursArgs, codeArgs, groupPayArgs, profileArgs, whatsappArgs } from './contract';

export interface Config { supabaseUrl: string; anonKey: string; }

/** PostgREST returns `numeric` columns as number or string depending on precision. */
type Numeric = number | string;
/** Row as it arrives from the database: the listed numeric columns are not yet converted with Number(). */
type Raw<T, K extends keyof T> = Omit<T, K> & { [P in K]: Numeric };
type DbResult = { data: unknown; error: { message: string } | null };
type CustomerBrief = Pick<A.CustomerLite, 'id' | 'name' | 'phone' | 'customer_type'>;
interface RuleRaw { space_code: string; customer_type: CustomerType; hourly_rate: Numeric | null; day_cap: Numeric | null; }
interface RuleRowRaw { id: number; space_code: string; customer_type: CustomerType | null; hourly_rate: Numeric | null; day_cap: Numeric | null; }
interface OrderItemRaw { order_id: string; qty: number; name: string; }
interface FunctionReply { code?: string; }

/** PostgREST `or=` filters break on , ( ) and wildcard characters — keep search terms plain. */
export const cleanTerm = (s: string) => s.replace(/[,()%*\\]/g, ' ').trim().slice(0, 40);

export class SupabaseStaffApi implements A.StaffApi {
  private sb: SupabaseClient;
  private cfg: Config;
  constructor(cfg: Config) {
    this.cfg = cfg;
    this.sb = createClient(cfg.supabaseUrl, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  }

  private async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  /** The only place a query result is cast: unwrap `{data,error}` once, with the expected row type stated by the caller. */
  private ok<T>(r: DbResult): T {
    if (r.error) throw new Error(r.error.message);
    return r.data as T;
  }

  async me() {
    const { data: { session } } = await this.sb.auth.getSession();
    if (!session) return null;
    try { return await this.rpc<A.Me>('whoami'); } catch { return null; }
  }
  async signIn(email: string, password: string) { const { error } = await this.sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(error.message); }
  async signOut() { await this.sb.auth.signOut(); }

  async spaces() { return this.ok<A.Space[]>(await this.sb.from('spaces').select(COLS.spaces).eq('active', true).order('code')); }
  async rules(): Promise<PricingRule[]> {
    const rows = this.ok<RuleRaw[]>(await this.sb.from('pricing_rules').select(COLS.rules).eq('active', true));
    return rows.map((r) => ({ spaceCode: r.space_code, customerType: r.customer_type, hourlyRate: r.hourly_rate == null ? null : Number(r.hourly_rate), dayCap: r.day_cap == null ? null : Number(r.day_cap) }));
  }

  startShift(openingCash: number) { return this.rpc<string>('start_shift', { p_opening_cash: openingCash }); }
  shiftSummary() { return this.rpc<A.ShiftSummary>('current_shift_summary'); }
  closeShift(counted: number) { return this.rpc<A.CloseShiftResult>('close_shift', { p_counted_cash: counted }); }

  async findCustomers(query: string) {
    const t = cleanTerm(query);
    let req = this.sb.from('customers').select(COLS.customers).is('deleted_at', null).order('name').limit(20);
    if (t) req = req.or(`phone.ilike.%${t}%,name.ilike.%${t}%`);
    return this.ok<A.CustomerLite[]>(await req);
  }

  private async namesFor(ids: string[]) {
    if (!ids.length) return new Map<string, CustomerBrief>();
    const rows = this.ok<CustomerBrief[]>(await this.sb.from('customers').select('id,name,phone,customer_type').in('id', ids));
    return new Map(rows.map((r) => [r.id, r] as const));
  }

  async liveSessions() {
    const rows = this.ok<Omit<A.LiveSession, 'name' | 'phone' | 'customer_type'>[]>(await this.sb.from('sessions').select(COLS.liveSessions).eq('status', 'active').order('opened_at'));
    const names = await this.namesFor([...new Set(rows.map((r) => r.customer_id))]);
    // customer_type is always present for a session's own customer; the cast covers only the defensive '?' fallback row.
    return rows.map((r): A.LiveSession => ({ ...r, name: names.get(r.customer_id)?.name ?? '?', phone: names.get(r.customer_id)?.phone ?? '', customer_type: names.get(r.customer_id)?.customer_type as CustomerType }));
  }

  async unpaidSessions() {
    const since = new Date(Date.now() - 48 * 3600e3).toISOString();
    const rows = this.ok<Raw<Omit<A.UnpaidSession, 'name' | 'phone'>, 'amount'>[]>(await this.sb.from('sessions').select(COLS.unpaidSessions)
      .eq('status', 'closed').eq('payment_status', 'unpaid').gt('amount', 0).gte('closed_at', since).order('closed_at', { ascending: false }));
    const names = await this.namesFor([...new Set(rows.map((r) => r.customer_id))]);
    return rows.map((r): A.UnpaidSession => ({ ...r, amount: Number(r.amount), name: names.get(r.customer_id)?.name ?? '?', phone: names.get(r.customer_id)?.phone ?? '' }));
  }

  openSession(customerId: string, space: string) { return this.rpc<string>('open_session', { p_customer: customerId, p_space: space }); }
  closeSession(id: string) { return this.rpc<A.CloseResult>('close_session', { p_session: id }); }
  cashSale(req: A.CashSaleReq) { return this.rpc<{ payment_id: string; amount: number }>('record_cash_sale', cashSaleArgs(req)); }

  async menu() {
    const [c, i] = await Promise.all([
      this.sb.from('menu_categories').select(COLS.menuCats).order('sort_order'),
      this.sb.from('menu_items').select(COLS.menuItems).order('name'),
    ]);
    return { categories: this.ok<A.MenuCategory[]>(c), items: this.ok<Raw<A.MenuItemRow, 'price'>[]>(i).map((x) => ({ ...x, price: Number(x.price) })) };
  }

  async orders() {
    const rows = this.ok<Raw<Omit<A.OrderRow, 'customer_name' | 'items'>, 'total'>[]>(await this.sb.from('orders').select(COLS.orders).neq('status', 'cancelled').order('created_at', { ascending: false }).limit(100));
    const live = rows.filter((o) => o.status !== 'delivered' || o.payment_status === 'unpaid');
    if (!live.length) return [];
    const [items, names] = await Promise.all([
      this.sb.from('order_items').select(COLS.orderItems).in('order_id', live.map((o) => o.id)),
      this.namesFor([...new Set(live.map((o) => o.customer_id))]),
    ]);
    const byOrder = new Map<string, string[]>();
    for (const it of this.ok<OrderItemRaw[]>(items)) byOrder.set(it.order_id, [...(byOrder.get(it.order_id) ?? []), `${it.qty}× ${it.name}`]);
    return live.map((o): A.OrderRow => ({ ...o, total: Number(o.total), customer_name: names.get(o.customer_id)?.name ?? '?', items: (byOrder.get(o.id) ?? []).join('، ') }));
  }
  createOrder(customerId: string, sessionId: string | null, items: { item: string; qty: number }[]) {
    return this.rpc<{ order_id: string; total: number }>('create_order', { p_customer: customerId, p_session: sessionId, p_items: orderPayload(items), p_notes: null });
  }
  async setOrderStatus(id: string, status: string) { await this.rpc('set_order_status', { p_order: id, p_status: status }); }
  async cancelOrder(id: string, reason: string) { await this.rpc('cancel_order', { p_order: id, p_reason: reason }); }

  async addCustomer(c: { name: string; phone: string; email: string; type: 'student' | 'non_student' }) {
    // walk-in registered by staff: no Auth user yet, so the address cannot be confirmed by link -> admin vouches for it
    this.ok(await this.sb.from('customers').insert({ name: c.name, phone: c.phone, email: c.email, customer_type: c.type, email_confirmed: true }).select('id').single());
  }
  async deleteCustomer(id: string, reason: string) { await this.rpc('delete_customer', { p_customer: id, p_reason: reason }); }
  async addMenuItem(i: { category_id: string; name: string; price: number; description?: string }) {
    this.ok(await this.sb.from('menu_items').insert({ category_id: i.category_id, name: i.name, price: i.price, description: i.description ?? null }).select('id').single());
  }
  async setMenuItemActive(id: string, active: boolean) { this.ok(await this.sb.from('menu_items').update({ active }).eq('id', id).select('id').single()); }
  async classroomCalendar(fromIso: string, toIso: string) { return this.rpc<A.BookingAdminRow[]>('classroom_calendar', calendarArgs(fromIso, toIso)); }
  bookClassroomFor(customer: string, startIso: string, endIso: string, note?: string) { return this.rpc<string>('book_classroom_for', bookForArgs(customer, startIso, endIso, note)); }
  async cancelBooking(id: string, reason: string) { await this.rpc('cancel_classroom_booking', cancelBookingArgs(id, reason)); }
  async staffList() { return this.ok<A.StaffRow[]>(await this.sb.from('staff').select(COLS.staff).order('role').order('name')); }
  async createStaff(s: A.NewStaff) {
    const { data: { session } } = await this.sb.auth.getSession();
    const r = await fetch(`${this.cfg.supabaseUrl}/functions/v1/staff-admin`, {
      method: 'POST', headers: { 'content-type': 'application/json', apikey: this.cfg.anonKey, authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(s),
    });
    const j = (await r.json().catch(() => ({}))) as FunctionReply;
    if (!r.ok) throw new Error(j.code ?? `http_${r.status}`);
  }
  async setStaffActive(id: string, active: boolean) { await this.rpc('set_staff_active', staffActiveArgs(id, active)); }
  async offers() {
    const rows = this.ok<Raw<A.OfferRow, 'price'>[]>(await this.sb.from('offers').select(COLS.offers).order('period').order('price'));
    return rows.map((o): A.OfferRow => ({ ...o, price: Number(o.price) }));
  }
  async addOffer(o: { name: string; period: 'weekly' | 'monthly'; space_code: string; minutes: number; price: number; valid_days: number }) {
    this.ok(await this.sb.from('offers').insert(o).select('id').single());
  }
  async setOfferActive(id: string, active: boolean) { this.ok(await this.sb.from('offers').update({ active }).eq('id', id).select('id').single()); }
  async ruleRows() {
    const rows = this.ok<RuleRowRaw[]>(await this.sb.from('pricing_rules').select(COLS.ruleRows).eq('active', true).order('space_code'));
    return rows.map((r): A.RuleRow => ({ ...r, hourly_rate: r.hourly_rate == null ? null : Number(r.hourly_rate), day_cap: r.day_cap == null ? null : Number(r.day_cap) }));
  }
  async updateRule(id: number, hourly: number | null, cap: number | null) {
    this.ok(await this.sb.from('pricing_rules').update({ hourly_rate: hourly, day_cap: cap, updated_at: new Date().toISOString() }).eq('id', id).select('id').single());
  }
  async adjustSession(id: string, iso: string, reason: string) { await this.rpc('adjust_session', { p_session: id, p_new_closed_at: iso, p_reason: reason }); }

  dashboard(from: string, to: string) { return this.rpc<A.Dashboard>('owner_dashboard', { p_from: from, p_to: to }); }
  async exportPayments(from: string, to: string) { return (await this.rpc<Raw<A.PaymentExportRow, 'amount'>[]>('export_payments', exportArgs(from, to))).map((r): A.PaymentExportRow => ({ ...r, amount: Number(r.amount) })); }
  async cashSessions(ids: string[]) { const r = await this.rpc<{ count: Numeric; total: Numeric }>('record_cash_sales', groupPayArgs(ids)); return { count: Number(r.count), total: Number(r.total) }; }
  async customerProfile(id: string): Promise<A.CustomerProfile> { const r = await this.rpc<Raw<A.CustomerProfile, 'total_spent' | 'unpaid_amount' | 'prepaid_minutes'>>('customer_profile', profileArgs(id)); return { ...r, total_spent: Number(r.total_spent), unpaid_amount: Number(r.unpaid_amount), prepaid_minutes: Number(r.prepaid_minutes) }; }
  async setWhatsapp(id: string, phone: string | null) { await this.rpc('set_customer_whatsapp', whatsappArgs(id, phone)); }
  async customerByCode(code: string) { return this.rpc<A.ScannedCustomer>('customer_by_code', codeArgs(code)); }
  async hours() { return this.ok<HoursRow[]>(await this.sb.from('business_hours').select(COLS.hours).order('dow')); }
  async setHours(dow: number, opens: string | null, closes: string | null) { await this.rpc('set_business_hours', hoursArgs(dow, opens, closes)); }
  occupancy() { return this.rpc<A.OccupancyRow[]>('occupancy'); }
  async setCapacity(space: string, capacity: number | null) { await this.rpc('set_space_capacity', capacityArgs(space, capacity)); }
  async firstVisits() { return (await this.rpc<string[]>('first_visit_customers')) ?? []; }
  async closeDay(date: string | null): Promise<A.DayReport> { const r = await this.rpc<Raw<A.DayReport, 'revenue' | 'unpaid_amount' | 'cash_in' | 'cash_out'>>('close_day', closeDayArgs(date)); return { ...r, revenue: Number(r.revenue), unpaid_amount: Number(r.unpaid_amount), cash_in: Number(r.cash_in), cash_out: Number(r.cash_out) }; }
  async walletClaims() { return (await this.rpc<Raw<A.WalletClaimRow, 'amount'>[]>('wallet_claims_pending')).map((r): A.WalletClaimRow => ({ ...r, amount: Number(r.amount) })); }
  async reviewClaim(id: string, approve: boolean, received: number | null, note?: string) { await this.rpc('review_wallet_claim', reviewClaimArgs(id, approve, received, note)); }
  receivers() { return this.rpc<A.ReceiverRow[]>('payment_receivers_for_me'); }
  async setReceiver(wallet: string, number: string, label: string, active: boolean) { await this.rpc('set_payment_receiver', receiverArgs(wallet, number, label, active)); }
  async alerts() { return this.ok<A.AlertRow[]>(await this.sb.from('alerts').select(COLS.alerts).order('id', { ascending: false }).limit(100)); }
  async ackAlerts(ids: number[]) { await this.rpc('ack_alerts', { p_ids: ids }); }
}

// In-memory backend for automated browser tests. Pricing uses the real engine, so the UI can be verified
// against the same business rules (the engine itself is proven equal to SQL in tests/parity.test.ts).
import { DEFAULT_RULES, priceFor, dayPassPrice, roundMinutes, type CustomerType } from '../../../packages/pricing-engine/src';
import { makeCode } from '../../shared/checkin';
import type { HoursRow } from '../../shared/hours';
import type { Api, Boot, Customer, RegisterInput, CheckoutRequest, PaymentRow } from './api';

const SPACES = [
  { code: 'floor1', name: 'الدور الأول — منطقة عامة', kind: 'floor' as const },
  { code: 'floor2', name: 'الدور الثاني — بزنس', kind: 'floor' as const },
  { code: 'room_small', name: 'غرفة خاصة صغيرة', kind: 'room' as const },
  { code: 'room_medium', name: 'غرفة خاصة متوسطة', kind: 'room' as const },
  { code: 'room_large', name: 'غرفة خاصة كبيرة', kind: 'room' as const },
  { code: 'classroom', name: 'كلاس روم — الدور الثاني', kind: 'classroom' as const },
];
const CATS = [{ id: 'c1', name: 'مشروبات ساخنة', sort_order: 1 }, { id: 'c2', name: 'مأكولات', sort_order: 2 }];
const ITEMS = [
  { id: 'i1', category_id: 'c1', name: 'شاي', description: 'شاي أسود', price: 15 },
  { id: 'i2', category_id: 'c1', name: 'قهوة تركي', description: null, price: 25 },
  { id: 'i3', category_id: 'c2', name: 'ساندويتش جبنة', description: '<b>طازج</b>', price: 40 }, // markup on purpose: UI must escape it
];

const uid = () => Math.random().toString(16).slice(2, 10);

export class MockApi implements Api {
  authed = false;
  pendingProfile: RegisterInput | null = null;
  customers: (Customer & { confirmed: boolean })[] = [];
  me: (Customer & { confirmed: boolean }) | null = null;
  session: { id: string; space_code: string; opened_at: string } | null = null;
  closed: { space: string; opened_at: string; amount: number }[] = [];
  passes: Set<string> = new Set();
  payments: PaymentRow[] = [];
  checkouts: CheckoutRequest[] = [];
  orders: { id: string; total: number; items: { item: string; qty: number }[] }[] = [];
  loginRequests: string[] = [];
  failNextOpen: string | null = null;

  /** test hooks (exposed on window.__mock) */
  clickEmailLink() {
    if (this.pendingProfile) {
      const p = this.pendingProfile;
      const c = { id: 'cust-' + uid(), name: p.name, phone: p.phone, email: p.email, customer_type: p.type, email_confirmed: true, confirmed: true };
      this.customers.push(c); this.me = c; this.pendingProfile = null;
    }
    this.authed = !!this.me;
  }
  seedCustomer(p: { name: string; phone: string; email: string; type: CustomerType }) {
    this.customers.push({ id: 'cust-' + uid(), name: p.name, phone: p.phone, email: p.email, customer_type: p.type, email_confirmed: true, confirmed: true });
  }

  async bootstrap(): Promise<Boot> {
    if (!this.authed || !this.me) return { kind: 'anon' };
    const c: Customer = { ...this.me, email_confirmed: this.me.confirmed };
    return c.email_confirmed ? { kind: 'ready', customer: c } : { kind: 'unconfirmed', customer: c };
  }
  async register(p: RegisterInput) {
    if (this.customers.some((c) => c.phone === p.phone)) throw new Error('duplicate key value violates unique constraint "customers_phone_key"');
    this.pendingProfile = p;
  }
  async requestLogin(phone: string) {
    this.loginRequests.push(phone);
    this.me = this.customers.find((c) => c.phone === phone) ?? this.me;     // the "link" will sign this customer in
  }
  async resendConfirmation() {}
  async signOut() { this.authed = false; }

  async spaces() { return SPACES; }
  /** the demo is open around the clock so browser tests do not depend on the weekday; tests set this to DEFAULT_HOURS to see the real schedule */
  hoursRows: HoursRow[] = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, opens: '00:00:00', closes: '23:59:00' }));
  async hours() { return this.hoursRows; }
  async checkinCode() { if (!this.me) throw new Error('not_authenticated'); return makeCode(this.me.id); }
  async rules() { return DEFAULT_RULES; }
  async activeSession() { return this.session; }
  async openSession(space: string) {
    if (this.failNextOpen) { const m = this.failNextOpen; this.failNextOpen = null; throw new Error(m); }
    if (this.session) throw new Error('duplicate key value violates unique constraint "sessions_one_active_per_customer"');
    this.session = { id: 'sess-' + uid(), space_code: space, opened_at: new Date().toISOString() };
    return this.session.id;
  }
  async closeSession(id: string) {
    const s = this.session!;
    const real = (Date.now() - new Date(s.opened_at).getTime()) / 60000;
    const billed = roundMinutes(real);
    const pass = this.passes.has(s.space_code);
    const type = this.me!.customer_type;
    const already = this.closed.filter((x) => x.space === s.space_code).reduce((a, b) => a + b.amount, 0);
    const amount = pass || billed === 0 ? 0 : priceFor(DEFAULT_RULES, s.space_code, type, billed, already);
    this.closed.push({ space: s.space_code, opened_at: s.opened_at, amount });
    this.session = null;
    return { session_id: id, real_minutes: Math.round(real * 100) / 100, billed_minutes: billed, covered_by_pack: 0, day_pass: pass, amount };
  }
  async chargedToday(space: string) { return this.closed.filter((x) => x.space === space).reduce((a, b) => a + b.amount, 0); }
  async packs() { return this.classroomMinutes > 0 ? [{ space_code: 'classroom', minutes_left: this.classroomMinutes, expires_at: null }] : []; }
  async hasDayPass(space: string) { return this.passes.has(space); }

  classroomMinutes = 0;
  bookings: { id: string; starts_at: string; ends_at: string; status: 'booked' | 'cancelled'; note: string | null; mine: boolean }[] = [];
  async myBookings() { return this.bookings.filter((b) => b.mine && b.status === 'booked' && Date.parse(b.ends_at) > Date.now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at)); }
  async calendar(fromIso: string, toIso: string) {
    return this.bookings.filter((b) => b.status === 'booked' && b.starts_at < toIso && b.ends_at > fromIso).map(({ id, starts_at, ends_at, mine }) => ({ id, starts_at, ends_at, mine }));
  }
  async bookClassroom(s: string, e: string) {
    const min = (Date.parse(e) - Date.parse(s)) / 60000;
    if (min < 30 || min > 480) throw new Error('invalid_duration');
    if (Date.parse(s) < Date.now()) throw new Error('slot_in_past');
    if (this.bookings.some((b) => b.status === 'booked' && b.starts_at < e && b.ends_at > s)) throw new Error('slot_taken');
    const reserved = this.bookings.filter((b) => b.mine && b.status === 'booked').reduce((a, b) => a + (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000, 0);
    if (this.classroomMinutes - reserved < min) throw new Error('insufficient_classroom_minutes');
    const id = 'bk-' + uid(); this.bookings.push({ id, starts_at: s, ends_at: e, status: 'booked', note: null, mine: true }); return id;
  }
  async cancelBooking(id: string) {
    const b = this.bookings.find((x) => x.id === id && x.mine); if (!b) throw new Error('booking_not_found');
    if (Date.parse(b.starts_at) - Date.now() < 2 * 3600e3) throw new Error('cancel_window_passed');
    b.status = 'cancelled';
  }

  macs: string[] = [];
  async offers() {
    return [
      { id: 'o1', name: 'كلاس روم — أسبوعي', period: 'weekly' as const, space_code: 'classroom', minutes: 600, price: 400, valid_days: 7 },
      { id: 'o2', name: 'كلاس روم — شهري', period: 'monthly' as const, space_code: 'classroom', minutes: 2400, price: 1300, valid_days: 30 },
    ];
  }
  async registerDevice(mac: string) {
    if (this.macs.length >= 3 && !this.macs.includes(mac)) throw new Error('device_limit_reached');
    if (!this.macs.includes(mac)) this.macs.push(mac);
    return mac;
  }

  async menu() { return { categories: CATS, items: ITEMS }; }
  async createOrder(_sessionId: string, items: { item: string; qty: number }[]) {
    const total = items.reduce((s, i) => s + ITEMS.find((x) => x.id === i.item)!.price * i.qty, 0);
    const id = 'ord-' + uid();
    this.orders.push({ id, total, items });
    this.payments.unshift({ id, kind: 'order', method: 'online', status: 'pending', amount: total, created_at: new Date().toISOString() });
    return { order_id: id, total };
  }
  receivers: { wallet: string; number: string; label: string | null }[] = [{ wallet: 'orange_cash', number: '01012345678', label: 'أورنج' }, { wallet: 'etisalat_cash', number: '01112345678', label: null }];
  manualMode = false; claims: { paymentId: string; wallet: string; phone: string; ref: string }[] = [];
  async submitWalletClaim(paymentId: string, wallet: string, phone: string, ref: string) { if (!/^[0-9A-Za-z-]{6,40}$/.test(ref)) throw new Error('check constraint'); this.claims.push({ paymentId, wallet, phone, ref }); }
  async checkout(req: CheckoutRequest) {
    this.checkouts.push(req);
    if (req.kind === 'day_pass') {
      const amount = dayPassPrice(DEFAULT_RULES, req.space!, this.me!.customer_type);
      if (amount == null) throw new Error('no_day_pass_for_this_space');
    }
    if (this.manualMode) return { manual: { payment_id: 'pay-' + uid(), amount: 40, receivers: this.receivers } };
    return { checkout_url: '#mock-gateway' };
  }
  async invoices() { return this.payments; }
  orderStatus: Record<string, 'new' | 'preparing' | 'ready' | 'delivered' | 'cancelled'> = {};
  async myOrders() { return this.orders.map((o: any) => ({ id: o.id, status: this.orderStatus[o.id] ?? 'new', payment_status: 'unpaid' as const, total: o.total, created_at: new Date().toISOString() })).filter((o) => ['new', 'preparing', 'ready'].includes(o.status)); }
}

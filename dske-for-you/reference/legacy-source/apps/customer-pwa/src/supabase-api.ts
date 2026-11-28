import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CustomerType, PricingRule } from '../../../packages/pricing-engine/src';
import type {
  Api, Boot, Customer, Space, ActiveSession, PackRow, OfferRow, BookingRow, BusySlot, MenuCategory, MenuItem,
  PaymentRow, MyOrder, CloseResult, CheckoutRequest, CheckoutResult, ManualPay,
} from './api';
import type { HoursRow } from '../../shared/hours';
import { COLS, orderPayload, bookArgs, calendarArgs, cancelArgs } from './contract';

export interface Config { supabaseUrl: string; anonKey: string; }

/** PostgREST returns `numeric` columns as number or string depending on precision. */
type Numeric = number | string;
type Raw<T, K extends keyof T> = Omit<T, K> & { [P in K]: Numeric };
interface RuleRaw { space_code: string; customer_type: CustomerType; hourly_rate: Numeric | null; day_cap: Numeric | null; }
interface ClosedSessionRaw { amount: Numeric | null; opened_at: string; }
interface GatewayReply { error?: string; code?: string; checkout_url?: string; }
type DbResult = { data: unknown; error: { message: string } | null };

/** YYYY-MM-DD in Cairo — identical to SQL app.service_date(). */
const cairoDate = (d: Date): string => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

export class SupabaseApi implements Api {
  private sb: SupabaseClient;
  private cust: Customer | null = null;

  constructor(private cfg: Config) {
    // persistSession keeps the customer signed in on this device => next visit = scan QR, nothing to type
    this.sb = createClient(cfg.supabaseUrl, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  }

  private async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  }

  /** The only place a query result is cast: unwrap `{data,error}` once, with the expected row type stated by the caller. */
  private async q<T>(query: PromiseLike<DbResult>): Promise<T> {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data as T;
  }

  private async fetchCustomer(): Promise<Customer | null> {
    return (await this.q<Customer | null>(this.sb.from('customers').select(COLS.customer).maybeSingle())) ?? null; // RLS: only my row
  }

  async bootstrap(): Promise<Boot> {
    const { data: { session } } = await this.sb.auth.getSession();
    if (!session) return { kind: 'anon' };

    let c = await this.fetchCustomer();
    if (!c) {
      // First visit after clicking the confirmation link (possibly on another device): create the profile
      // from the registration data stored in the Auth user's metadata.
      const p = session.user.user_metadata?.profile as { name: string; phone: string; type: string } | undefined;
      if (!p) { await this.sb.auth.signOut(); return { kind: 'anon' }; }
      const { error } = await this.sb.from('customers').insert({
        auth_user_id: session.user.id, name: p.name, phone: p.phone, email: session.user.email, customer_type: p.type,
      });
      if (error) throw new Error(error.message);
      c = await this.fetchCustomer();
    }
    if (c && !c.email_confirmed) {
      await this.rpc('sync_my_email_confirmation');           // migration 008
      c = await this.fetchCustomer();
    }
    if (!c) return { kind: 'anon' };
    this.cust = c;
    return c.email_confirmed ? { kind: 'ready', customer: c } : { kind: 'unconfirmed', customer: c };
  }

  async register(p: { name: string; phone: string; email: string; type: 'student' | 'non_student' }) {
    const { error } = await this.sb.auth.signInWithOtp({
      email: p.email,
      options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname, data: { profile: { name: p.name, phone: p.phone, type: p.type } } },
    });
    if (error) throw new Error(error.message);
  }

  async requestLogin(phone: string) {
    const r = await fetch(`${this.cfg.supabaseUrl}/functions/v1/phone-login`, {
      method: 'POST', headers: { 'content-type': 'application/json', apikey: this.cfg.anonKey },
      body: JSON.stringify({ phone }),
    });
    const j = (await r.json().catch(() => ({}))) as GatewayReply;
    if (!r.ok) throw new Error(j.code ?? `http_${r.status}`);
  }

  async resendConfirmation() {
    const email = this.cust?.email ?? (await this.sb.auth.getUser()).data.user?.email;
    if (!email) throw new Error('not_authenticated');
    const { error } = await this.sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
    if (error) throw new Error(error.message);
  }

  async signOut() { await this.sb.auth.signOut(); this.cust = null; }

  spaces() { return this.q<Space[]>(this.sb.from('spaces').select(COLS.spaces).eq('active', true).order('code')); }

  hours() { return this.q<HoursRow[]>(this.sb.from('business_hours').select(COLS.hours).order('dow')); }

  async rules(): Promise<PricingRule[]> {
    const rows = (await this.q<RuleRaw[] | null>(this.sb.from('pricing_rules').select(COLS.rules).eq('active', true))) ?? [];
    return rows.map((r) => ({
      spaceCode: r.space_code, customerType: r.customer_type, hourlyRate: r.hourly_rate == null ? null : Number(r.hourly_rate),
      dayCap: r.day_cap == null ? null : Number(r.day_cap),
    }));
  }

  async activeSession() {
    return (await this.q<ActiveSession | null>(this.sb.from('sessions').select(COLS.activeSession).eq('status', 'active').maybeSingle())) ?? null;
  }

  checkinCode() { return this.rpc<string>('my_checkin_code'); }
  openSession(space: string) { return this.rpc<string>('open_session', { p_customer: this.cust!.id, p_space: space }); }
  closeSession(id: string) { return this.rpc<CloseResult>('close_session', { p_session: id }); }

  /** Same rule as SQL close_session: closed sessions of the same space whose Cairo service date is today. */
  async chargedToday(space: string): Promise<number> {
    const since = new Date(Date.now() - 48 * 3600e3).toISOString();
    const rows = (await this.q<ClosedSessionRaw[] | null>(this.sb.from('sessions').select(COLS.closedSessions)
      .eq('status', 'closed').eq('space_code', space).gte('opened_at', since))) ?? [];
    const today = cairoDate(new Date());
    return rows.filter((r) => cairoDate(new Date(r.opened_at)) === today).reduce((sum, r) => sum + Number(r.amount ?? 0), 0);
  }

  packs() { return this.q<PackRow[]>(this.sb.from('hour_packs').select(COLS.packs).gt('minutes_left', 0)); }

  async hasDayPass(space: string) {
    const rows = await this.q<unknown[] | null>(this.sb.from('day_passes').select(COLS.dayPass)
      .eq('space_code', space).eq('service_date', cairoDate(new Date())).limit(1));
    return (rows?.length ?? 0) > 0;
  }

  async offers(): Promise<OfferRow[]> {
    const rows = await this.q<Raw<OfferRow, 'price'>[]>(this.sb.from('offers').select(COLS.offers).eq('active', true).order('period').order('price'));
    return rows.map((o) => ({ ...o, price: Number(o.price) }));
  }

  myBookings() {
    return this.q<BookingRow[]>(this.sb.from('classroom_bookings').select(COLS.bookings).eq('status', 'booked').gte('ends_at', new Date().toISOString()).order('starts_at'));
  }
  async calendar(fromIso: string, toIso: string): Promise<BusySlot[]> {
    const rows = await this.q<BusySlot[]>(this.sb.rpc('classroom_calendar', calendarArgs(fromIso, toIso)));
    return rows.map(({ id, starts_at, ends_at, mine }) => ({ id, starts_at, ends_at, mine }));
  }
  bookClassroom(startIso: string, endIso: string) { return this.rpc<string>('book_classroom', bookArgs(startIso, endIso)); }
  async cancelBooking(id: string) { await this.rpc('cancel_classroom_booking', cancelArgs(id)); }

  registerDevice(mac: string) { return this.rpc<string>('register_my_device', { p_mac: mac, p_label: null }); }

  async menu(): Promise<{ categories: MenuCategory[]; items: MenuItem[] }> {
    const [categories, items] = await Promise.all([
      this.q<MenuCategory[]>(this.sb.from('menu_categories').select(COLS.menuCats).order('sort_order')),
      this.q<Raw<MenuItem, 'price'>[]>(this.sb.from('menu_items').select(COLS.menuItems).eq('active', true).order('name')),
    ]);
    return { categories, items: items.map((x) => ({ ...x, price: Number(x.price) })) };
  }

  async createOrder(sessionId: string, items: { item: string; qty: number }[], notes?: string) {
    // item ids + quantities only: unit prices are looked up server-side
    return this.rpc<{ order_id: string; total: number }>('create_order', { p_customer: this.cust!.id, p_session: sessionId, p_items: orderPayload(items), p_notes: notes ?? null });
  }

  async checkout(req: CheckoutRequest): Promise<CheckoutResult> {
    const { data: { session } } = await this.sb.auth.getSession();
    const r = await fetch(`${this.cfg.supabaseUrl}/functions/v1/create-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: this.cfg.anonKey, authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify(req),
    });
    const j = (await r.json().catch(() => ({}))) as GatewayReply;
    if (r.status === 503 && j.error === 'gateway_not_configured') return { manual: await this.manualIntent(req) };   // manual wallet transfer fallback
    if (!r.ok) throw new Error(j.error ?? `http_${r.status}`);
    return j;
  }

  /** Same payment intent the gateway would create, but settled by a staff-approved wallet transfer (migration 019). */
  private async manualIntent(req: CheckoutRequest): Promise<ManualPay> {
    const intent = await this.rpc<{ payment_id: string; amount: number }>('create_payment_intent', {
      p_customer: this.cust!.id, p_kind: req.kind, p_session: req.session ?? null, p_order: req.order ?? null,
      p_space: req.space ?? null, p_hours: req.hours ?? null, p_offer: req.offer ?? null,
    });
    const receivers = await this.rpc<ManualPay['receivers']>('payment_receivers_for_me');
    if (!receivers?.length) throw new Error('gateway_not_configured');
    return { payment_id: intent.payment_id, amount: Number(intent.amount), receivers };
  }
  async submitWalletClaim(paymentId: string, wallet: string, senderPhone: string, txnRef: string) {
    await this.rpc('submit_wallet_claim', { p_payment: paymentId, p_wallet: wallet, p_sender_phone: senderPhone, p_txn_ref: txnRef });
  }

  async myOrders(): Promise<MyOrder[]> {
    const rows = (await this.q<Raw<MyOrder, 'total'>[] | null>(this.sb.from('orders').select(COLS.myOrders).in('status', ['new', 'preparing', 'ready']).order('created_at', { ascending: false }).limit(10))) ?? [];
    return rows.map((o) => ({ ...o, total: Number(o.total) }));
  }

  async invoices(): Promise<PaymentRow[]> {
    const rows = await this.q<Raw<PaymentRow, 'amount'>[]>(this.sb.from('payments').select(COLS.payments).order('created_at', { ascending: false }).limit(50));
    return rows.map((p) => ({ ...p, amount: Number(p.amount) }));
  }
}

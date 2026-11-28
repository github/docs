// Operating-day simulator: seeded random "realistic" days (customers, staff shifts, orders, wallet payments incl. failures/duplicates/
// forged/card, abandoned checkouts, forgotten sessions, bookings, time adjustments, deletions) against the REAL schema.
// Business rejections are fine (they are the rules working). ANY other error, or any broken invariant, is a bug and fails the run
// with the seed + step so it can be replayed:  SIM_SEED=17 npx tsx --test tests/simulation.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, setClock, as, asService, q } from './harness';
import { processCallback, sha512Hmac, hmacString, WALLET_ONLY } from '../supabase/functions/_shared/paymob';

const AUTH = `create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`;
const SECRET = 'sim-secret';
const U = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const OWNER = U(1), ADMIN = U(2), STAFF = [U(3), U(4)] as [string, string];
const SPACES = ['floor1', 'floor2', 'room_small', 'room_medium', 'room_large'];

// business rules that are SUPPOSED to reject some random attempts
const BUSINESS = /^(outside_hours|space_full|customer_already_has_active_session|customer_has_active_session|customer_has_unpaid_balance|no_open_shift|shift_already_open|classroom_requires_offer|no_day_pass_for_this_space|day_pass_already_bought|session_already_paid|session_not_active|session_not_closed|session_not_payable|order_not_payable|order_already_paid|order_cancelled|invalid_transition|use_cancel_order|session_used_prepaid_minutes|insufficient_classroom_minutes|slot_taken|slot_in_past|cancel_window_passed|invalid_time|menu_item_unavailable|nothing_to_pay|no_pricing_rule|no_hourly_rate|invalid_hours|payment_not_pending)/;

function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Sim {
  db!: PGlite; r: () => number; t: number; log: string[] = []; bugs: string[] = []; stats: Record<string, number> = {}; step = 0;
  cust: { id: string; uid: string; type: string; mac: string }[] = []; items: string[] = []; offer!: string; ref = 0;
  constructor(public seed: number, startIso: string) { this.r = rng(seed); this.t = Date.parse(startIso); }
  pick<T>(a: T[]): T | undefined { return a.length ? a[Math.floor(this.r() * a.length)] : undefined; }
  chance(p: number) { return this.r() < p; }
  iso() { return new Date(this.t).toISOString(); }
  async tick(minMin: number, maxMin: number) { this.t += Math.round((minMin + this.r() * (maxMin - minMin)) * 60000); await setClock(this.db, this.iso()); }

  async init() {
    const db = this.db = await freshDb(AUTH);
    const { bootstrapSql } = await import('../scripts/bootstrap-people.mjs' as string);
    await db.exec(bootstrapSql({ owner: OWNER, admins: [{ id: ADMIN, name: 'Amr Admin' }], shifts: [{ id: STAFF[0], name: 'Sara Shift' }, { id: STAFF[1], name: 'Samy Shift' }] }));
    await setClock(db, this.iso());
    for (let i = 0; i < 14; i++) {
      const uid = U(100 + i), type = i % 2 ? 'non_student' : 'student', mac = `aa:bb:cc:00:00:${String(i).padStart(2, '0')}`;
      await db.exec(`insert into auth.users values ('${uid}', 'c${i}@example.com', now())`);
      await as(db, uid, () => q(db, `insert into customers (auth_user_id, name, phone, email, customer_type) values ($1,$2,$3,$4,$5)`, [uid, `Customer ${i}`, `0101000${String(1000 + i)}`, `c${i}@example.com`, type]));
      const id = (await q<any>(db, `select id from customers where auth_user_id = '${uid}'`))[0].id;
      await as(db, uid, () => q(db, `select sync_my_email_confirmation()`));
      await as(db, uid, () => q(db, `select register_my_device($1, 'phone')`, [mac]));
      this.cust.push({ id, uid, type, mac });
    }
    await as(db, ADMIN, () => q(db, `select set_space_capacity('floor1', 2)`)); await as(db, ADMIN, () => q(db, `select set_space_capacity('floor2', 2)`));
    const cat = (await as(db, ADMIN, () => q<any>(db, `insert into menu_categories (name, sort_order) values ('Drinks', 1) returning id`)))[0].id;
    await as(db, ADMIN, () => q(db, `insert into menu_items (category_id, name, price) values ($1,'Tea',15),($1,'Coffee',25),($1,'Sandwich',40),($1,'Juice',30)`, [cat]));
    this.items = (await q<any>(db, `select id from menu_items`)).map((x) => x.id);
    this.offer = (await as(db, ADMIN, () => q<any>(db, `insert into offers (name, period, space_code, minutes, price, valid_days) values ('Class weekly','weekly','classroom',600,400,7) returning id`)))[0].id;
  }

  /** run one action: business rejections are counted, anything else is a BUG */
  async act(name: string, who: string | null, fn: () => Promise<unknown>) {
    this.step++;
    try { await fn(); this.stats[name] = (this.stats[name] ?? 0) + 1; }
    catch (e: any) {
      const m = String(e.message ?? e);
      if (BUSINESS.test(m)) this.stats[`~${m.split(/[:\s]/)[0]}`] = (this.stats[`~${m.split(/[:\s]/)[0]}`] ?? 0) + 1;
      else this.bugs.push(`seed ${this.seed} step ${this.step} ${name} (${who ?? 'anon'}) @${this.iso()}: ${m}`);
    }
  }
  one = async (uid: string | null, sql: string, args: unknown[] = []) => (await as(this.db, uid, () => q<any>(this.db, sql, args)))[0];
  openShiftOf(): Promise<string | null> { return q<any>(this.db, `select st.auth_user_id uid from shifts sh join staff st on st.id = sh.staff_id where sh.closed_at is null limit 1`).then((r) => r[0]?.uid ?? null); }

  // ------------------------------------------------------------------ actions
  async customerOpens() {
    const c = this.pick(this.cust)!, space = this.pick(SPACES)!;
    await this.act('open_self', c.uid, () => this.one(c.uid, `select open_session($1,$2)`, [c.id, space]));
  }
  async staffOpens() { const s = await this.openShiftOf(); if (!s) return; const c = this.pick(this.cust)!;
    await this.act('open_staff', s, () => this.one(s, `select open_session($1,$2)`, [c.id, this.pick(SPACES)!])); }
  async closes(byStaff: boolean) {
    const live = await q<any>(this.db, `select s.id, c.uid from sessions s join (select id, auth_user_id uid from customers) c on c.id = s.customer_id where s.status = 'active'`);
    const s = this.pick(live); if (!s) return;
    const actor = byStaff ? await this.openShiftOf() : s.uid; if (!actor) return;
    await this.act(byStaff ? 'close_staff' : 'close_self', actor, () => this.one(actor, `select close_session($1)`, [s.id]));
  }
  async orders() {
    const live = await q<any>(this.db, `select s.id, c.auth_user_id uid, s.customer_id from sessions s join customers c on c.id = s.customer_id where s.status = 'active'`);
    const s = this.pick(live); if (!s) return;
    const lines = Array.from({ length: 1 + Math.floor(this.r() * 3) }, () => ({ item_id: this.pick(this.items)!, qty: 1 + Math.floor(this.r() * 3) }));
    await this.act('order', s.uid, () => this.one(s.uid, `select create_order($1,$2,$3::jsonb,null)`, [s.customer_id, s.id, JSON.stringify(lines)]));
  }
  async progressOrder() {
    const sh = await this.openShiftOf(); if (!sh) return;
    const o = this.pick(await q<any>(this.db, `select id, status::text st from orders where status in ('new','preparing','ready')`)); if (!o) return;
    const next: Record<string, string> = { new: 'preparing', preparing: 'ready', ready: 'delivered' };
    if (this.chance(0.12) && o.st === 'new') return void await this.act('cancel_order', sh, () => this.one(sh, `select cancel_order($1,'customer changed mind')`, [o.id]));
    await this.act('order_status', sh, () => this.one(sh, `select set_order_status($1,$2)`, [o.id, next[o.st]]));
  }
  async webhook(ref: string, amount: number, variant: 'ok' | 'fail' | 'dup' | 'card' | 'wrong' | 'forged') {
    const confirm = (r: string, a: number, ok: boolean) => asService(this.db, async () => (await q<any>(this.db, `select confirm_online_payment($1,$2,$3) r`, [r, a, ok]))[0]!.r);
    const obj = { amount_cents: Math.round(amount * 100) + (variant === 'wrong' ? 100 : 0), created_at: 'x', currency: 'EGP', error_occured: false, has_parent_transaction: false, id: ++this.ref, integration_id: 1,
      is_3d_secure: false, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: ref }, owner: 1, pending: false,
      source_data: { pan: '0101', sub_type: variant === 'card' ? 'Visa' : 'wallet', type: variant === 'card' ? 'card' : 'wallet' }, success: variant !== 'fail' };
    const sig = variant === 'forged' ? 'f'.repeat(128) : await sha512Hmac(hmacString(obj), SECRET);
    const times = variant === 'dup' ? 3 : 1;
    for (let i = 0; i < times; i++) {
      const out = await processCallback({ type: 'TRANSACTION', obj }, sig, SECRET, confirm, { allowedSourceTypes: WALLET_ONLY });
      if (out.status >= 500) throw new Error(`webhook ${out.status} ${out.result}`);
    }
  }
  async payOnline() {
    const kindRoll = this.r();
    const c = this.pick(this.cust)!;
    let args: any[], amount = 0;
    if (kindRoll < 0.55) {
      const s = this.pick(await q<any>(this.db, `select id, customer_id, amount from sessions where status = 'closed' and payment_status = 'unpaid' and amount > 0`)); if (!s) return;
      const owner = (await q<any>(this.db, `select auth_user_id uid from customers where id = '${s.customer_id}'`))[0].uid;
      args = [owner, `select create_payment_intent(p_customer => $1, p_kind => 'session', p_session => $2) r`, [s.customer_id, s.id]];
    } else if (kindRoll < 0.7) {
      const o = this.pick(await q<any>(this.db, `select id, customer_id from orders where payment_status = 'unpaid' and status <> 'cancelled'`)); if (!o) return;
      const owner = (await q<any>(this.db, `select auth_user_id uid from customers where id = '${o.customer_id}'`))[0].uid;
      args = [owner, `select create_payment_intent(p_customer => $1, p_kind => 'order', p_order => $2) r`, [o.customer_id, o.id]];
    } else if (kindRoll < 0.82) {
      args = [c.uid, `select create_payment_intent(p_customer => $1, p_kind => 'day_pass', p_space => $2) r`, [c.id, this.pick(['floor1', 'floor2'])!]];
    } else if (kindRoll < 0.92) {
      args = [c.uid, `select create_payment_intent(p_customer => $1, p_kind => 'hours', p_space => $2, p_hours => $3) r`, [c.id, this.pick(['floor1', 'floor2'])!, 1 + Math.floor(this.r() * 5)]];
    } else {
      args = [c.uid, `select create_payment_intent(p_customer => $1, p_kind => 'offer', p_offer => $2) r`, [c.id, this.offer]];
    }
    await this.act('pay_online', args[0], async () => {
      const intent = (await this.one(args[0], args[1], args[2])).r; amount = Number(intent.amount);
      await asService(this.db, () => q(this.db, `select attach_provider_ref($1, $2)`, [intent.payment_id, `pm-${intent.payment_id}`]));
      const v = this.chance(0.12) ? 'abandon' : this.pick(['ok', 'ok', 'ok', 'ok', 'ok', 'fail', 'dup', 'card', 'wrong', 'forged'] as const)!;
      if (v !== 'abandon') await this.webhook(`pm-${intent.payment_id}`, amount, v);
    });
  }
  /** several closed sessions of different customers paid in ONE call; the batch is atomic */
  async groupPay() {
    const sh = await this.openShiftOf(); if (!sh) return;
    const rows = await q<any>(this.db, `select id from sessions where status = 'closed' and payment_status = 'unpaid' and amount > 0 order by closed_at limit 4`); if (rows.length < 2) return;
    const before = Number((await q<any>(this.db, `select count(*)::int n from payments where status = 'paid'`))[0].n);
    await this.act('group_pay', sh, async () => {
      const r = (await this.one(sh, `select record_cash_sales($1::uuid[]) r`, [rows.map((x) => x.id)])).r;
      const after = Number((await q<any>(this.db, `select count(*)::int n from payments where status = 'paid'`))[0].n);
      if (r.count !== rows.length || after - before !== rows.length) this.bugs.push(`seed ${this.seed} group_pay paid ${after - before} of ${rows.length} (reported ${r.count})`);
    });
  }
  /** customer_profile must agree with the raw tables */
  async profile() {
    const sh = await this.openShiftOf(); if (!sh) return; const c = this.pick(this.cust)!;
    await this.act('profile', sh, async () => {
      const p = (await this.one(sh, `select customer_profile($1) p`, [c.id])).p;
      const raw = (await q<any>(this.db, `select (select count(*) from sessions where customer_id = '${c.id}' and status = 'closed')::int v, (select coalesce(sum(amount),0) from payments where customer_id = '${c.id}' and status = 'paid')::float8 t`))[0];
      if (p.visits !== raw.v || Number(p.total_spent) !== raw.t) this.bugs.push(`seed ${this.seed} profile mismatch for ${c.id}: ${JSON.stringify({ p: [p.visits, p.total_spent], raw })}`);
    });
  }
  async payCash() {
    const sh = await this.openShiftOf(); if (!sh) return;
    const roll = this.r();
    let sql: string, args: unknown[];
    if (roll < 0.5) { const s = this.pick(await q<any>(this.db, `select id, customer_id from sessions where status = 'closed' and payment_status = 'unpaid' and amount > 0`)); if (!s) return;
      sql = `select record_cash_sale($1,'session',$2)`; args = [s.customer_id, s.id]; }
    else if (roll < 0.7) { const o = this.pick(await q<any>(this.db, `select id, customer_id from orders where payment_status = 'unpaid' and status <> 'cancelled'`)); if (!o) return;
      sql = `select record_cash_sale($1,'order',null,$2)`; args = [o.customer_id, o.id]; }
    else if (roll < 0.82) { const c = this.pick(this.cust)!; sql = `select record_cash_sale($1,'day_pass',null,null,$2)`; args = [c.id, this.pick(['floor1', 'floor2'])!]; }
    else if (roll < 0.92) { const c = this.pick(this.cust)!; sql = `select record_cash_sale($1,'hours',null,null,$2,$3)`; args = [c.id, 'floor1', 1 + Math.floor(this.r() * 4)]; }
    else { const c = this.pick(this.cust)!; sql = `select record_cash_sale($1,'offer',null,null,null,null,$2)`; args = [c.id, this.offer]; }
    await this.act('pay_cash', sh, () => this.one(sh, sql, args));
  }
  async booking() {
    const c = this.pick(this.cust)!;
    const day = Math.floor(this.r() * 5), hour = 8 + Math.floor(this.r() * 12), len = this.pick([1, 2, 3])!;
    const start = new Date(Math.ceil((this.t + day * 86400000 + 3600000) / 900000) * 900000); start.setUTCHours(hour, 0, 0, 0);
    const s = start.getTime() < this.t ? new Date(this.t + 7200000 - ((this.t + 7200000) % 900000)) : start;
    await this.act('book', c.uid, () => this.one(c.uid, `select book_classroom($1,$2)`, [s.toISOString(), new Date(s.getTime() + len * 3600000).toISOString()]));
    if (this.chance(0.3)) { const b = this.pick(await q<any>(this.db, `select id, customer_id from classroom_bookings where status = 'booked' and starts_at > now()`)); 
      if (b) { const uid = (await q<any>(this.db, `select auth_user_id uid from customers where id = '${b.customer_id}'`))[0].uid; await this.act('cancel_book', uid, () => this.one(uid, `select cancel_classroom_booking($1)`, [b.id])); } }
  }
  async adjust() {
    const s = this.pick(await q<any>(this.db, `select id, opened_at from sessions where status = 'closed' and payment_status = 'unpaid' and amount > 0`)); if (!s) return;
    const when = new Date(Date.parse(s.opened_at) + (20 + Math.floor(this.r() * 200)) * 60000).toISOString();
    await this.act('adjust', ADMIN, () => this.one(ADMIN, `select adjust_session($1,$2,'customer left earlier than staff noticed')`, [s.id, when]));
  }
  async deleteCustomer() {
    const c = this.pick(this.cust); if (!c) return;
    await this.act('delete_customer', ADMIN, () => this.one(ADMIN, `select delete_customer($1,'asked to be removed')`, [c.id]));
    this.cust = this.cust.filter((x) => x.id !== c.id);
  }

  async randomAction() {
    const roll = this.r();
    if (roll < 0.14) return this.customerOpens(); if (roll < 0.20) return this.staffOpens();
    if (roll < 0.30) return this.closes(false); if (roll < 0.36) return this.closes(true);
    if (roll < 0.46) return this.orders(); if (roll < 0.58) return this.progressOrder();
    if (roll < 0.72) return this.payOnline(); if (roll < 0.79) return this.payCash(); if (roll < 0.84) return this.groupPay();
    if (roll < 0.89) return this.booking(); if (roll < 0.93) return this.adjust();
    if (roll < 0.94) return this.deleteCustomer(); if (roll < 0.96) return this.profile();
    return this.act('radius', null, async () => { for (const c of this.cust) await asService(this.db, () => q(this.db, `select radius_authorize($1)`, [c.mac])); });
  }

  // ------------------------------------------------------------------ shifts + day loop
  async openShift(uid: string, cash: number) { await this.act('start_shift', uid, () => this.one(uid, `select start_shift($1)`, [cash])); }
  async closeShift(honest: boolean) {
    const uid = await this.openShiftOf(); if (!uid) return;
    await this.act('close_shift', uid, async () => {
      const exp = Number((await this.one(uid, `select current_shift_summary() s`)).s.expected_cash);
      await this.one(uid, `select close_shift($1)`, [honest ? exp : Math.max(0, exp - 20 - Math.floor(this.r() * 80))]);
    });
  }
  async day(dayIdx: number, opts: { forgetRate?: number; thiefStaff?: string; start?: string } = {}) {
    const start = opts.start ?? '08:30';
    // a customer who arrives 30 minutes early is refused (working hours), then the day really starts
    this.t = Date.parse(`2026-12-${14 + dayIdx}T${start}:00+02:00`) - 30 * 60000; await setClock(this.db, this.iso());
    await this.customerOpens();
    this.t += 30 * 60000; await setClock(this.db, this.iso());
    await this.act('auto_close', null, () => asService(this.db, () => q(this.db, `select auto_close_stale_sessions()`)));
    await this.openShift(STAFF[0], 200);
    for (let i = 0; i < 80; i++) {
      await this.tick(2, 14);
      const hour = new Date(this.t).getUTCHours() + 2;
      if (hour >= 15 && (await this.openShiftOf()) === STAFF[0]) { await this.closeShift(!opts.thiefStaff || opts.thiefStaff !== STAFF[0]); await this.openShift(STAFF[1], 150); }
      if (hour >= 23) break;
      await this.randomAction();
    }
    await this.act('auto_close', null, () => asService(this.db, () => q(this.db, `select auto_close_stale_sessions()`)));
    // closing time: most customers close; a few "forget" (the realistic leak)
    for (const s of await q<any>(this.db, `select s.id, c.auth_user_id uid from sessions s join customers c on c.id = s.customer_id where s.status = 'active'`)) {
      if (this.chance(opts.forgetRate ?? 0.15)) continue;
      const staff = await this.openShiftOf();
      if (staff) await this.act('close_eod', staff, () => this.one(staff, `select close_session($1)`, [s.id]));
    }
    await this.closeShift(!opts.thiefStaff || opts.thiefStaff !== STAFF[1]);
    await this.invariants(`end of day ${dayIdx}`);
  }

  // ------------------------------------------------------------------ invariants
  async invariants(when: string) {
    const bad = (m: string, rows: unknown[]) => { if (rows.length) this.bugs.push(`seed ${this.seed} [${when}] INVARIANT ${m}: ${JSON.stringify(rows).slice(0, 400)}`); };
    const d = this.db;
    bad('two active sessions for one customer', await q(d, `select customer_id from sessions where status = 'active' group by 1 having count(*) > 1`));
    bad('session marked paid without exactly one paid payment', await q(d, `select s.id from sessions s where s.payment_status = 'paid' and (select count(*) from payments p where p.session_id = s.id and p.status = 'paid' and p.kind = 'session') <> 1`));
    bad('paid session payment on a session that is not paid', await q(d, `select p.id from payments p join sessions s on s.id = p.session_id where p.kind = 'session' and p.status = 'paid' and s.payment_status <> 'paid'`));
    bad('paid payment amount differs from session amount', await q(d, `select p.id, p.amount, s.amount from payments p join sessions s on s.id = p.session_id where p.kind = 'session' and p.status = 'paid' and p.amount <> s.amount`));
    bad('capacity exceeded', await q(d, `select s.code, count(*) from spaces s join sessions x on x.space_code = s.code and x.status = 'active' where s.capacity is not null group by s.code, s.capacity having count(*) > s.capacity`));
    bad('occupancy() disagrees with the sessions table', await as(d, ADMIN, () => q(d, `select o.space_code from occupancy() o where o.in_use <> (select count(*) from sessions x where x.space_code = o.space_code and x.status = 'active')`)));
    for (let g = 0; g < 3; g++) {
      const day = (await q<any>(d, `select (app.service_date(app.now()) - ${g})::text dd`))[0]!.dd;
      const rep = Number((await as(d, ADMIN, () => q<any>(d, `select close_day($1) r`, [day])))[0]!.r.revenue);
      const raw = Number((await q<any>(d, `select coalesce(sum(amount),0) t from payments where status = 'paid' and app.service_date(paid_at) = $1`, [day]))[0]!.t);
      bad(`close_day(${day}) revenue differs from payments`, rep === raw ? [] : [{ rep, raw }]);
    }
    bad('session opened outside working hours', await q(d, `select id from sessions where not app.is_open(opened_at)`));
    bad('session billed past closing time', await q(d, `select id from sessions where closed_at > app.closing_at(opened_at)`));
    bad('negative money', await q(d, `select id from payments where amount < 0 union all select id from sessions where amount < 0`));
    bad('hour pack out of bounds', await q(d, `select id from hour_packs where minutes_left < 0 or minutes_left > minutes_total`));
    bad('future booking of a deleted customer still booked', await q(d, `select b.id from classroom_bookings b join customers c on c.id = b.customer_id where c.deleted_at is not null and b.status = 'booked' and b.ends_at > app.now()`));
    bad('overlapping classroom bookings', await q(d, `select a.id from classroom_bookings a join classroom_bookings b on a.id < b.id and a.status = 'booked' and b.status = 'booked' and a.starts_at < b.ends_at and b.starts_at < a.ends_at`));
    bad('closed session with impossible times/minutes', await q(d, `select id from sessions where status = 'closed' and (closed_at < opened_at or billed_minutes < 0 or billed_minutes % 15 <> 0 or billed_minutes + 15 <= real_minutes)`));
    bad('day cap exceeded', await q(d, `select s.customer_id, s.space_code, app.service_date(s.opened_at) dday, sum(s.amount) total, max(r.day_cap) cap from sessions s join customers c on c.id = s.customer_id
      join pricing_rules r on r.space_code = s.space_code and r.customer_type = c.customer_type and r.active and r.day_cap is not null
      where s.status = 'closed' group by 1, 2, 3 having sum(s.amount) > max(r.day_cap)`));
    bad('cash ledger != cash payments per shift', await q(d, `select sh.id from shifts sh where coalesce((select sum(amount) from cash_ledger l where l.shift_id = sh.id and l.direction = 'in'), 0) <> coalesce((select sum(amount) from payments p where p.shift_id = sh.id and p.method = 'cash' and p.status = 'paid'), 0)`));
    bad('closed shift arithmetic', await q(d, `select id, opening_cash, expected_cash, counted_cash, difference from shifts where closed_at is not null and (expected_cash <> opening_cash + coalesce((select sum(amount) from cash_ledger l where l.shift_id = shifts.id and direction = 'in'),0) - coalesce((select sum(amount) from cash_ledger l where l.shift_id = shifts.id and direction = 'out'),0) or difference <> counted_cash - expected_cash)`));
    bad('order total != items', await q(d, `select o.id from orders o where o.total <> coalesce((select sum(qty * unit_price) from order_items i where i.order_id = o.id), 0)`));
    bad('cancelled order has a paid payment', await q(d, `select o.id from orders o where o.status = 'cancelled' and exists (select 1 from payments p where p.order_id = o.id and p.status = 'paid')`));
    bad('wifi accepted without an active session (or refused with one)', await q(d, `select null`).then(async () => {
      const out: unknown[] = [];
      for (const c of this.cust) {
        const a = (await asService(d, async () => (await q<any>(d, `select radius_authorize($1) r`, [c.mac]))[0]!.r)).accept;
        const live = (await q<any>(d, `select count(*)::int n from sessions s join customers x on x.id = s.customer_id where s.customer_id = '${c.id}' and s.status = 'active' and x.deleted_at is null`))[0]!.n > 0;
        if (a !== live) out.push({ mac: c.mac, accept: a, active: live });
      }
      return out;
    }));
    const days = await q<any>(d, `select distinct app.service_date(paid_at) as dd from payments where status = 'paid'`);
    for (const { dd: day } of days) {
      const dash = (await this.one(OWNER, `select owner_dashboard($1::date,$1::date) d`, [day])).d;
      const direct = (await q<any>(d, `select coalesce(sum(amount),0) total, coalesce(sum(amount) filter (where method = 'cash'),0) cash from payments where status = 'paid' and app.service_date(paid_at) = $1::date`, [day]))[0];
      if (Number(dash.totals.paid_total) !== Number(direct.total) || Number(dash.totals.cash_total) !== Number(direct.cash)) this.bugs.push(`seed ${this.seed} [${when}] INVARIANT owner dashboard != payments on ${day}: ${JSON.stringify(dash.totals)} vs ${JSON.stringify(direct)}`);
    }
  }
}

const range = (process.env.SIM_RANGE ?? '').match(/^(\d+)-(\d+)$/);   // SIM_RANGE=9-60 for a wide sweep
const seeds = range ? Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, i) => Number(range[1]) + i)
  : process.env.SIM_SEED ? [Number(process.env.SIM_SEED)] : [1, 2, 3, 4, 5, 6, 7, 8];
const TOTAL: Record<string, number> = {};
for (const seed of seeds) {
  test(`simulation seed ${seed}: 3 busy days, ~240 random actions each — no unexpected error, every invariant holds`, async () => {
    const sim = new Sim(seed, '2026-12-14T08:00:00+02:00'); await sim.init();
    for (let day = 0; day < 3; day++) await sim.day(day);
    assert.deepEqual(sim.bugs, [], `\n${sim.bugs.slice(0, 12).join('\n')}\nstats: ${JSON.stringify(sim.stats)}`);
    assert.ok((sim.stats.pay_online ?? 0) + (sim.stats.pay_cash ?? 0) > 10, 'simulation did not exercise payments');
    assert.ok((sim.stats['~outside_hours'] ?? 0) >= 3, 'early arrivals must be refused every morning');
    for (const [k, v] of Object.entries(sim.stats)) TOTAL[k] = (TOTAL[k] ?? 0) + v;
  });
}

test('across all seeds the simulator really exercised group checkout, profiles, capacity refusals and the hours rule', () => {
  for (const k of ['group_pay', 'profile', 'open_self', 'pay_cash', '~outside_hours', '~space_full']) assert.ok((TOTAL[k] ?? 0) > 0, `${k} never ran: ${JSON.stringify(TOTAL)}`);
  console.log('SIM TOTALS', JSON.stringify(TOTAL));
});

test('simulation on a FRIDAY (opens 16:00): the same rules hold, early arrivals are refused, nothing is billed past 23:00', async () => {
  for (const seed of [31, 32, 33]) {
    const sim = new Sim(seed, '2026-12-18T08:00:00+02:00'); await sim.init();
    await sim.day(4, { start: '16:00' });
    assert.deepEqual(sim.bugs, [], `\n${sim.bugs.slice(0, 12).join('\n')}\nstats: ${JSON.stringify(sim.stats)}`);
    assert.ok((sim.stats['~outside_hours'] ?? 0) >= 1);
  }
});

test('forgotten session: closed automatically after stale_session_hours, billed with the day cap, staff alerted, Wi-Fi cut', async () => {
  const sim = new Sim(99, '2026-12-14T09:00:00+02:00'); await sim.init();
  await sim.openShift(STAFF[0], 100);
  const c = sim.cust[0]!;
  await sim.one(c.uid, `select open_session($1,'floor1')`, [c.id]);
  assert.equal((await asService(sim.db, async () => (await q<any>(sim.db, `select radius_authorize($1) r`, [c.mac]))[0]!.r)).accept, true);
  sim.t += 30 * 3600000; await setClock(sim.db, sim.iso());                       // customer forgot, 30 hours later
  const n = await asService(sim.db, async () => (await q<any>(sim.db, `select auto_close_stale_sessions() n`))[0]!.n);
  assert.equal(n, 1);
  const s = (await q<any>(sim.db, `select status, amount, billed_minutes from sessions where customer_id = '${c.id}'`))[0]!;
  assert.equal(s.status, 'closed'); assert.equal(s.billed_minutes, 720); assert.ok(Number(s.amount) <= 80 && Number(s.amount) > 0);
  assert.equal((await q<any>(sim.db, `select count(*)::int n from alerts where kind = 'stale_session_closed'`))[0]!.n, 1);
  assert.equal((await asService(sim.db, async () => (await q<any>(sim.db, `select radius_authorize($1) r`, [c.mac]))[0]!.r)).accept, false);
  assert.equal(await asService(sim.db, async () => (await q<any>(sim.db, `select auto_close_stale_sessions() n`))[0]!.n), 0);  // idempotent
});

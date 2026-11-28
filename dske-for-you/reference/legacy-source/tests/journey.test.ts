// One continuous "opening day" against the real schema + the real edge logic: everything between a stranger scanning the QR
// and the owner reading the end-of-day numbers. If this passes, the pieces agree with each other, not just with themselves.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, setClock, as, asService, q, expectFail } from './harness';
import { processCallback, sha512Hmac, hmacString, WALLET_ONLY } from '../supabase/functions/_shared/paymob';
import { handleRadius } from '../supabase/functions/_shared/radius';

const AUTH = `create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`;
const U = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const OWNER = U(1), ADMIN = U(2), SARA = U(3), SALMA = U(10), NADER = U(11);
const D = '2026-12-10', T = (hhmm: string, day = D) => `${day}T${hhmm}:00+02:00`;
const MAC = 'aa:bb:cc:00:00:01';
const SECRET = 'webhook-secret';
let db: PGlite, salma: string, nader: string;

const rpc = (uid: string | null, sql: string, args: unknown[] = []) => as(db, uid, async () => (await q<any>(db, sql, args))[0]);
const svc = <T>(fn: () => Promise<T>) => asService(db, fn);

before(async () => {
  db = await freshDb(AUTH);
  const { bootstrapSql } = await import('../scripts/bootstrap-people.mjs' as string);
  await db.exec(bootstrapSql({ owner: OWNER, admins: [{ id: ADMIN, name: 'Amr Admin' }], shifts: [{ id: SARA, name: 'Sara Shift' }] }));
  await setClock(db, T('09:00'));
});

test('1. registration: profile row + unconfirmed email -> clicking the emailed link confirms it -> customer can use the app', async () => {
  for (const [uid, email, name, phone, type] of ([[SALMA, 'salma@example.com', 'Salma Ahmed', '01012345678', 'student'], [NADER, 'nader@example.com', 'Nader Said', '01112345678', 'non_student']] as [string, string, string, string, string][])) {
    await db.exec(`insert into auth.users (id, email) values ('${uid}', '${email}')`);
    await as(db, uid, () => q(db, `insert into customers (auth_user_id, name, phone, email, customer_type) values ($1,$2,$3,$4,$5)`, [uid, name, phone, email, type]));
  }
  await expectFail(as(db, SALMA, () => q(db, `select open_session(c.id, 'floor1') from customers c where c.auth_user_id = $1`, [SALMA])), 'email_not_confirmed');
  await db.exec(`update auth.users set email_confirmed_at = now() where id in ('${SALMA}', '${NADER}')`);       // the link was clicked
  assert.equal((await as(db, SALMA, () => q<any>(db, `select email_confirmed from customers`)))[0].email_confirmed, true);
  salma = (await q<any>(db, `select id from customers where auth_user_id = '${SALMA}'`))[0].id;
  nader = (await q<any>(db, `select id from customers where auth_user_id = '${NADER}'`))[0].id;
});

test('2. wi-fi: unknown phone is captive, registering the device + opening a session lets it through, closing cuts it', async () => {
  const radius = (path: string, body: any) => handleRadius({
    authorize: async (m) => (await svc(async () => (await q<any>(db, `select radius_authorize($1) r`, [m]))[0].r)),
    accounting: async (m, s) => svc(async () => (await q<any>(db, `select radius_accounting($1,$2) r`, [m, s]))[0].r),
    captive: async (m) => svc(async () => (await q<any>(db, `select captive_status($1) r`, [m]))[0].r),
    stale: async () => svc(() => q<any>(db, `select * from radius_stale_online()`)),
    forceStop: async (m) => svc(async () => (await q<any>(db, `select radius_force_stop($1) r`, [m]))[0].r),
  }, 'sec', { path, secretHeader: 'sec', body });
  assert.equal((await radius('/radius/authorize', { mac: MAC })).status, 401);
  await rpc(SALMA, `select register_my_device($1, 'phone')`, [MAC]);
  assert.equal((await radius('/radius/authorize', { mac: MAC })).status, 401);                          // device known, but no session yet
  assert.equal(((await radius('/radius/captive', { mac: MAC })).body as any).captive, true);
  await setClock(db, T('10:00'));
  const sid = (await rpc(SALMA, `select open_session($1, 'floor1') id`, [salma])).id;
  assert.equal((await radius('/radius/authorize', { mac: MAC })).status, 200);
  assert.equal((await radius('/radius/accounting', { mac: MAC, status: 'start' })).status, 200);
  assert.equal(((await radius('/radius/captive', { mac: MAC })).body as any).captive, false);
  await expectFail(rpc(SALMA, `select open_session($1, 'floor1')`, [salma]), 'customer_already_has_active_session');
  (globalThis as any).__sid = sid;
});

test('3. drinks: customer orders inside the session, staff prepares and delivers, totals come from the database', async () => {
  const cat = (await as(db, ADMIN, () => q<any>(db, `insert into menu_categories (name, sort_order) values ('مشروبات', 1) returning id`)))[0].id;     // management builds the menu
  await as(db, ADMIN, () => q(db, `insert into menu_items (category_id, name, price) values ($1, 'شاي', 15), ($1, 'قهوة', 25)`, [cat]));
  const items = await q<any>(db, `select id, price from menu_items where active order by price limit 2`);
  const o = (await rpc(SALMA, `select create_order($1, $2, $3::jsonb, null) r`, [salma, (globalThis as any).__sid, JSON.stringify([{ item_id: items[0].id, qty: 2 }, { item_id: items[1].id, qty: 1 }])])).r;
  assert.equal(Number(o.total), Number(items[0].price) * 2 + Number(items[1].price));
  await rpc(SARA, `select start_shift(100)`);
  for (const st of ['preparing', 'ready', 'delivered']) await rpc(SARA, `select set_order_status($1, $2)`, [o.order_id, st]);
  (globalThis as any).__order = o;
});

test('4. close after 2h (student floor1 = 15/h): billed 30, then paid ONLINE by wallet through the signed webhook; a CARD payment is never credited', async () => {
  await setClock(db, T('12:00'));
  const c = (await rpc(SALMA, `select close_session($1) r`, [(globalThis as any).__sid])).r;
  assert.equal(Number(c.amount), 30); assert.equal(c.billed_minutes, 120);
  const intent = (await rpc(SALMA, `select create_payment_intent(p_customer => $1, p_kind => 'session', p_session => $2, p_order => null, p_space => null, p_hours => null, p_offer => null) r`, [salma, (globalThis as any).__sid])).r;
  assert.equal(Number(intent.amount), 30);
  await svc(() => q(db, `select attach_provider_ref($1, 'pm-1')`, [intent.payment_id]));

  const confirm = (ref: string, amount: number, ok: boolean) => svc(async () => (await q<any>(db, `select confirm_online_payment($1,$2,$3) r`, [ref, amount, ok]))[0].r);
  const obj = (over: any = {}) => ({ amount_cents: 3000, created_at: '2026-12-10T10:00:00', currency: 'EGP', error_occured: false, has_parent_transaction: false, id: 1, integration_id: 9, is_3d_secure: false, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: 'pm-1' }, owner: 1, pending: false, source_data: { pan: '01012345678', sub_type: 'wallet', type: 'wallet' }, success: true, ...over });
  const post = async (o: any, sign = true) => processCallback({ type: 'TRANSACTION', obj: o }, sign ? await sha512Hmac(hmacString(o), SECRET) : 'f'.repeat(128), SECRET, confirm, { allowedSourceTypes: WALLET_ONLY });
  const card = obj({ source_data: { type: 'card', sub_type: 'Visa', pan: '4111' } });
  assert.equal((await post(card)).result, 'rejected_non_wallet');
  assert.equal((await q<any>(db, `select payment_status from sessions where id = '${(globalThis as any).__sid}'`))[0].payment_status, 'unpaid');
  assert.equal((await post(obj(), false)).status, 401);                                                    // forged callback
  const wrong = await post(obj({ amount_cents: 1 }));
  assert.notEqual(wrong.result, 'paid');
  assert.equal((await q<any>(db, `select payment_status from sessions where id = '${(globalThis as any).__sid}'`))[0].payment_status, 'unpaid');   // wrong amount never marks it paid
  assert.equal((await post(obj())).result, 'paid');
  assert.notEqual((await post(obj())).status, 500);                                                         // replay of the same callback is harmless
  assert.equal((await q<any>(db, `select payment_status from sessions where id = '${(globalThis as any).__sid}'`))[0].payment_status, 'paid');
  assert.equal((await q<any>(db, `select count(*)::int n from payments where session_id = '${(globalThis as any).__sid}' and status = 'paid'`))[0].n, 1);
});

test('5. after closing, the router no longer gets an accept, and the gateway sweep disconnects the still-online device exactly once', async () => {
  assert.equal((await svc(async () => (await q<any>(db, `select radius_authorize($1) r`, [MAC]))[0].r)).accept, false);
  const stale = await svc(() => q<any>(db, `select * from radius_stale_online()`));
  assert.deepEqual(stale.map((r: any) => r.mac), [MAC]);
  const { sweepOnce } = await import('../infra/gateway/sweep.mjs' as string);
  const kicked: string[] = [];
  const deps = { stale: async () => stale, disconnect: async (m: string) => { kicked.push(m); return true; }, markStopped: (m: string) => svc(() => q(db, `select radius_force_stop($1)`, [m])) };
  assert.deepEqual(await sweepOnce(deps), { found: 1, disconnected: 1, failed: 0 });
  assert.deepEqual(await svc(() => q<any>(db, `select * from radius_stale_online()`)), []);
  assert.deepEqual(kicked, [MAC]);
});

test('6. rules: Floor 2 non-student has no full-day; student full-day is 100 and bought once; classroom needs an offer', async () => {
  await expectFail(rpc(NADER, `select create_payment_intent(p_customer => $1, p_kind => 'day_pass', p_session => null, p_order => null, p_space => 'floor2', p_hours => null, p_offer => null)`, [nader]), 'no_day_pass');
  const i = (await rpc(SALMA, `select create_payment_intent(p_customer => $1, p_kind => 'day_pass', p_session => null, p_order => null, p_space => 'floor2', p_hours => null, p_offer => null) r`, [salma])).r;
  assert.equal(Number(i.amount), 100);
  await expectFail(rpc(SALMA, `select open_session($1, 'classroom')`, [salma]), 'classroom_requires_offer');
});

test('7. classroom: cash sale of a weekly offer by the shift supervisor -> prepaid hours -> booking -> double booking refused -> cancel', async () => {
  const offer = (await as(db, ADMIN, () => q<any>(db, `insert into offers (name, period, space_code, minutes, price, valid_days) values ('weekly', 'weekly', 'classroom', 360, 400, 7) returning id`)))[0].id;
  await rpc(SARA, `select record_cash_sale($1, 'offer', null, null, null, null, $2)`, [salma, offer]);
  const start = '2026-12-12T08:00:00.000Z', end = '2026-12-12T10:00:00.000Z';
  const b = (await rpc(SALMA, `select book_classroom($1,$2) id`, [start, end])).id;
  await rpc(SARA, `select record_cash_sale($1, 'offer', null, null, null, null, $2)`, [nader, offer]);
  await expectFail(rpc(NADER, `select book_classroom($1,$2)`, ['2026-12-12T09:00:00.000Z', '2026-12-12T11:00:00.000Z']), 'slot_taken');
  await rpc(SALMA, `select cancel_classroom_booking($1)`, [b]);
  await rpc(NADER, `select book_classroom($1,$2)`, ['2026-12-12T09:00:00.000Z', '2026-12-12T11:00:00.000Z']);
});

test('8. end of day: shift closes with the right cash, the owner dashboard adds up, and the owner (and only the owner) can read it', async () => {
  await setClock(db, T('22:00'));
  const summary = (await rpc(SARA, `select current_shift_summary() s`)).s;
  assert.equal(Number(summary.cash_in), 800);                                                      // two cash offer sales
  const closed = (await rpc(SARA, `select close_shift($1) r`, [100 + 800])).r;
  assert.equal(Number(closed.difference), 0);
  const dash = (await rpc(OWNER, `select owner_dashboard($1::date, $2::date) d`, [D, D])).d;
  assert.equal(Number(dash.totals.cash_total), 800); assert.equal(Number(dash.totals.online_total), 30);
  assert.equal(Number(dash.totals.paid_total), 830);
  assert.equal(dash.staff_risk.find((s: any) => s.staff === 'Sara Shift').cash_difference == 0, true);
  for (const uid of [ADMIN, SARA, SALMA, null]) await expectFail(rpc(uid, `select owner_dashboard($1::date, $2::date)`, [D, D]), uid ? 'forbidden' : 'permission denied');
  assert.equal((await rpc(OWNER, `select app.role() r`)).r, 'owner');
  assert.equal((await q<any>(db, `select count(*)::int n from alerts where kind = 'payment_rejected_non_wallet'`))[0].n, 0);   // alert is raised by the edge function, not SQL
  assert.equal((await q<any>(db, `select count(*)::int n from audit_log`))[0].n > 10, true);
});

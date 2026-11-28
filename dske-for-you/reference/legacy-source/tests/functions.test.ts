import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, asService, q, expectFail, IDS } from './harness';
import { normalizeEgPhone, maskEmail } from '../supabase/functions/_shared/phone';
import { phoneLogin, LIMITS, type PhoneLoginDeps } from '../supabase/functions/_shared/phone-login';
import { validateCheckoutRequest, createCheckout, type CheckoutDeps } from '../supabase/functions/_shared/checkout';
import { dispatchAlerts, type Channel } from '../supabase/functions/_shared/dispatch';

// ---------------------------------------------------------------- phone
test('phone normalisation: all common Egyptian spellings -> 01XXXXXXXXX; garbage -> null', () => {
  for (const s of ['01012345678', '+201012345678', '201012345678', '00201012345678', '1012345678',
                   '010 1234 5678', '010-1234-5678', '(010) 1234.5678', '٠١٠١٢٣٤٥٦٧٨', '۰۱۰۱۲۳۴۵۶۷۸', '+20 10 1234 5678'])
    assert.equal(normalizeEgPhone(s), '01012345678', s);
  assert.equal(normalizeEgPhone('01112345678'), '01112345678');
  assert.equal(normalizeEgPhone('01212345678'), '01212345678');
  assert.equal(normalizeEgPhone('01512345678'), '01512345678');
  for (const bad of ['', '0101234567', '010123456789', '01312345678', '02012345678', 'abc', null, undefined, 1012345678, '+441012345678'])
    assert.equal(normalizeEgPhone(bad as any), null, String(bad));
  assert.equal(maskEmail('salma@example.com'), 'sa***@example.com');
});

// ---------------------------------------------------------------- phone login
function loginDeps(over: Partial<PhoneLoginDeps> = {}) {
  const sent: string[] = [], hits: string[] = [];
  const deps: PhoneLoginDeps = {
    async throttle(key) { hits.push(key); return true; },
    async findCustomerEmail(p) { return p === '01012345678' ? 'salma@example.com' : null; },
    async sendMagicLink(e) { sent.push(e); },
    ...over,
  };
  return { deps, sent, hits };
}

test('phone login: registered phone gets a magic link; unknown phone gets the IDENTICAL response and no email', async () => {
  const a = loginDeps(); const b = loginDeps();
  const known = await phoneLogin(a.deps, '+20 10 1234 5678', '1.2.3.4');
  const unknown = await phoneLogin(b.deps, '01199999999', '1.2.3.4');
  assert.deepEqual(a.sent, ['salma@example.com']);
  assert.deepEqual(b.sent, []);
  assert.deepEqual(known, unknown);                       // no account enumeration
  assert.deepEqual(known, { status: 200, body: { ok: true, code: 'sent_if_registered' } });
  assert.deepEqual(a.hits, ['phone:01012345678', 'ip:1.2.3.4']);
});

test('phone login: invalid phone -> 400 before any throttle/lookup; throttle -> 429 without lookup', async () => {
  const a = loginDeps();
  assert.equal((await phoneLogin(a.deps, 'hello', null)).status, 400);
  assert.equal(a.hits.length, 0);

  let looked = false;
  const b = loginDeps({ throttle: async () => false, findCustomerEmail: async () => { looked = true; return 'x@y.zz'; } });
  assert.deepEqual(await phoneLogin(b.deps, '01012345678', '9.9.9.9'), { status: 429, body: { ok: false, code: 'too_many_requests' } });
  assert.equal(looked, false);
  assert.equal(b.sent.length, 0);

  const c = loginDeps({ throttle: async (k) => !k.startsWith('ip:') });   // only the IP bucket is exhausted
  assert.equal((await phoneLogin(c.deps, '01012345678', '9.9.9.9')).status, 429);
});

test('phone login: provider failure is swallowed (same 200) and logged, never leaked', async () => {
  const logs: string[] = [];
  const a = loginDeps({ sendMagicLink: async () => { throw new Error('smtp down'); }, log: (m) => logs.push(m) });
  assert.deepEqual(await phoneLogin(a.deps, '01012345678', null), { status: 200, body: { ok: true, code: 'sent_if_registered' } });
  assert.ok(logs[0]?.includes('smtp down'));
  assert.ok(LIMITS.perPhone.max <= 5);
});

// ---------------------------------------------------------------- checkout
const U = '11111111-2222-3333-4444-555555555555';

test('checkout request validation: required fields per kind, uuid/space/hours sanity, no amount accepted', () => {
  assert.deepEqual(validateCheckoutRequest({ kind: 'day_pass', space: 'floor1' }), { kind: 'day_pass', space: 'floor1' });
  assert.deepEqual(validateCheckoutRequest({ kind: 'hours', space: 'floor2', hours: '3' }), { kind: 'hours', space: 'floor2', hours: 3 });
  assert.deepEqual(validateCheckoutRequest({ kind: 'order', order: U, amount: 1 } as any), { kind: 'order', order: U }); // amount dropped
  for (const bad of [null, {}, { kind: 'x' }, { kind: 'session' }, { kind: 'session', session: 'nope' }, { kind: 'hours', space: 'floor1' },
                     { kind: 'hours', space: 'floor1', hours: 0 }, { kind: 'hours', space: 'floor1', hours: 500 },
                     { kind: 'day_pass', space: 'DROP TABLE' }, { kind: 'offer' }])
    assert.throws(() => validateCheckoutRequest(bad as never), /.*/, JSON.stringify(bad));
});

function checkoutDeps(over: Partial<CheckoutDeps> = {}) {
  const log: any = { intentions: [], attached: [] };
  const deps: CheckoutDeps = {
    customer: { id: 'cust-1', name: 'Student Salma', phone: '01012345678', email: 'salma@example.com' },
    async createPaymentIntent() { return { payment_id: 'pay-1', amount: 60 }; },
    async createIntention(b) { log.intentions.push(b); return { client_secret: 'cs_abc', intention_order_id: 4242 }; },
    async attachProviderRef(p, r) { log.attached.push([p, r]); },
    cfg: { integrationIds: [11, 22], publicKey: 'pk_test', notificationUrl: 'https://n', redirectionUrl: 'https://r' },
    ...over,
  };
  return { deps, log };
}

test('checkout: DB-priced amount goes to Paymob in cents, provider ref attached, url built', async () => {
  const { deps, log } = checkoutDeps();
  const out = await createCheckout(deps, { kind: 'day_pass', space: 'floor1' });
  assert.equal(out.payment_id, 'pay-1');
  assert.equal(out.amount, 60);
  assert.equal(log.intentions[0].amount, 6000);
  assert.equal(log.intentions[0].special_reference, 'pay-1');
  assert.deepEqual(log.attached, [['pay-1', '4242']]);
  assert.ok(out.checkout_url.includes('publicKey=pk_test') && out.checkout_url.includes('clientSecret=cs_abc'));
});

test('checkout: zero amount never reaches the gateway; gateway failure is surfaced and nothing is attached', async () => {
  const a = checkoutDeps({ createPaymentIntent: async () => ({ payment_id: 'p', amount: 0 }) });
  await assert.rejects(createCheckout(a.deps, { kind: 'session', session: U }), /nothing_to_pay/);
  assert.equal(a.log.intentions.length, 0);

  const b = checkoutDeps({ createIntention: async () => { throw new Error('paymob_500'); } });
  await assert.rejects(createCheckout(b.deps, { kind: 'session', session: U }), /gateway_error:paymob_500/);
  assert.equal(b.log.attached.length, 0);

  const c = checkoutDeps({ createIntention: async () => ({ client_secret: '', intention_order_id: 1 }) as any });
  await assert.rejects(createCheckout(c.deps, { kind: 'session', session: U }), /gateway_error:bad_response/);
});

// ---------------------------------------------------------------- dispatcher
const alert = (id: number, severity = 'warn') => ({ id, at: '2026-11-20', kind: 'cash_mismatch', severity, detail: { difference: -id } });

test('dispatcher: delivered if ANY channel succeeds; released only if ALL fail; failures logged', async () => {
  const sentTo: string[] = [], released: number[][] = [], logs: string[] = [];
  const ok = (n: string): Channel => ({ name: n, send: async (_t, a) => { sentTo.push(`${n}#${a.id}`); } });
  const bad = (n: string): Channel => ({ name: n, send: async () => { throw new Error(`${n} down`); } });

  let r = await dispatchAlerts({ claim: async () => [alert(1), alert(2)], release: async (ids) => { released.push(ids); }, channels: [ok('tg'), bad('mail')], log: (m) => logs.push(m) });
  assert.deepEqual(r, { claimed: 2, delivered: 2, released: 0 });
  assert.deepEqual(sentTo, ['tg#1', 'tg#2']);
  assert.equal(logs.length, 2);
  assert.equal(released.length, 0);

  r = await dispatchAlerts({ claim: async () => [alert(3), alert(4)], release: async (ids) => { released.push(ids); }, channels: [bad('tg'), bad('mail')] });
  assert.deepEqual(r, { claimed: 2, delivered: 0, released: 2 });
  assert.deepEqual(released, [[3, 4]]);

  r = await dispatchAlerts({ claim: async () => [], release: async () => assert.fail('no release'), channels: [ok('tg')] });
  assert.deepEqual(r, { claimed: 0, delivered: 0, released: 0 });
});

// ---------------------------------------------------------------- SQL: throttle + alert queue
let db: PGlite;
before(async () => { db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`); });

test('SQL throttle_hit: allows N per window, blocks the next, window slides, keys are independent', async () => {
  await setClock(db, '2026-11-20T10:00:00Z');
  const hit = (k: string) => asService(db, async () => (await q<any>(db, `select throttle_hit('${k}', 3, interval '15 minutes') as ok`))[0].ok);
  assert.deepEqual([await hit('phone:a'), await hit('phone:a'), await hit('phone:a'), await hit('phone:a')], [true, true, true, false]);
  assert.equal(await hit('phone:b'), true);
  await setClock(db, '2026-11-20T10:16:00Z');
  assert.equal(await hit('phone:a'), true);               // window slid
  await setClock(db, '2026-11-22T10:00:00Z');
  await hit('phone:z');
  assert.equal((await q<any>(db, `select count(*)::int n from login_throttle where at < '2026-11-21'`))[0].n, 0); // old rows purged
  await asService(db, () => expectFail(db.query(`select throttle_hit('', 3, interval '1 minute')`), 'bad_throttle_args'));
});

test('SQL throttle/queue functions + table are unreachable for anon, customers and staff', async () => {
  for (const uid of [null, IDS.stud, IDS.shift1, IDS.admin]) {
    await as(db, uid, async () => {
      await expectFail(db.query(`select throttle_hit('k', 1, interval '1 minute')`), 'permission denied');
      await expectFail(db.query(`select * from claim_alerts(10)`), 'permission denied');
      await expectFail(db.query(`select release_alerts(array[1]::bigint[])`), 'permission denied');
      await expectFail(db.query(`select * from login_throttle`), 'permission denied');
    });
  }
});

test('SQL claim_alerts/release_alerts: claim is exclusive, honours limit/order, release re-queues', async () => {
  await db.exec(`delete from alerts`);
  for (let i = 1; i <= 5; i++) await db.exec(`insert into alerts (kind, severity, detail) values ('t${i}', 'warn', '{}')`);
  const first = await asService(db, async () => await q<any>(db, `select id, kind from claim_alerts(3)`));
  assert.deepEqual(first.map((r) => r.kind).sort(), ['t1', 't2', 't3']);
  const second = await asService(db, async () => await q<any>(db, `select kind from claim_alerts(10)`));
  assert.deepEqual(second.map((r) => r.kind).sort(), ['t4', 't5']);
  assert.equal((await asService(db, async () => await q<any>(db, `select * from claim_alerts(10)`))).length, 0);

  await asService(db, async () => { await db.query(`select release_alerts($1::bigint[])`, [[first[0].id]]); });
  const again = await asService(db, async () => await q<any>(db, `select id from claim_alerts(10)`));
  assert.deepEqual(again.map((r) => r.id), [first[0].id]);
});

// ---------------------------------------------------------------- email confirmation sync (migration 008)
const AUTH_STUB = `create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`;
const NEW_UID = '00000000-0000-0000-0000-0000000000e1';
const OTHER_UID = '00000000-0000-0000-0000-0000000000e2';

async function registerAs(d: PGlite, uid: string, email: string, phone: string) {
  await as(d, uid, () => q(d, `insert into customers (auth_user_id, name, phone, email, customer_type)
    values ('${uid}', 'New Person', '${phone}', '${email}', 'student')`));
}
const confirmed = async (d: PGlite, uid: string) =>
  (await q<any>(d, `select email_confirmed from customers where auth_user_id = '${uid}'`))[0].email_confirmed;

test('email sync (pull): link clicked BEFORE the customers row existed -> sync_my_email_confirmation confirms it', async () => {
  const d = await freshDb(AUTH_STUB);
  await d.exec(`insert into auth.users values ('${NEW_UID}', 'New@Example.com', now())`);   // already confirmed in Auth
  await registerAs(d, NEW_UID, 'new@example.com', '01055555551');
  assert.equal(await confirmed(d, NEW_UID), false);                                        // guard forces false at insert
  const ok = await as(d, NEW_UID, async () => (await q<any>(d, `select sync_my_email_confirmation() as ok`))[0].ok);
  assert.equal(ok, true);
  assert.equal(await confirmed(d, NEW_UID), true);
});

test('email sync: unconfirmed Auth user stays blocked; anon cannot call; a DIFFERENT profile email is never confirmed', async () => {
  const d = await freshDb(AUTH_STUB);
  await d.exec(`insert into auth.users values ('${NEW_UID}', 'a@example.com', null), ('${OTHER_UID}', 'mine@example.com', now())`);
  await registerAs(d, NEW_UID, 'a@example.com', '01055555552');
  assert.equal(await as(d, NEW_UID, async () => (await q<any>(d, `select sync_my_email_confirmation() as ok`))[0].ok), false);
  await as(d, null, () => expectFail(d.query(`select sync_my_email_confirmation()`), 'permission denied'));

  // attacker confirms THEIR mailbox but typed the victim's address into the customer profile
  await registerAs(d, OTHER_UID, 'victim@example.com', '01055555553');
  assert.equal(await as(d, OTHER_UID, async () => (await q<any>(d, `select sync_my_email_confirmation() as ok`))[0].ok), false);
  assert.equal(await confirmed(d, OTHER_UID), false);
});

test('email sync (push): auth.users trigger confirms the existing customer row when Auth confirms the email', async () => {
  const d = await freshDb(AUTH_STUB);
  await d.exec(`insert into auth.users values ('${NEW_UID}', 'b@example.com', null)`);
  await registerAs(d, NEW_UID, 'b@example.com', '01055555554');
  assert.equal(await confirmed(d, NEW_UID), false);
  await d.exec(`update auth.users set email_confirmed_at = now() where id = '${NEW_UID}'`);
  assert.equal(await confirmed(d, NEW_UID), true);
  // and the confirmed customer can now open a session path (guard in open_session no longer raises email_not_confirmed)
  assert.equal((await q<any>(d, `select app.confirm_customer_email('${NEW_UID}', 'b@example.com') as n`))[0].n, 0); // idempotent
});

test('email sync internals are not callable by API roles', async () => {
  const d = await freshDb(AUTH_STUB);
  for (const uid of [null, IDS.stud]) await as(d, uid, () => expectFail(d.query(`select app.confirm_customer_email(gen_random_uuid(), 'x@y.zz')`), 'permission denied'));
});

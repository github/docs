import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, asService, q, expectFail, IDS } from './harness';
import { handleRadius, normMac, type RadiusDeps } from '../supabase/functions/_shared/radius';

const DAY = '2026-12-05';
const T = (hhmm: string) => `${DAY}T${hhmm}:00+02:00`;
let db: PGlite, stud: string, non: string;
const MAC1 = 'aa:bb:cc:00:00:01', MAC2 = 'aa:bb:cc:00:00:02';

before(async () => {
  db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  stud = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  non = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
});
const svc = <T>(fn: () => Promise<T>) => asService(db, fn);
const auth = (mac: string) => svc(async () => (await q<any>(db, `select radius_authorize($1) as r`, [mac]))[0].r);
const acct = (mac: string, st: string, at?: string) => svc(async () => (await q<any>(db, `select radius_accounting($1,$2,$3) as r`, [mac, st, at ?? null]))[0].r);

test('MAC normalisation (SQL == TS): any separator/case -> aa:bb:cc:dd:ee:ff; garbage -> null', async () => {
  const cases = ['AA:BB:CC:00:00:01', 'aa-bb-cc-00-00-01', 'aabb.cc00.0001', 'AABBCC000001'];
  for (const c of cases) {
    assert.equal((await q<any>(db, `select app.norm_mac($1) as m`, [c]))[0].m, MAC1, c);
    assert.equal(normMac(c), MAC1, c);
  }
  for (const bad of ['', 'zz:zz', 'aa:bb:cc:00:00', 'aa:bb:cc:00:00:01:02', null]) {
    assert.equal((await q<any>(db, `select app.norm_mac($1::text) as m`, [bad]))[0].m, null, String(bad));
    assert.equal(normMac(bad), null);
  }
});

test('register_my_device: normalises, idempotent, never steals another customer\'s device, max 3, anon refused', async () => {
  const reg = (uid: string | null, mac: string, label?: string) => as(db, uid, async () => (await q<any>(db, `select register_my_device($1, $2) as m`, [mac, label ?? null]))[0].m);
  assert.equal(await reg(IDS.stud, 'AA-BB-CC-00-00-01', 'phone'), MAC1);
  assert.equal(await reg(IDS.stud, MAC1), MAC1);                                           // idempotent
  assert.equal((await q<any>(db, `select count(*)::int n from wifi_devices where customer_id = '${stud}'`))[0].n, 1);
  await expectFail(reg(IDS.nonstud, MAC1), 'device_belongs_to_another_customer');
  await expectFail(reg(IDS.stud, 'nonsense'), 'invalid_mac');
  await reg(IDS.stud, MAC2); await reg(IDS.stud, 'aa:bb:cc:00:00:03');
  await expectFail(reg(IDS.stud, 'aa:bb:cc:00:00:04'), 'device_limit_reached');
  await expectFail(reg(null, MAC1), 'permission denied');
  await expectFail(reg(IDS.shift1, 'aa:bb:cc:00:00:09'), 'not_authenticated');             // staff are not customers
  // direct inserts (RLS allows own rows) go through the same guard
  await expectFail(as(db, IDS.stud, () => q(db, `insert into wifi_devices (customer_id, mac) values ('${stud}', 'aa:bb:cc:00:00:05')`)), 'device_limit_reached');
  await as(db, IDS.nonstud, () => q(db, `insert into wifi_devices (customer_id, mac) values ('${non}', 'DD:EE:FF:00:00:01')`));
  assert.equal((await q<any>(db, `select mac from wifi_devices where customer_id = '${non}'`))[0].mac, 'dd:ee:ff:00:00:01');
});

test('radius_authorize: internet only for a registered device with an ACTIVE session; cut as soon as it closes', async () => {
  await setClock(db, T('09:00'));
  assert.deepEqual(await auth('11:22:33:44:55:66'), { accept: false, reason: 'unknown_device' });
  assert.deepEqual(await auth('garbage'), { accept: false, reason: 'invalid_mac' });
  const none = await auth(MAC1);
  assert.equal(none.accept, false); assert.equal(none.reason, 'no_active_session');

  await as(db, IDS.admin, () => q(db, `select open_session($1,'floor1')`, [stud]));
  const ok = await auth('AA-BB-CC-00-00-01');
  assert.equal(ok.accept, true); assert.equal(ok.timeout_seconds, 900); assert.equal(ok.customer_id, stud);
  assert.equal((await auth(MAC2)).accept, true);                                              // every registered device of that customer

  await setClock(db, T('10:00'));
  const sid = (await q<any>(db, `select id from sessions where status='active'`))[0].id;
  await as(db, IDS.admin, () => q(db, `select close_session($1)`, [sid]));
  assert.equal((await auth(MAC1)).reason, 'no_active_session');

  await db.exec(`update customers set email_confirmed = false where id = '${stud}'`);
  assert.equal((await auth(MAC1)).reason, 'customer_inactive');
  await db.exec(`update customers set email_confirmed = true where id = '${stud}'`);
});

test('RADIUS functions are unreachable from browsers (anon / customer / staff / owner)', async () => {
  for (const uid of [null, IDS.stud, IDS.shift1, IDS.admin, IDS.owner]) {
    await as(db, uid, async () => {
      await expectFail(db.query(`select radius_authorize('${MAC1}')`), 'permission denied');
      await expectFail(db.query(`select radius_accounting('${MAC1}','start',null)`), 'permission denied');
      await expectFail(db.query(`select * from radius_stale_online()`), 'permission denied');
      await expectFail(db.query(`select radius_force_stop('${MAC1}')`), 'permission denied');
    });
  }
});

test('accounting: Start/Interim idempotent, Stop closes, stray Stop ignored, unknown devices tracked without a customer', async () => {
  await db.exec(`delete from radius_usage`);
  await setClock(db, T('11:00'));
  assert.equal(await acct(MAC1, 'start'), 'started');
  assert.equal(await acct(MAC1, 'start'), 'already_open');
  assert.equal(await acct(MAC1, 'interim-update'), 'already_open');
  assert.equal(await acct(MAC1, 'stop', T('11:30')), 'stopped');
  assert.equal(await acct(MAC1, 'stop'), 'ignored_no_open_usage');
  const row = (await q<any>(db, `select customer_id, (extract(epoch from stopped_at - started_at) / 60)::float8 as mins from radius_usage where mac = '${MAC1}'`))[0];
  assert.equal(row.customer_id, stud);
  assert.equal(row.mins, 30);
  assert.equal(await acct('99:99:99:99:99:99'.replace(/9/g, 'a'), 'start'), 'started');
  assert.equal((await q<any>(db, `select customer_id from radius_usage where mac = 'aa:aa:aa:aa:aa:aa'`))[0].customer_id, null);
  await svc(() => expectFail(db.query(`select radius_accounting('${MAC1}','explode',null)`), 'invalid_status'));
});

test('stale-online list + force stop + scan_wifi_mismatch raises the owner alert when internet outlives the session', async () => {
  await db.exec(`delete from radius_usage; delete from alerts`);
  await setClock(db, T('12:00'));
  const sid = (await as(db, IDS.admin, () => q<any>(db, `select open_session($1,'floor1') as id`, [non])))[0].id;
  await as(db, IDS.nonstud, () => q(db, `select register_my_device('dd:ee:ff:00:00:01')`));
  await acct('dd:ee:ff:00:00:01', 'start');
  assert.equal((await svc(() => q<any>(db, `select * from radius_stale_online()`))).length, 0);       // session active -> fine
  await setClock(db, T('13:00'));
  await as(db, IDS.admin, () => q(db, `select close_session($1)`, [sid]));
  const stale = await svc(() => q<any>(db, `select * from radius_stale_online()`));
  assert.deepEqual(stale.map((r) => r.mac), ['dd:ee:ff:00:00:01']);

  await setClock(db, T('13:40'));                                                                 // 40 min online after close, tolerance 10
  assert.ok((await svc(async () => (await q<any>(db, `select scan_wifi_mismatch('1 day') as n`))[0].n)) >= 1);
  const a = await as(db, IDS.owner, () => q<any>(db, `select kind, severity, detail from alerts where kind = 'wifi_after_session_closed'`));
  assert.equal(a.length, 1); assert.equal(a[0].severity, 'critical');
  assert.ok(a[0].detail.minutes_online_after_close >= 39);

  assert.equal((await svc(async () => (await q<any>(db, `select radius_force_stop('DD:EE:FF:00:00:01') as n`))[0].n)), 1);
  assert.equal((await svc(() => q<any>(db, `select * from radius_stale_online()`))).length, 0);
});

// ---------------------------------------------------------------- pure bridge
const deps = (over: Partial<RadiusDeps> = {}): RadiusDeps & { calls: string[] } => {
  const calls: string[] = [];
  return { calls,
    async authorize(m) { calls.push('auth:' + m); return m === MAC1 ? { accept: true, timeout_seconds: 600 } : { accept: false, reason: 'no_active_session' }; },
    async accounting(m, s) { calls.push(`acct:${m}:${s}`); return 'started'; }, ...over };
};
const req = (path: string, body: any, secret: string | null = 's3cret') => ({ path, secretHeader: secret, body });

test('radius bridge: secret required (constant time), MAC from any FreeRADIUS spelling, accept/reject mapping, accounting status validation', async () => {
  const d = deps();
  assert.equal((await handleRadius(d, 's3cret', req('/radius/authorize', { mac: MAC1 }, null))).status, 401);
  assert.equal((await handleRadius(d, 's3cret', req('/radius/authorize', { mac: MAC1 }, 'wrong'))).status, 401);
  assert.equal((await handleRadius(d, '', req('/radius/authorize', { mac: MAC1 }, ''))).status, 401);
  assert.equal(d.calls.length, 0);

  const ok = await handleRadius(d, 's3cret', req('/functions/v1/radius/authorize', { 'User-Name': { value: ['AA-BB-CC-00-00-01'] } }));
  assert.equal(ok.status, 200);
  assert.deepEqual((ok.body as any)['reply:Session-Timeout'], { value: [600], op: ':=' });
  assert.deepEqual((ok.body as any)['control:Auth-Type'].value, ['Accept']);
  assert.deepEqual(d.calls, ['auth:' + MAC1]);

  const no = await handleRadius(d, 's3cret', req('/radius/authorize', { 'Calling-Station-Id': { value: ['11-22-33-44-55-66'] } }));
  assert.equal(no.status, 401);
  assert.deepEqual((no.body as any)['reply:Reply-Message'].value, ['no_active_session']);

  assert.equal((await handleRadius(d, 's3cret', req('/radius/authorize', { mac: 'zzz' }))).status, 400);
  assert.equal((await handleRadius(d, 's3cret', req('/radius/accounting', { mac: MAC1, status: 'explode' }))).status, 400);
  assert.deepEqual(await handleRadius(d, 's3cret', req('/radius/accounting', { mac: MAC1, 'Acct-Status-Type': { value: ['Stop'] } })), { status: 200, body: { result: 'started' } });
  assert.equal(d.calls.at(-1), `acct:${MAC1}:stop`);
  assert.equal((await handleRadius(d, 's3cret', req('/radius/other', { mac: MAC1 }))).status, 404);
});

// ---------------------------------------------------------------- sweep + MikroTik REST
import { sweep, mikrotikDisconnector } from '../supabase/functions/_shared/sweep';

test('sweep: kicks every stale device, marks it stopped only when the router confirms, isolates failures', async () => {
  const stopped: string[] = [];
  const out = await sweep({
    stale: async () => [{ mac: 'aa:aa:aa:aa:aa:01', customer_id: 'c' }, { mac: 'aa:aa:aa:aa:aa:02', customer_id: null }, { mac: 'aa:aa:aa:aa:aa:03', customer_id: 'c' }],
    disconnect: async (m) => { if (m.endsWith('02')) throw new Error('router down'); return !m.endsWith('03'); },
    markStopped: async (m) => { stopped.push(m); },
  });
  assert.deepEqual(out, { found: 3, disconnected: 1, failed: 2 });
  assert.deepEqual(stopped, ['aa:aa:aa:aa:aa:01']);
});

test('MikroTik REST disconnector: lists by upper-case MAC with basic auth, deletes each entry, tolerates 404/empty, throws on errors', async () => {
  const calls: { url: string; method: string; auth: string | null }[] = [];
  const fake = (rows: any[], delStatus = 204, listStatus = 200) => (async (url: any, init: any = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', auth: init.headers?.authorization ?? null });
    if ((init.method ?? 'GET') === 'GET') return new Response(JSON.stringify(rows), { status: listStatus });
    return new Response(null, { status: delStatus });
  }) as unknown as typeof fetch;

  assert.equal(await mikrotikDisconnector('https://r.local/', 'sweeper', 'pw', fake([{ '.id': '*1A' }, { '.id': '*1B' }]))('aa:bb:cc:00:00:01'), true);
  assert.equal(calls[0]?.url, 'https://r.local/rest/ip/hotspot/active?mac-address=AA%3ABB%3ACC%3A00%3A00%3A01');
  assert.equal(calls[0]?.auth, 'Basic ' + btoa('sweeper:pw'));
  assert.deepEqual(calls.slice(1).map((c) => [c.method, c.url.split('/').pop()]), [['DELETE', '*1A'], ['DELETE', '*1B']].map(([m, i]) => [m, encodeURIComponent(i ?? '')]));

  calls.length = 0;
  assert.equal(await mikrotikDisconnector('https://r.local', 'u', 'p', fake([]))('aa:bb:cc:00:00:01'), true);        // already gone
  assert.equal(calls.length, 1);
  assert.equal(await mikrotikDisconnector('https://r.local', 'u', 'p', fake([{ '.id': '*9' }], 404))('aa:bb:cc:00:00:01'), true);
  await assert.rejects(mikrotikDisconnector('https://r.local', 'u', 'p', fake([], 204, 500))('aa:bb:cc:00:00:01'), /mikrotik_list_500/);
  await assert.rejects(mikrotikDisconnector('https://r.local', 'u', 'p', fake([{ '.id': '*9' }], 500))('aa:bb:cc:00:00:01'), /mikrotik_delete_500/);
});

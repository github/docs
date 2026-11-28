import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, asService, as, q, expectFail, IDS } from './harness';
import { handleRadius } from '../supabase/functions/_shared/radius';

const DAY = '2026-12-05'; const T = (h: string) => `${DAY}T${h}:00+02:00`;
let db: PGlite, stud: string;
const MAC = 'aa:bb:cc:00:00:01';
before(async () => {
  db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  stud = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  await as(db, IDS.stud, () => q(db, `select register_my_device($1, 'phone')`, [MAC]));
});
const status = () => asService(db, async () => (await q<any>(db, `select captive_status($1) as s`, [MAC]))[0].s);

test('captive_status: captive until a session is open, free after; shows remaining prepaid time; service_role only', async () => {
  await setClock(db, T('10:00'));
  assert.deepEqual(await status(), { captive: true, reason: 'no_active_session' });
  await as(db, IDS.admin, () => q(db, `select open_session($1,'floor1')`, [stud]));
  assert.deepEqual(await status(), { captive: false, seconds_remaining: null });
  await as(db, IDS.admin, () => q(db, `select close_session((select id from sessions where status = 'active' and customer_id = $1))`, [stud]));
  assert.equal((await status()).captive, true);
  await db.exec(`insert into hour_packs (customer_id, space_code, minutes_total, minutes_left) values ('${stud}', 'floor1', 120, 90)`);
  await as(db, IDS.admin, () => q(db, `select open_session($1,'floor1')`, [stud]));
  assert.deepEqual(await status(), { captive: false, seconds_remaining: 5400 });
  assert.deepEqual(await asService(db, async () => (await q<any>(db, `select captive_status('11:22:33:44:55:66') as s`))[0].s), { captive: true, reason: 'unknown_device' });
  for (const uid of [IDS.stud, IDS.admin, null]) await expectFail(as(db, uid, () => q(db, `select captive_status($1)`, [MAC])), 'permission denied');
});

test('radius /captive route: needs the shared secret and a valid MAC, 404 when not wired', async () => {
  const deps = { authorize: async () => ({ accept: true }), accounting: async () => 'ok', captive: async () => ({ captive: false, seconds_remaining: 60 }) };
  const call = (secret: string | null, body: any, d: any = deps) => handleRadius(d, 's3cret', { path: '/functions/v1/radius/captive', secretHeader: secret, body });
  assert.equal((await call(null, { mac: MAC })).status, 401); assert.equal((await call('wrong', { mac: MAC })).status, 401);
  assert.equal((await call('s3cret', { mac: 'zz' })).status, 400);
  assert.deepEqual((await call('s3cret', { mac: 'AA-BB-CC-00-00-01' })).body, { captive: false, seconds_remaining: 60 });
  assert.equal((await call('s3cret', { mac: MAC }, { ...deps, captive: undefined })).status, 404);
});

test('gateway core: LAN-only, RFC 8908 JSON, fails closed, portal link carries the MAC, remaining time only when known', async () => {
  const { captiveResponse, isLanAddress, macFromMikrotik, statusFromCloud, HEADERS } = await import('../infra/gateway/core.mjs' as string);
  for (const ip of ['192.168.88.10', '10.0.0.5', '172.16.4.4', '::ffff:192.168.1.2']) assert.ok(isLanAddress(ip), ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '192.169.0.1', '300.1.1.1', '', null, 'abc']) assert.ok(!isLanAddress(ip as any), String(ip));
  const cfg = { portalUrl: 'https://app.example.com/', venueUrl: 'https://example.com/info' };
  const mk = (st: any, mac: string | null = MAC) => ({ macForIp: async () => mac, status: async () => { if (st instanceof Error) throw st; return st; } });
  assert.equal((await captiveResponse(mk({ captive: true }), cfg, '8.8.8.8')).status, 403);
  let r = await captiveResponse(mk({ captive: true, reason: 'no_active_session' }), cfg, '192.168.88.20');
  assert.deepEqual(r.body, { captive: true, 'user-portal-url': 'https://app.example.com/?mac=aa%3Abb%3Acc%3A00%3A00%3A01', 'can-extend-session': true, 'venue-info-url': 'https://example.com/info' });
  r = await captiveResponse(mk({ captive: false, seconds_remaining: 5400.7 }), cfg, '192.168.88.20');
  assert.equal(r.body.captive, false); assert.equal(r.body['seconds-remaining'], 5400);
  r = await captiveResponse(mk({ captive: false, seconds_remaining: null }), cfg, '192.168.88.20'); assert.ok(!('seconds-remaining' in r.body));
  r = await captiveResponse(mk(new Error('cloud down')), cfg, '192.168.88.20'); assert.equal(r.body.captive, true);          // cloud failure -> still tell the phone to open the portal
  r = await captiveResponse(mk(null, null), cfg, '192.168.88.20'); assert.equal(r.body.captive, true); assert.ok(!r.body['user-portal-url'].includes('mac='));
  assert.equal(HEADERS['content-type'], 'application/captive+json');

  const calls: any[] = [];
  const fetchMk: any = async (u: string, o: any) => { calls.push([u, o]); return { ok: true, json: async () => [{ address: '192.168.88.20', 'mac-address': 'AA:BB:CC:00:00:01' }, { address: '192.168.88.21', 'mac-address': 'DD:DD:DD:00:00:01' }] }; };
  assert.equal(await macFromMikrotik(fetchMk, { url: 'https://r', user: 'u', pass: 'p' }, '192.168.88.20'), MAC);
  assert.equal(await macFromMikrotik(fetchMk, { url: 'https://r', user: 'u', pass: 'p' }, '192.168.88.99'), null);
  assert.match(calls[0][0], /address=192\.168\.88\.20$/); assert.match(calls[0][1].headers.authorization, /^Basic /);
  await assert.rejects(macFromMikrotik((async () => ({ ok: false, status: 401 })) as any, { url: 'x', user: 'u', pass: 'p' }, '10.0.0.1'), /mikrotik_401/);
  const cloud: any = async (u: string, o: any) => { calls.push([u, o]); return { ok: true, json: async () => ({ captive: true }) }; };
  await statusFromCloud(cloud, { functionUrl: 'https://p.supabase.co/functions/v1', secret: 'S' }, MAC);
  const last = calls.at(-1); assert.equal(last[0], 'https://p.supabase.co/functions/v1/radius/captive'); assert.equal(last[1].headers['x-radius-secret'], 'S');
});

test('gateway server over real HTTP: serves only GET /captive-api, correct media type, refuses non-LAN callers (loopback is not LAN)', async () => {
  const { makeServer } = await import('../infra/gateway/server.mjs' as string);
  const server = makeServer({ macForIp: async () => MAC, status: async () => ({ captive: true }) }, { portalUrl: 'https://app.example.com/' });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(base + '/captive-api'); assert.equal(res.status, 403); assert.equal(res.headers.get('content-type'), 'application/captive+json');
    assert.equal((await fetch(base + '/other')).status, 404);
    assert.equal((await fetch(base + '/captive-api', { method: 'POST' })).status, 404);
  } finally { server.close(); }
});

test('on-site sweep: the gateway (not the cloud) kicks stale devices through the router and confirms to the cloud; router failure leaves the device marked online', async () => {
  const { sweepOnce, mikrotikKick, cloudSweepDeps } = await import('../infra/gateway/sweep.mjs' as string);
  const calls: any[] = [];
  const cloud: any = async (u: string, o: any) => { calls.push([u, o.headers['x-radius-secret'], JSON.parse(o.body)]); return { ok: true, json: async () => (u.endsWith('/stale') ? { rows: [{ mac: MAC }, { mac: 'aa:bb:cc:00:00:02' }] } : { closed: 1 }) }; };
  const dels: string[] = [];
  const router: any = async (u: string, o: any = {}) => {
    if (o.method === 'DELETE') { dels.push(u); return { ok: true, status: 200 }; }
    return { ok: true, json: async () => (u.includes('00%3A00%3A02') || u.toLowerCase().includes('00:00:02') ? [] : [{ '.id': '*7' }]) };
  };
  const deps = { ...cloudSweepDeps(cloud, { functionUrl: 'https://p.supabase.co/functions/v1', secret: 'S' }), disconnect: mikrotikKick(router, { url: 'https://192.168.88.1/', user: 'sweeper', pass: 'pw' }) };
  assert.deepEqual(await sweepOnce(deps), { found: 2, disconnected: 2, failed: 0 });
  assert.equal(dels.length, 1); assert.match(dels[0] ?? '', /hotspot\/active\/\*7$/);
  assert.deepEqual(calls.filter((c) => c[0].endsWith('/stopped')).map((c) => c[2].mac), [MAC, 'aa:bb:cc:00:00:02']);
  assert.ok(calls.every((c) => c[1] === 'S'));
  const bad: any = async () => ({ ok: false, status: 500 });
  const stopped: string[] = [];
  const out = await sweepOnce({ stale: async () => [{ mac: MAC }], disconnect: mikrotikKick(bad, { url: 'https://r', user: 'u', pass: 'p' }), markStopped: async (m: string) => { stopped.push(m); }, log: () => {} });
  assert.deepEqual(out, { found: 1, disconnected: 0, failed: 1 }); assert.deepEqual(stopped, []);
});

test('radius /stale and /stopped routes: secret required, 404 when not wired, results passed through', async () => {
  const deps: any = { authorize: async () => ({ accept: true }), accounting: async () => 'ok', stale: async () => [{ mac: MAC, customer_id: null }], forceStop: async () => 1 };
  const call = (path: string, secret: string | null, body: any = {}, d = deps) => handleRadius(d, 's3cret', { path: `/functions/v1/radius/${path}`, secretHeader: secret, body });
  assert.equal((await call('stale', null)).status, 401);
  assert.deepEqual((await call('stale', 's3cret')).body, { rows: [{ mac: MAC, customer_id: null }] });
  assert.equal((await call('stopped', 's3cret', { mac: 'zz' })).status, 400);
  assert.deepEqual((await call('stopped', 's3cret', { mac: MAC })).body, { closed: 1 });
  assert.equal((await call('stale', 's3cret', {}, { ...deps, stale: undefined })).status, 404);
});

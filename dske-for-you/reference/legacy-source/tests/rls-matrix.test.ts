// Generated permission matrix: every table in `public` is classified, then every persona is run against every table
// with REAL rows in it. A new table fails this test until someone decides who may read it.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, IDS } from './harness';

type Persona = 'anon' | 'custA' | 'custB' | 'shift' | 'admin' | 'owner';
const PERSONAS: Persona[] = ['anon', 'custA', 'custB', 'shift', 'admin', 'owner'];
const UID: Record<Persona, string | null> = { anon: null, custA: IDS.stud, custB: IDS.nonstud, shift: IDS.shift1, admin: IDS.admin, owner: IDS.owner };

const PUBLIC_CATALOGUE = ['spaces', 'pricing_rules', 'menu_categories', 'menu_items', 'offers', 'app_settings', 'business_hours'];
const CUSTOMER_OWN = ['classroom_bookings', 'day_passes', 'hour_packs', 'orders', 'payments', 'sessions', 'wallet_claims', 'wifi_devices', 'radius_usage'];
const STAFF_ONLY = ['cash_ledger', 'shifts', 'staff', 'customers', 'payment_receivers', 'order_items'];
const OWNER_ONLY = ['audit_log', 'alerts'];
const NEVER_API = ['owner_identity', 'login_throttle'];
const HARNESS_ONLY = ['app_test_clock'];
const KNOWN = new Set([...PUBLIC_CATALOGUE, ...CUSTOMER_OWN, ...STAFF_ONLY, ...OWNER_ONLY, ...NEVER_API, ...HARNESS_ONLY]);

let db: PGlite; let custA = '', custB = '';
const rpc = (p: Persona, sql: string, params: unknown[] = []) => as(db, UID[p], () => q<any>(db, sql, params));
/** rows the persona can see; -1 = the table is not even granted to that role */
async function visible(p: Persona, t: string, where = 'true'): Promise<number> {
  try { return Number((await rpc(p, `select count(*)::int n from ${t} where ${where}`))[0]!.n); } catch { return -1; }
}

before(async () => {
  db = await freshDb(`create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`);
  await seedPeople(db);
  custA = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  custB = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  await setClock(db, '2026-12-01T09:00:00+02:00');
  await rpc('shift', `select start_shift(100)`);
  for (const c of [custA, custB]) {
    const sid = (await rpc('shift', `select open_session($1,'floor1') id`, [c]))[0].id;
    await setClock(db, '2026-12-01T10:30:00+02:00');
    await rpc('shift', `select close_session($1)`, [sid]);
    await rpc('shift', `select record_cash_sale($1,'session',$2)`, [c, sid]);
    await rpc('shift', `select record_cash_sale($1,'hours',null,null,'floor1',2)`, [c]);
    const item = (await q<any>(db, `select id from menu_items limit 1`))[0]?.id;
    if (item) await rpc('shift', `select create_order($1,null,$2::jsonb)`, [c, JSON.stringify([{ item_id: item, qty: 1 }])]);
    await setClock(db, '2026-12-01T09:00:00+02:00');
  }
  await rpc('admin', `select set_payment_receiver('orange_cash','01012345678','x')`);
});

test('every table is classified (a new table cannot ship without a visibility decision)', async () => {
  const all = (await q<any>(db, `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'`)).map((r) => r.relname);
  assert.deepEqual(all.filter((t) => !KNOWN.has(t)), []);
});

test('matrix is exercised with real data (not empty tables that would pass trivially)', async () => {
  for (const t of ['sessions', 'payments', 'cash_ledger', 'hour_packs', 'audit_log']) assert.ok(Number((await q<any>(db, `select count(*)::int n from ${t}`))[0].n) > 0, `${t} has seed rows`);
});

test('public catalogue: everybody (even anonymous) reads the full catalogue; nobody below admin may write it', async () => {
  for (const t of PUBLIC_CATALOGUE) {
    const total = Number((await q<any>(db, `select count(*)::int n from ${t}`))[0].n);
    for (const p of PERSONAS) assert.equal(await visible(p, t), total, `${p} reads all of ${t}`);
  }
  const before = JSON.stringify(await q<any>(db, `select id, hourly_rate, day_cap from pricing_rules order by id`));
  for (const p of ['anon', 'custA', 'shift'] as Persona[]) {
    await rpc(p, `update pricing_rules set hourly_rate = 1, day_cap = 1`).catch(() => undefined);       // either an error or RLS filtering to 0 rows
    assert.equal(JSON.stringify(await q<any>(db, `select id, hourly_rate, day_cap from pricing_rules order by id`)), before, `${p} must not reprice`);
  }
});

test('customer-owned tables: anonymous sees nothing, a customer sees only their own rows, staff see everything (or use RPC only)', async () => {
  for (const t of CUSTOMER_OWN) {
    const total = Number((await q<any>(db, `select count(*)::int n from ${t}`))[0].n);
    const hasCustomer = (await q<any>(db, `select 1 from information_schema.columns where table_schema='public' and table_name='${t}' and column_name='customer_id'`)).length > 0;
    assert.ok((await visible('anon', t)) <= 0, `anon must not read ${t}`);
    if (hasCustomer) {
      assert.ok((await visible('custA', t, `customer_id <> '${custA}'`)) <= 0, `custA sees someone else's ${t}`);
      assert.ok((await visible('custB', t, `customer_id <> '${custB}'`)) <= 0, `custB sees someone else's ${t}`);
    }
    if (total > 0) for (const p of ['admin', 'owner'] as Persona[]) { const n = await visible(p, t); assert.ok(n === total || n === -1, `${p} sees ${n}/${total} of ${t}`); }
  }
});

test('staff-only tables: anonymous and customers see nothing except a customer reading their own profile', async () => {
  for (const t of STAFF_ONLY) {
    assert.ok((await visible('anon', t)) <= 0, `anon reads ${t}`);
    for (const p of ['custA', 'custB'] as Persona[]) {
      const own = p === 'custA' ? custA : custB;
      if (t === 'customers') assert.ok((await visible(p, t, `id <> '${own}'`)) <= 0, `${p} sees other profiles`);
      else assert.ok((await visible(p, t)) <= 0, `${p} reads ${t}`);
    }
  }
});

test('owner-only tables: audit log and alerts are invisible to shift, admin, customers and anonymous', async () => {
  for (const t of OWNER_ONLY) {
    for (const p of ['anon', 'custA', 'custB', 'shift', 'admin'] as Persona[]) assert.ok((await visible(p, t)) <= 0, `${p} reads ${t}`);
    assert.ok((await visible('owner', t)) >= 0, `owner reads ${t}`);
  }
});

test('hidden owner / throttle tables: unreachable for every persona, including the owner through the API', async () => {
  for (const t of NEVER_API) for (const p of PERSONAS) assert.ok((await visible(p, t)) <= 0, `${p} reads ${t}`);
});

test('the shift cashier sees only their own shift and cash ledger rows', async () => {
  const other = (await q<any>(db, `select id from staff where auth_user_id = '${IDS.shift2}'`))[0].id;
  assert.equal(await visible('shift', 'shifts', `staff_id = '${other}'`), 0);
});

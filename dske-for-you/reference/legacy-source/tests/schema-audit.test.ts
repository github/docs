// Pre-launch audit of the REAL schema (all migrations applied): the checks a security reviewer would run first.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshDb, q } from './harness';

const HARNESS_ONLY = new Set(['app_test_clock']);        // created by tests/harness.ts to control time; never by a migration

let db: PGlite;
before(async () => { db = await freshDb(`create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`); });

const PUBLIC_READ = new Set(['spaces', 'pricing_rules', 'menu_categories', 'menu_items', 'offers', 'app_settings', 'business_hours']);
const NEVER_API = ['owner_identity', 'login_throttle'];

test('every table in public has row level security ON', async () => {
  const rows = await q<any>(db, `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  assert.deepEqual(rows.map((r) => r.relname).filter((n) => !HARNESS_ONLY.has(n)), []);
  const sql = readdirSync(join(__dirname, '..', 'supabase', 'migrations')).map((f) => readFileSync(join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')).join('\n');
  assert.ok(!/app_test_clock/.test(sql), 'a migration must never create the test clock');
});

test('anonymous visitors can read ONLY the public catalogue tables and write nothing', async () => {
  const tables = (await q<any>(db, `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'`)).map((r) => r.relname).filter((n) => !HARNESS_ONLY.has(n));
  assert.ok(tables.length >= 20);
  for (const t of tables) {
    const sel = (await q<any>(db, `select has_table_privilege('anon', 'public.${t}', 'select') as s`))[0].s;
    assert.equal(sel, PUBLIC_READ.has(t), `anon select on ${t}: expected ${PUBLIC_READ.has(t)}`);
    for (const p of ['insert', 'update', 'delete']) assert.equal((await q<any>(db, `select has_table_privilege('anon', 'public.${t}', '${p}') as s`))[0].s, false, `anon ${p} on ${t}`);
  }
});

test('the hidden owner table and internal tables are unreachable from the API roles', async () => {
  for (const t of NEVER_API) for (const role of ['anon', 'authenticated'])
    for (const p of ['select', 'insert', 'update', 'delete']) assert.equal((await q<any>(db, `select has_table_privilege('${role}', 'public.${t}', '${p}') as s`))[0].s, false, `${role} ${p} ${t}`);
});

test('customers cannot write money or accounting tables directly (only through the checked functions)', async () => {
  for (const t of ['payments', 'sessions', 'orders', 'order_items', 'hour_packs', 'day_passes', 'shifts', 'cash_ledger', 'audit_log', 'alerts', 'radius_usage', 'classroom_bookings'])
    for (const p of ['insert', 'update', 'delete']) assert.equal((await q<any>(db, `select has_table_privilege('authenticated', 'public.${t}', '${p}') as s`))[0].s, false, `authenticated ${p} on ${t}`);
});

test('no function in public is callable by anonymous visitors (service/RPC functions need a signed-in user or the service key)', async () => {
  const rows = await q<any>(db, `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute')`);
  assert.deepEqual(rows.map((r) => r.proname), []);
});

test('service-only functions (RADIUS, throttle, alert queue, captive) are NOT callable by signed-in users', async () => {
  const names = ['radius_authorize', 'radius_accounting', 'radius_stale_online', 'radius_force_stop', 'captive_status', 'throttle_hit', 'claim_alerts', 'release_alerts', 'is_owner_email_public', 'attach_provider_ref', 'confirm_online_payment'];
  for (const n of names) {
    const rows = await q<any>(db, `select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = '${n}'`);
    assert.ok(rows.length >= 1, `${n} exists`);
    for (const r of rows) assert.equal((await q<any>(db, `select has_function_privilege('authenticated', ${r.oid}, 'execute') as s`))[0].s, false, `${n} callable by authenticated`);
  }
});

test('every SECURITY DEFINER function pins its search_path (no schema hijacking)', async () => {
  const rows = await q<any>(db, `select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app') and p.prosecdef and not coalesce(p.proconfig::text, '') like '%search_path%'`);
  assert.deepEqual(rows.map((r) => `${r.nspname}.${r.proname}`), []);
});

test('audit log is append-only and money tables are audited', async () => {
  const trg = (await q<any>(db, `select tgname from pg_trigger where tgrelid = 'public.audit_log'::regclass and not tgisinternal`)).map((r) => r.tgname);
  assert.ok(trg.includes('audit_log_no_update') && trg.includes('audit_log_no_truncate'));
  for (const t of ['payments', 'sessions', 'orders', 'shifts', 'cash_ledger', 'offers', 'pricing_rules', 'customers', 'staff', 'classroom_bookings']) {
    const n = (await q<any>(db, `select count(*)::int n from pg_trigger where tgrelid = 'public.${t}'::regclass and tgname like 'audit_%' and not tgisinternal`))[0].n;
    assert.ok(n >= 1, `${t} is not audited`);
  }
});

test('there is exactly one way to become owner: a single owner_identity row, enforced by a unique index', async () => {
  const idx = await q<any>(db, `select indexname from pg_indexes where tablename = 'owner_identity' and indexname = 'owner_identity_single'`);
  assert.equal(idx.length, 1);
});

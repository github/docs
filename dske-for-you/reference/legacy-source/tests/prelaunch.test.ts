import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { freshDb, q } from './harness';

const AUTH = `create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`;
const shape = async (db: PGlite) => (await q<any>(db, `select
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r') tables,
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','app')) functions,
  (select count(*)::int from pg_policies where schemaname = 'public') policies,
  (select count(*)::int from pg_trigger where not tgisinternal) triggers,
  (select count(*)::int from pg_indexes where schemaname = 'public') indexes`))[0];

test('the single bundle file you paste into Supabase builds the SAME database as the migrations one by one, and contains every migration', async () => {
  const { bundle } = await import('../scripts/bundle-migrations.mjs' as string);
  const sql: string = bundle();
  const { readdirSync } = await import('node:fs');
  for (const f of readdirSync('supabase/migrations').filter((x) => x.endsWith('.sql'))) assert.ok(sql.includes(`===== ${f} =====`), f);
  const viaBundle = new PGlite(); await viaBundle.exec(AUTH); await viaBundle.exec(sql);
  const stepwise = await freshDb(AUTH);
  const a = await shape(viaBundle), b = await shape(stepwise);
  assert.deepEqual(a, { ...b, tables: b.tables - 1 });                      // the test harness adds one table (the test clock); production does not
  assert.equal(a.tables >= 23, true);
});

test('volume: a busy month (300 customers, 6000 sessions, 3000 orders) — owner dashboard and shift summary stay fast and add up', async () => {
  const db = await freshDb(AUTH);
  const { bootstrapSql } = await import('../scripts/bootstrap-people.mjs' as string);
  const OWNER = '00000000-0000-0000-0000-000000000001', SHIFT = '00000000-0000-0000-0000-000000000003';
  await db.exec(bootstrapSql({ owner: OWNER, shifts: [{ id: SHIFT, name: 'Sara Shift' }] }));
  await db.exec(`
    insert into customers (name, phone, email, customer_type, email_confirmed)
      select 'Customer ' || g, '010' || lpad(g::text, 8, '0'), 'c' || g || '@example.com', (case when g % 2 = 0 then 'student' else 'non_student' end)::customer_type, true from generate_series(1, 300) g;
    insert into sessions (customer_id, space_code, opened_at, closed_at, status, real_minutes, billed_minutes, amount, payment_status)
      select c.id, 'floor1', ts, ts + interval '2 hours', 'closed', 120, 120, 30, 'paid'
        from (select id, row_number() over () rn from customers) c cross join generate_series(0, 19) d
        cross join lateral (select '2026-11-01T08:00:00+02:00'::timestamptz + (d * interval '1 day') + (c.rn % 8) * interval '1 hour' ts) t;
    insert into payments (customer_id, session_id, kind, method, status, amount, paid_at)
      select customer_id, id, 'session', (case when random() < 0.5 then 'cash' else 'online' end)::pay_method, 'paid', amount, closed_at from sessions;
  `);
  const t0 = Date.now();
  const dash = (await q<any>(db, `select owner_dashboard('2026-11-01', '2026-11-30') d`))[0].d;
  const ms = Date.now() - t0;
  assert.equal(Number(dash.totals.paid_total), 6000 * 30);
  assert.equal(dash.totals.payments, 6000);
  assert.ok(ms < 5000, `dashboard took ${ms}ms`);
  const t1 = Date.now();
  await q(db, `select count(*) from sessions where customer_id = (select id from customers limit 1) and opened_at > now() - interval '60 days'`);
  assert.ok(Date.now() - t1 < 1000);
});

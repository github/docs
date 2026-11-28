import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { freshDb, q } from './harness';
import { demoCustomers } from '../apps/shared/demo-data';
import { normalizeEgPhone } from '../supabase/functions/_shared/phone';

test('demo data: 100 deterministic unique customers with valid Egyptian mobiles and non-deliverable e-mails', () => {
  const a = demoCustomers(), b = demoCustomers();
  assert.deepEqual(a, b); assert.equal(a.length, 100);
  assert.equal(new Set(a.map((c) => c.phone)).size, 100); assert.equal(new Set(a.map((c) => c.name)).size, 100);
  for (const c of a) { assert.equal(normalizeEgPhone(c.phone), c.phone); assert.match(c.email, /@demo\.invalid$/); assert.ok(!/(12345678|99999999)$/.test(c.phone)); }
  const students = a.filter((c) => c.type === 'student').length; assert.ok(students > 40 && students < 80);
});

test('demo SQL seed loads into the real schema, is idempotent, and its remove script deletes only demo rows', async () => {
  execFileSync('npx', ['tsx', 'scripts/demo-customers.ts'], { cwd: __dirname + '/..', stdio: 'pipe' });
  const db = await freshDb(`create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, aud text, role text, created_at timestamptz, updated_at timestamptz);`);
  await db.exec(`insert into customers (name, phone, email, customer_type) values ('Real Person', '01055555555', 'real@example.com', 'student')`);
  const add = readFileSync(__dirname + '/../out/demo-customers.sql', 'utf8'), rm = readFileSync(__dirname + '/../out/demo-customers-remove.sql', 'utf8');
  await db.exec(add); await db.exec(add);
  assert.equal(Number((await q<any>(db, `select count(*)::int n from customers where email like '%@demo.invalid' and email_confirmed`))[0].n), 100);
  assert.equal(Number((await q<any>(db, `select count(*)::int n from customers`))[0].n), 101);
  await db.exec(rm);
  assert.deepEqual((await q<any>(db, `select name from customers`)).map((r) => r.name), ['Real Person']);
  assert.equal(Number((await q<any>(db, `select count(*)::int n from auth.users`))[0].n), 0);
});

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';

let db: PGlite; let a = '', b = '';
const rpc = (uid: string, sql: string, p: unknown[] = []) => as(db, uid, () => q<any>(db, sql, p));
const at = (hhmm: string) => `2026-12-02T${hhmm}:00+02:00`;
const sessionFor = async (cust: string, from: string, to: string, space = 'floor1') => {
  await setClock(db, at(from)); const id = (await rpc(IDS.shift1, `select open_session($1,$2) id`, [cust, space]))[0].id;
  await setClock(db, at(to)); await rpc(IDS.shift1, `select close_session($1)`, [id]); return id;
};
before(async () => {
  db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  a = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id; b = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  await setClock(db, at('09:00')); await rpc(IDS.shift1, `select start_shift(100)`);
});

test('group checkout: several customers, one step, exact total, one payment + one cash line each, all-or-nothing', async () => {
  const s1 = await sessionFor(a, '09:00', '11:00'), s2 = await sessionFor(b, '11:00', '12:30');       // 30 EGP (student) + 30 EGP (non-student 1.5h x 20)
  await expectFail(rpc(IDS.shift1, `select record_cash_sales(array[]::uuid[])`), 'nothing_selected');
  await expectFail(rpc(IDS.shift1, `select record_cash_sales(array[$1::uuid,$1::uuid])`, [s1]), 'duplicate_item');
  await expectFail(rpc(IDS.shift1, `select record_cash_sales(array[$1::uuid, gen_random_uuid()])`, [s1]), 'session_not_found');
  assert.equal((await q<any>(db, `select count(*)::int n from payments where status = 'paid'`))[0].n, 0, 'a failed batch pays nothing');
  await expectFail(rpc(IDS.stud, `select record_cash_sales(array[$1::uuid])`, [s1]), 'forbidden');
  const r = (await rpc(IDS.shift1, `select record_cash_sales(array[$1::uuid,$2::uuid]) r`, [s1, s2]))[0].r;
  assert.deepEqual([r.count, Number(r.total)], [2, 60]);
  assert.equal((await q<any>(db, `select count(*)::int n from cash_ledger`))[0].n, 2);
  assert.equal((await q<any>(db, `select count(*)::int n from sessions where payment_status = 'paid'`))[0].n, 2);
  await expectFail(rpc(IDS.shift1, `select record_cash_sales(array[$1::uuid])`, [s1]), 'session_not_payable');       // cannot be paid twice
});

test('group checkout needs an open shift and refuses sessions that are still running', async () => {
  const live = (await rpc(IDS.shift1, `select open_session($1,'floor2') id`, [a]))[0].id;
  await expectFail(rpc(IDS.shift1, `select record_cash_sales(array[$1::uuid])`, [live]), 'session_not_closed');
  await expectFail(rpc(IDS.shift2, `select record_cash_sales(array[$1::uuid])`, [live]), 'no_open_shift');
  await setClock(db, at('13:00')); await rpc(IDS.shift1, `select close_session($1)`, [live]);
});

test('customer profile: visits, spend, average stay, favourite space, unpaid balance; staff only; unknown customer refused', async () => {
  await sessionFor(a, '14:00', '15:00', 'floor2');
  const p = (await rpc(IDS.shift1, `select customer_profile($1) p`, [a]))[0].p;
  assert.equal(p.name, 'Student Salma'); assert.equal(p.customer_type, 'student');
  assert.equal(p.visits, 3); assert.equal(Number(p.total_spent), 30); assert.equal(p.favorite_space, 'floor2');   // two of her three visits were on floor 2
  assert.ok(Number(p.unpaid_amount) >= 0); assert.equal(p.active_session, false); assert.ok(p.avg_minutes > 0);
  await expectFail(rpc(IDS.stud, `select customer_profile($1)`, [a]), 'forbidden');
  await expectFail(rpc(IDS.admin, `select customer_profile(gen_random_uuid())`), 'customer_not_found');
});

test('close_day shows revenue by space and it adds up to the total', async () => {
  const r = (await rpc(IDS.admin, `select close_day('2026-12-02') r`))[0].r;
  const sum = Object.values<number>(r.by_space).reduce((x, y) => x + Number(y), 0);
  assert.equal(sum, Number(r.revenue)); assert.ok(r.by_space.floor1 > 0);
});

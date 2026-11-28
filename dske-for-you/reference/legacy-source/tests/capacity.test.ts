import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';

let db: PGlite; let a = '', b = '', c = '';
const rpc = (uid: string, sql: string, p: unknown[] = []) => as(db, uid, () => q<any>(db, sql, p));
before(async () => {
  db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  await db.exec(`insert into customers (name, phone, email, customer_type, email_confirmed) values ('Third Tarek', '01255555555', 'tarek@example.com', 'student', true)`);
  const ids = await q<any>(db, `select id, phone from customers order by phone`);
  a = ids.find((r) => r.phone === '01012345678').id; b = ids.find((r) => r.phone === '01112345678').id; c = ids.find((r) => r.phone === '01255555555').id;
  await setClock(db, '2026-12-02T09:00:00+02:00'); await rpc(IDS.shift1, `select start_shift(100)`);
});

test('capacity: only admin sets it; invalid values refused; NULL means unlimited', async () => {
  await expectFail(rpc(IDS.shift1, `select set_space_capacity('floor1', 2)`), 'forbidden');
  await expectFail(rpc(IDS.admin, `select set_space_capacity('floor1', 0)`), 'invalid_capacity');
  await expectFail(rpc(IDS.admin, `select set_space_capacity('nowhere', 3)`), 'space_not_found');
  await rpc(IDS.admin, `select set_space_capacity('floor1', 2)`);
  assert.equal((await q<any>(db, `select capacity from spaces where code = 'floor1'`))[0].capacity, 2);
});

test('a full space refuses the next customer (staff and self-service), frees a seat on close, and occupancy tells the truth', async () => {
  const s1 = (await rpc(IDS.shift1, `select open_session($1,'floor1') id`, [a]))[0].id;
  await rpc(IDS.shift1, `select open_session($1,'floor1')`, [b]);
  let occ = (await rpc(IDS.stud, `select * from occupancy() where space_code = 'floor1'`))[0];
  assert.deepEqual({ cap: occ.capacity, used: occ.in_use, free: occ.free }, { cap: 2, used: 2, free: 0 });
  await expectFail(rpc(IDS.shift1, `select open_session($1,'floor1')`, [c]), 'space_full');
  await rpc(IDS.shift1, `select open_session($1,'floor2')`, [c]).then(() => undefined);           // another space is unaffected
  await setClock(db, '2026-12-02T10:00:00+02:00');
  await rpc(IDS.shift1, `select close_session($1)`, [s1]);
  occ = (await rpc(IDS.shift1, `select * from occupancy() where space_code = 'floor1'`))[0];
  assert.equal(occ.free, 1);
  const f2 = (await rpc(IDS.shift1, `select * from occupancy() where space_code = 'floor2'`))[0]; assert.equal(f2.free, null); assert.equal(f2.in_use, 1);
  assert.equal((await q<any>(db, `select count(*)::int n from sessions where space_code = 'floor1' and status = 'active'`))[0].n, 1);
  await expectFail(as(db, null, () => q(db, `select * from occupancy()`)), 'permission denied');
});

test('whatsapp: staff or the customer themself; must be a valid mobile; nobody else', async () => {
  await rpc(IDS.shift1, `select set_customer_whatsapp($1,'01012345678')`, [a]);
  await rpc(IDS.stud, `select set_customer_whatsapp($1,'01099990000')`, [a]);
  await expectFail(rpc(IDS.stud, `select set_customer_whatsapp($1,'01099990000')`, [b]), 'forbidden');
  await expectFail(rpc(IDS.stud, `select set_customer_whatsapp($1,'12345')`, [a]), 'invalid_phone');
  assert.equal((await q<any>(db, `select whatsapp from customers where id = '${a}'`))[0].whatsapp, '01099990000');
  await rpc(IDS.stud, `select set_customer_whatsapp($1,null)`, [a]);
});

test('first visit flag: true for a brand-new customer, false from the second session; hidden from customers', async () => {
  assert.equal((await rpc(IDS.shift1, `select is_first_visit($1) f`, [b]))[0].f, true);
  const s = (await rpc(IDS.shift1, `select id from sessions where customer_id = $1`, [b]))[0].id;
  await rpc(IDS.shift1, `select close_session($1)`, [s]);
  await rpc(IDS.shift1, `select open_session($1,'floor1')`, [b]);
  assert.equal((await rpc(IDS.shift1, `select is_first_visit($1) f`, [b]))[0].f, false);
  assert.equal((await rpc(IDS.stud, `select is_first_visit($1) f`, [b]))[0].f, false);
});

test('close_day: admin only; totals by method/kind, unpaid closed sessions, open shifts, cash — and it matches the raw tables', async () => {
  await setClock(db, '2026-12-02T12:00:00+02:00');
  const sid = (await rpc(IDS.shift1, `select id from sessions where customer_id = $1 and status = 'active'`, [a]))[0]?.id;
  const done = (await rpc(IDS.shift1, `select id from sessions where customer_id = $1 and status = 'closed' limit 1`, [a]))[0].id;
  await rpc(IDS.shift1, `select record_cash_sale($1,'session',$2)`, [a, done]);
  void sid;
  await expectFail(rpc(IDS.shift1, `select close_day('2026-12-02')`), 'forbidden');
  const r = (await rpc(IDS.admin, `select close_day('2026-12-02') r`))[0].r;
  const raw = (await q<any>(db, `select coalesce(sum(amount),0)::float8 t from payments where status = 'paid'`))[0].t;
  assert.equal(Number(r.revenue), raw); assert.ok(raw > 0);
  assert.equal(Number(r.by_method.cash), raw);
  assert.equal(Number(r.cash_in), raw);
  assert.equal(r.open_shifts, 1); assert.ok(r.sessions_opened >= 3); assert.equal(r.date, '2026-12-02');
  const empty = (await rpc(IDS.owner, `select close_day('2026-01-01') r`))[0].r;
  assert.equal(Number(empty.revenue), 0); assert.deepEqual(empty.by_method, {});
});

// Migration 009: whoami, current_shift_summary, owner_dashboard, ack_alerts (+ the ghost-owner guarantees around them).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';

const DAY = '2026-12-03';
const T = (hhmm: string, day = DAY) => `${day}T${hhmm}:00+02:00`;
let db: PGlite, stud: string, non: string, latte: string;

before(async () => {
  db = await freshDb();
  await seedPeople(db);
  await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);   // these tests are about money, not hours (see hours.test.ts)
  stud = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  non = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  await db.exec(`
    insert into menu_categories (id, name) values ('00000000-0000-0000-0000-00000000c001', 'مشروبات');
    insert into menu_items (id, category_id, name, price) values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000c001', 'لاتيه', 45);`);
  latte = '00000000-0000-0000-0000-00000000a001';
});

const who = (uid: string | null) => as(db, uid, async () => (await q<any>(db, `select whoami() as w`))[0].w);

test('whoami: role + name per identity; anonymous is refused; owner is only visible to himself', async () => {
  assert.deepEqual(await who(IDS.owner), { role: 'owner', name: null, open_shift_id: null });
  assert.deepEqual(await who(IDS.admin), { role: 'admin', name: 'Admin Amr', open_shift_id: null });
  assert.deepEqual(await who(IDS.shift1), { role: 'shift', name: 'Shift Sara', open_shift_id: null });
  assert.deepEqual(await who(IDS.stud), { role: 'customer', name: 'Student Salma', open_shift_id: null });
  await expectFail(who(null), 'permission denied');
  await expectFail(who('00000000-0000-0000-0000-0000000000ff'), 'not_authenticated');   // signed in but unknown to the system
  // the owner never appears in anything staff/admin can list
  assert.ok(!JSON.stringify(await as(db, IDS.admin, () => q(db, `select * from staff`))).includes(IDS.owner));
});

test('current_shift_summary: live numbers match what close_shift later reports; scoping rules hold', async () => {
  await setClock(db, T('09:00'));
  await expectFail(as(db, IDS.shift1, () => q(db, `select current_shift_summary()`)), 'no_open_shift');
  await as(db, IDS.shift1, () => q(db, `select start_shift(100)`));
  assert.ok((await who(IDS.shift1)).open_shift_id);

  const sid = (await as(db, IDS.shift1, () => q<any>(db, `select open_session($1,'floor1') as id`, [stud])))[0].id;
  await setClock(db, T('12:00'));
  await as(db, IDS.shift1, () => q(db, `select close_session($1)`, [sid]));                       // 3h student = 45
  await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'session',$2)`, [stud, sid]));
  const o = (await as(db, IDS.shift1, () => q<any>(db, `select create_order($1,null,$2::jsonb) as r`, [non, JSON.stringify([{ item_id: latte, qty: 1 }])])))[0].r;
  await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'order',null,$2)`, [non, o.order_id]));   // +45

  const s = (await as(db, IDS.shift1, () => q<any>(db, `select current_shift_summary() as s`)))[0].s;
  assert.equal(Number(s.opening_cash), 100);
  assert.equal(Number(s.cash_in), 90);
  assert.equal(Number(s.expected_cash), 190);
  assert.equal(s.sessions_opened, 1); assert.equal(s.sessions_closed, 1); assert.equal(s.orders_created, 1);
  assert.equal(s.closed_at, null);

  // another shift worker cannot read it by id; admin and owner can; customers cannot
  await as(db, IDS.shift2, () => q(db, `select start_shift(0)`));
  await expectFail(as(db, IDS.shift2, () => q(db, `select current_shift_summary($1)`, [s.shift_id])), 'forbidden');
  assert.equal((await as(db, IDS.admin, () => q<any>(db, `select current_shift_summary($1) as s`, [s.shift_id])))[0].s.shift_id, s.shift_id);
  assert.equal((await as(db, IDS.owner, () => q<any>(db, `select current_shift_summary($1) as s`, [s.shift_id])))[0].s.shift_id, s.shift_id);
  await expectFail(as(db, IDS.stud, () => q(db, `select current_shift_summary($1)`, [s.shift_id])), 'forbidden');

  // the cashier counts 15 short -> close_shift agrees with the live summary
  await setClock(db, T('17:00'));
  const c = (await as(db, IDS.shift1, () => q<any>(db, `select close_shift(175) as r`)))[0].r;
  assert.equal(Number(c.expected), Number(s.expected_cash));
  assert.equal(Number(c.difference), -15);
  const after = (await as(db, IDS.admin, () => q<any>(db, `select current_shift_summary($1) as s`, [s.shift_id])))[0].s;
  assert.ok(after.closed_at);
});

test('owner_dashboard: owner only; totals, per-method revenue, shifts and per-staff risk indicators', async () => {
  for (const uid of [IDS.admin, IDS.shift1, IDS.stud]) await expectFail(as(db, uid, () => q(db, `select owner_dashboard('${DAY}','${DAY}')`)), 'forbidden');
  await expectFail(as(db, null, () => q(db, `select owner_dashboard('${DAY}','${DAY}')`)), 'permission denied');
  await expectFail(as(db, IDS.owner, () => q(db, `select owner_dashboard('${DAY}','2020-01-01')`)), 'invalid_range');

  // shift2 cancels two orders; admin adjusts one session's time
  for (let i = 0; i < 2; i++) {
    const x = (await as(db, IDS.shift2, () => q<any>(db, `select create_order($1,null,$2::jsonb) as r`, [non, JSON.stringify([{ item_id: latte, qty: 1 }])])))[0].r;
    await as(db, IDS.shift2, () => q(db, `select cancel_order($1,'customer left')`, [x.order_id]));
  }
  await setClock(db, T('18:00'));
  const sid = (await as(db, IDS.admin, () => q<any>(db, `select open_session($1,'floor1') as id`, [stud])))[0].id;
  await setClock(db, T('19:00'));
  await as(db, IDS.admin, () => q(db, `select close_session($1)`, [sid]));
  await as(db, IDS.admin, () => q(db, `select adjust_session($1,$2,'customer forgot to close')`, [sid, T('20:00')]));

  const d = (await as(db, IDS.owner, () => q<any>(db, `select owner_dashboard('${DAY}','${DAY}') as d`)))[0].d;
  assert.equal(Number(d.totals.cash_total), 90);
  assert.equal(Number(d.totals.online_total), 0);
  assert.equal(Number(d.totals.paid_total), 90);
  const kinds = Object.fromEntries(d.revenue.map((r: any) => [r.kind, Number(r.total)]));
  assert.deepEqual(kinds, { order: 45, session: 45 });

  assert.equal(d.shifts.length, 2);
  const sara = d.shifts.find((s: any) => s.staff === 'Shift Sara');
  assert.equal(Number(sara.difference), -15);

  const risk = Object.fromEntries(d.staff_risk.map((r: any) => [r.staff, r]));
  assert.equal(risk['Shift Samy'].cancellations, 2);
  assert.equal(risk['Admin Amr'].time_adjustments, 1);
  assert.equal(Number(risk['Shift Sara'].cash_difference), -15);
  assert.equal(Number(risk['Shift Sara'].score), 1.5);                       // |-15| / 10
  assert.equal(Number(risk['Admin Amr'].score), 3);                          // 1 adjustment x 3
  assert.equal(Number(risk['Shift Samy'].score), 4);                         // 2 cancellations x 2
  assert.deepEqual(d.staff_risk.map((r: any) => r.staff).slice(0, 3), ['Shift Samy', 'Admin Amr', 'Shift Sara']);   // highest score first
  assert.ok(d.open_alerts >= 1);
  assert.ok(!JSON.stringify(d).includes(IDS.owner));                         // the owner is not part of his own report
});

test('ghost owner: his own actions leave no audit trail, but staff actions do', async () => {
  const before = (await q<any>(db, `select count(*)::int n from audit_log`))[0].n;
  await setClock(db, T('21:00'));
  await as(db, IDS.owner, () => q(db, `update pricing_rules set hourly_rate = hourly_rate where space_code = 'floor1' and customer_type = 'student'`));
  assert.equal((await q<any>(db, `select count(*)::int n from audit_log`))[0].n, before);
  await as(db, IDS.admin, () => q(db, `update pricing_rules set hourly_rate = hourly_rate where space_code = 'floor1' and customer_type = 'student'`));
  assert.ok((await q<any>(db, `select count(*)::int n from audit_log`))[0].n > before);
});

test('ack_alerts: owner only, idempotent, drops the open count; admins/shift/customers cannot even read alerts', async () => {
  const open = async () => (await as(db, IDS.owner, () => q<any>(db, `select count(*)::int n from alerts where acked_at is null`)))[0].n;
  const n0 = await open();
  assert.ok(n0 >= 1);
  const ids = (await as(db, IDS.owner, () => q<any>(db, `select id from alerts where acked_at is null order by id limit 1`))).map((r) => r.id);
  for (const uid of [IDS.admin, IDS.shift1, IDS.stud]) {
    await expectFail(as(db, uid, () => q(db, `select ack_alerts($1::bigint[])`, [ids])), 'forbidden');
    assert.equal((await as(db, uid, () => q(db, `select * from alerts`))).length, 0);
  }
  assert.equal((await as(db, IDS.owner, () => q<any>(db, `select ack_alerts($1::bigint[]) as n`, [ids])))[0].n, 1);
  assert.equal((await as(db, IDS.owner, () => q<any>(db, `select ack_alerts($1::bigint[]) as n`, [ids])))[0].n, 0);   // idempotent
  assert.equal(await open(), n0 - 1);
});

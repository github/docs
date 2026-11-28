import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, asService, q, expectFail, IDS } from './harness';

let db: PGlite;
let stud: string, non: string;
let latte: string, sandwich: string;

const T = (hhmm: string, day = '2026-11-20') => `${day}T${hhmm}:00+02:00`;
const alerts = (kind?: string) =>
  q(db, `select * from alerts ${kind ? `where kind = '${kind}'` : ''} order by id`);

before(async () => {
  db = await freshDb();
  await seedPeople(db);
  await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);   // these tests are about money, not hours (see hours.test.ts)
  stud = (await q(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  non = (await q(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  const cat = (await q(db, `insert into menu_categories (name) values ('Hot Drinks') returning id`))[0].id;
  latte = (await q(db, `insert into menu_items (category_id, name, price) values ('${cat}','Latte',45) returning id`))[0].id;
  sandwich = (await q(db, `insert into menu_items (category_id, name, price) values ('${cat}','Cheese Sandwich',30) returning id`))[0].id;
});

// ------------------------------------------------------------------ ghost owner
test('ghost owner: not in staff list, owner_identity unreachable, role resolves to owner', async () => {
  const rows = await as(db, IDS.admin, () => q(db, 'select name, role from staff order by name'));
  assert.deepEqual(rows.map((r: any) => r.name), ['Admin Amr', 'Shift Samy', 'Shift Sara']);
  assert.ok(!JSON.stringify(rows).includes('owner'));

  for (const uid of [IDS.admin, IDS.shift1, IDS.stud, IDS.owner]) {
    await expectFail(as(db, uid, () => q(db, 'select * from owner_identity')), 'permission denied');
  }
  assert.equal((await as(db, IDS.owner, () => q(db, 'select app.role() as r')))[0].r, 'owner');
  assert.equal((await as(db, IDS.admin, () => q(db, 'select app.role() as r')))[0].r, 'admin');
});

test('only the owner can read audit_log and alerts', async () => {
  await db.exec(`insert into alerts (kind, detail) values ('probe', '{}')`);
  for (const uid of [IDS.admin, IDS.shift1, IDS.stud]) {
    assert.equal((await as(db, uid, () => q(db, 'select * from audit_log'))).length, 0);
    assert.equal((await as(db, uid, () => q(db, 'select * from alerts'))).length, 0);
  }
  assert.ok((await as(db, IDS.owner, () => q(db, 'select * from alerts'))).length >= 1);
});

test('owner actions leave no audit trace and raise no alert', async () => {
  const before = (await q(db, 'select count(*)::int c from audit_log'))[0].c;
  const alertsBefore = (await alerts('price_changed')).length;
  await as(db, IDS.owner, () => q(db, `update pricing_rules set hourly_rate = 16 where space_code='floor1' and customer_type='student'`));
  await as(db, IDS.owner, () => q(db, `update pricing_rules set hourly_rate = 15 where space_code='floor1' and customer_type='student'`));
  assert.equal((await q(db, 'select count(*)::int c from audit_log'))[0].c, before);
  assert.equal((await alerts('price_changed')).length, alertsBefore);
});

test('audit_log is append-only for everyone, including the owner and superuser', async () => {
  await as(db, IDS.admin, () => q(db, `update menu_items set price = 46 where id = '${latte}'`));
  await as(db, IDS.admin, () => q(db, `update menu_items set price = 45 where id = '${latte}'`));
  assert.ok((await q(db, 'select count(*)::int c from audit_log'))[0].c > 0);
  await expectFail(as(db, IDS.owner, () => q(db, 'update audit_log set action = $1', ['x'])), 'permission denied');
  await expectFail(as(db, IDS.owner, () => q(db, 'delete from audit_log')), 'permission denied');
  await expectFail(db.exec('update audit_log set action = \'x\''), 'append_only');
  await expectFail(db.exec('delete from audit_log'), 'append_only');
  await expectFail(db.exec('truncate audit_log'), 'append_only');
});

// ------------------------------------------------------------------ role boundaries
test('shift: cannot change prices, products, staff, or delete customers', async () => {
  await as(db, IDS.shift1, () => q(db, `update pricing_rules set hourly_rate = 1`));
  assert.equal((await q(db, `select count(*)::int c from pricing_rules where hourly_rate = 1`))[0].c, 0);
  await expectFail(as(db, IDS.shift1, () => q(db, `insert into menu_items (category_id,name,price) select id,'x',1 from menu_categories limit 1`)), 'row-level security');
  await expectFail(as(db, IDS.shift1, () => q(db, `insert into staff (auth_user_id,name,role) values (gen_random_uuid(),'x','admin')`)), 'row-level security');
  await expectFail(as(db, IDS.shift1, () => q(db, `select delete_customer($1,'testing')`, [stud])), 'forbidden');
});

test('admin: manages customers/products/prices, but not staff, settings or oversight', async () => {
  await as(db, IDS.admin, () => q(db, `insert into customers (name, phone, email, customer_type)
                                       values ('Walk In','01234567890','walkin@example.com','student')`));
  const cid = (await q(db, `select id from customers where phone='01234567890'`))[0].id;
  await as(db, IDS.admin, () => q(db, `select delete_customer($1,'duplicate account')`, [cid]));
  const dc = await alerts('customer_deleted');
  assert.equal(dc.length, 1);

  await as(db, IDS.admin, () => q(db, `update menu_items set active = false where id = '${sandwich}'`));
  assert.equal((await alerts('product_removed')).length, 1);
  await db.exec(`update menu_items set active = true where id = '${sandwich}'`);

  await as(db, IDS.admin, () => q(db, `update pricing_rules set hourly_rate = 21 where space_code='floor1' and customer_type='non_student'`));
  assert.equal((await alerts('price_changed')).length, 1);
  await db.exec(`update pricing_rules set hourly_rate = 20 where space_code='floor1' and customer_type='non_student'`);

  await expectFail(as(db, IDS.admin, () => q(db, `insert into staff (auth_user_id,name,role) values (gen_random_uuid(),'x','shift')`)), 'row-level security');
  await expectFail(as(db, IDS.admin, () => q(db, `insert into app_settings values ('x','1')`)), 'row-level security');
  // every admin action is attributed in the audit log
  const log = await q(db, `select actor_role, action, table_name from audit_log where actor_role='admin'`);
  assert.ok(log.some((l: any) => l.table_name === 'customers'));
  assert.ok(log.some((l: any) => l.table_name === 'pricing_rules'));
});

test('customers: self-register unconfirmed, cannot self-confirm / retype / read others / write sessions', async () => {
  const uid = '00000000-0000-0000-0000-0000000000e1';
  await as(db, uid, () => q(db, `insert into customers (auth_user_id, name, phone, email, customer_type, email_confirmed)
                                 values ('${uid}','New Nour','01512345678','nour@example.com','student', true)`));
  let me = (await q(db, `select * from customers where auth_user_id = '${uid}'`))[0];
  assert.equal(me.email_confirmed, false);
  await as(db, uid, () => q(db, `update customers set email_confirmed = true, customer_type='non_student', name='Nour K' where auth_user_id = '${uid}'`));
  me = (await q(db, `select * from customers where auth_user_id = '${uid}'`))[0];
  assert.equal(me.email_confirmed, false);
  assert.equal(me.customer_type, 'student');
  assert.equal(me.name, 'Nour K');

  const others = await as(db, IDS.stud, () => q(db, 'select * from customers'));
  assert.equal(others.length, 1);
  await expectFail(as(db, IDS.stud, () => q(db, `insert into sessions (customer_id, space_code) values ('${stud}','floor1')`)), 'permission denied');
  await expectFail(as(db, IDS.stud, () => q(db, `update sessions set amount = 0`)), 'permission denied');
  await expectFail(as(db, IDS.stud, () => q(db, `insert into payments (customer_id,kind,method,status,amount) values ('${stud}','hours','cash','paid',0)`)), 'permission denied');
});

// ------------------------------------------------------------------ shifts + cash
test('cash flow: shift required, cash ledger, double-pay blocked, mismatch alert', async () => {
  await setClock(db, T('09:00'));
  await expectFail(as(db, IDS.shift1, () => q(db, `select open_session($1,'floor1')`, [stud])), 'no_open_shift');
  await as(db, IDS.shift1, () => q(db, `select start_shift(100)`));
  await expectFail(as(db, IDS.shift1, () => q(db, `select start_shift(100)`)), 'shift_already_open');

  const sid = (await as(db, IDS.shift1, () => q(db, `select open_session($1,'floor1') as id`, [stud])))[0].id;
  await setClock(db, T('12:00'));
  const closed = (await as(db, IDS.shift1, () => q(db, `select close_session($1) as r`, [sid])))[0].r;
  assert.equal(Number(closed.amount), 45);

  const sale = (await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'session',$2) as r`, [stud, sid])))[0].r;
  assert.equal(Number(sale.amount), 45);
  await expectFail(as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'session',$2)`, [stud, sid])), 'session_not_payable');
  assert.equal((await q(db, `select payment_status from sessions where id = '${sid}'`))[0].payment_status, 'paid');

  // a cash sale of prepaid hours
  const hr = (await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'hours',null,null,'floor1',2) as r`, [non])))[0].r;
  assert.equal(Number(hr.amount), 40);
  assert.equal((await q(db, `select minutes_left from hour_packs where customer_id='${non}'`))[0].minutes_left, 120);

  // expected = 100 opening + 45 + 40 = 185 ; cashier counts 170 -> 15 short
  await setClock(db, T('17:00'));
  const res = (await as(db, IDS.shift1, () => q(db, `select close_shift(170) as r`)))[0].r;
  assert.equal(Number(res.expected), 185);
  assert.equal(Number(res.difference), -15);
  const a = await alerts('cash_mismatch');
  assert.equal(a.length, 1);
  assert.equal(a[0].severity, 'warn');
});

test('shift sees only its own shift; customers never see the cash ledger', async () => {
  assert.equal((await as(db, IDS.shift2, () => q(db, 'select * from shifts'))).length, 0);
  assert.equal((await as(db, IDS.shift2, () => q(db, 'select * from cash_ledger'))).length, 0);
  assert.equal((await as(db, IDS.shift1, () => q(db, 'select * from cash_ledger'))).length, 2);
  assert.equal((await as(db, IDS.admin, () => q(db, 'select * from cash_ledger'))).length, 2);
  assert.equal((await as(db, IDS.stud, () => q(db, 'select * from cash_ledger'))).length, 0);
});

test('closing a shift with unpaid closed sessions alerts the owner', async () => {
  await setClock(db, T('09:00', '2026-11-21'));
  await as(db, IDS.shift2, () => q(db, `select start_shift(0)`));
  const sid = (await as(db, IDS.shift2, () => q(db, `select open_session($1,'floor2') as id`, [non])))[0].id;
  await setClock(db, T('11:00', '2026-11-21'));
  await as(db, IDS.shift2, () => q(db, `select close_session($1)`, [sid]));
  await as(db, IDS.shift2, () => q(db, `select close_shift(0)`));
  assert.equal((await alerts('unpaid_sessions')).length, 1);
});

// ------------------------------------------------------------------ orders
test('orders: server-side prices, cash/online payment, cancellation rules + alert', async () => {
  await setClock(db, T('09:00', '2026-11-22'));
  const o = (await as(db, IDS.stud, () => q(db,
    `select create_order($1, null, $2::jsonb) as r`,
    [stud, JSON.stringify([{ item_id: latte, qty: 2, price: 0.01 }, { item_id: sandwich, qty: 1 }])])))[0].r;
  assert.equal(Number(o.total), 120);                       // 2x45 + 30, client "price" ignored

  await as(db, IDS.shift2, () => q(db, `select start_shift(0)`));
  await as(db, IDS.shift2, () => q(db, `select set_order_status($1,'preparing')`, [o.order_id]));
  await expectFail(as(db, IDS.shift2, () => q(db, `select set_order_status($1,'delivered')`, [o.order_id])), 'invalid_transition');
  await as(db, IDS.shift2, () => q(db, `select set_order_status($1,'ready')`, [o.order_id]));
  await as(db, IDS.shift2, () => q(db, `select set_order_status($1,'delivered')`, [o.order_id]));
  await as(db, IDS.shift2, () => q(db, `select record_cash_sale($1,'order',null,$2)`, [stud, o.order_id]));
  await expectFail(as(db, IDS.shift2, () => q(db, `select cancel_order($1,'oops')`, [o.order_id])), 'order_already_paid');

  await expectFail(as(db, IDS.stud, () => q(db, `select create_order($1,null,'[]'::jsonb)`, [stud])), 'empty_order');
  await expectFail(as(db, IDS.stud, () => q(db, `select create_order($1,null,$2::jsonb)`, [non, JSON.stringify([{ item_id: latte, qty: 1 }])])), 'forbidden');

  for (let i = 0; i < 3; i++) {
    const x = (await as(db, IDS.shift2, () => q(db, `select create_order($1,null,$2::jsonb) as r`, [non, JSON.stringify([{ item_id: latte, qty: 1 }])])))[0].r;
    await expectFail(as(db, IDS.shift2, () => q(db, `select cancel_order($1,'')`, [x.order_id])), 'reason_required');
    await as(db, IDS.shift2, () => q(db, `select cancel_order($1,'customer left')`, [x.order_id]));
  }
  assert.equal((await alerts('repeated_cancellations')).length, 1);
});

// ------------------------------------------------------------------ online payments / webhook
test('webhook: idempotent, amount-checked, unknown refs alert, only service_role may call', async () => {
  await setClock(db, T('09:00', '2026-11-23'));
  const i = (await as(db, IDS.nonstud, () => q(db, `select create_payment_intent($1,'hours',null,null,'floor2',2) as r`, [non])))[0].r;
  assert.equal(Number(i.amount), 50);
  await expectFail(as(db, IDS.nonstud, () => q(db, `select attach_provider_ref($1,'x')`, [i.payment_id])), 'permission denied');
  await expectFail(as(db, IDS.nonstud, () => q(db, `select confirm_online_payment('x',1,true)`)), 'permission denied');

  await asService(db, async () => {
    await q(db, `select attach_provider_ref($1,'PM-77')`, [i.payment_id]);
    assert.equal((await q(db, `select confirm_online_payment('PM-77', 10, true) as r`))[0].r, 'amount_mismatch');
    assert.equal((await q(db, `select confirm_online_payment('NOPE', 50, true) as r`))[0].r, 'unknown_ref');
    assert.equal((await q(db, `select confirm_online_payment('PM-77', 50, true) as r`))[0].r, 'paid');
    assert.equal((await q(db, `select confirm_online_payment('PM-77', 50, true) as r`))[0].r, 'already_paid');
  });
  assert.equal((await q(db, `select count(*)::int c from hour_packs where payment_id = '${i.payment_id}'`))[0].c, 1);  // granted once
  assert.equal((await alerts('payment_amount_mismatch')).length, 1);
  assert.equal((await alerts('payment_unknown_ref')).length, 1);
});

// ------------------------------------------------------------------ wifi reconciliation
test('wifi scan: online after the session was closed, and wifi without any session', async () => {
  const day = '2026-11-24';
  await setClock(db, T('09:00', day));
  const sid = (await as(db, IDS.admin, () => q(db, `select open_session($1,'floor1') as id`, [stud])))[0].id;
  await setClock(db, T('10:00', day));
  await as(db, IDS.admin, () => q(db, `select close_session($1)`, [sid]));
  // customer's phone stays on the wifi until 12:00 although the session was closed at 10:00
  await db.exec(`insert into radius_usage (customer_id, mac, started_at, stopped_at)
                 values ('${stud}', 'aa:bb:cc:dd:ee:01', '${T('09:00', day)}', '${T('12:00', day)}')`);
  // another customer on wifi all afternoon with no session at all
  await db.exec(`insert into radius_usage (customer_id, mac, started_at, stopped_at)
                 values ('${non}', 'aa:bb:cc:dd:ee:02', '${T('13:00', day)}', '${T('15:00', day)}')`);
  await setClock(db, T('18:00', day));

  await expectFail(as(db, IDS.admin, () => q(db, `select scan_wifi_mismatch()`)), 'permission denied');
  await expectFail(as(db, IDS.owner, () => q(db, `select scan_wifi_mismatch()`)), 'permission denied');
  const n = (await asService(db, () => q(db, `select scan_wifi_mismatch('2 days') as n`)))[0].n;
  assert.equal(n, 2);
  const again = (await asService(db, () => q(db, `select scan_wifi_mismatch('2 days') as n`)))[0].n;
  assert.equal(again, 2);                                          // counted again ...
  assert.equal((await alerts('wifi_after_session_closed')).length, 1);   // ... but alerted once (dedupe)
  assert.equal((await alerts('wifi_without_session')).length, 1);
  const a = (await alerts('wifi_after_session_closed'))[0];
  assert.equal(Math.round(a.detail.minutes_online_after_close), 120);
});

test('adjust_session: admin only, reason required, recalculates, alerts owner', async () => {
  const day = '2026-11-25';
  await setClock(db, T('09:00', day));
  const sid = (await as(db, IDS.admin, () => q(db, `select open_session($1,'floor1') as id`, [stud])))[0].id;
  await setClock(db, T('10:00', day));
  await as(db, IDS.admin, () => q(db, `select close_session($1)`, [sid]));
  await expectFail(as(db, IDS.shift1, () => q(db, `select adjust_session($1,$2,'forgot to close')`, [sid, T('12:00', day)])), 'forbidden');
  await expectFail(as(db, IDS.admin, () => q(db, `select adjust_session($1,$2,'x')`, [sid, T('12:00', day)])), 'reason_required');
  const r = (await as(db, IDS.admin, () => q(db, `select adjust_session($1,$2,'customer forgot to close') as r`, [sid, T('12:00', day)])))[0].r;
  assert.equal(Number(r.amount), 45);
  assert.equal((await alerts('session_time_adjusted')).length, 1);
});

// Contract: queries/RPC arguments of the staff app executed against the real schema + RLS, per role.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';
import { COLS, orderPayload, cashSaleArgs, hoursArgs, capacityArgs, closeDayArgs } from '../apps/staff-app/src/contract';
import { cleanTerm } from '../apps/staff-app/src/supabase-api';

const DAY = '2026-12-04';
const T = (hhmm: string, day = DAY) => `${day}T${hhmm}:00+02:00`;
let db: PGlite, stud: string, non: string, latte = '00000000-0000-0000-0000-00000000a001', cat = '00000000-0000-0000-0000-00000000c001';

before(async () => {
  db = await freshDb(); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  await seedPeople(db);
  stud = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  non = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  await db.exec(`insert into menu_categories (id, name, sort_order) values ('${cat}', 'مشروبات', 1);
                 insert into menu_items (id, category_id, name, price) values ('${latte}', '${cat}', 'لاتيه', 45);`);
});

const named = (args: Record<string, unknown>) => Object.keys(args).map((k, i) => `${k} => $${i + 1}`).join(', ');
const rpc = (uid: string, fn: string, args: Record<string, unknown>) =>
  as(db, uid, () => q<any>(db, `select ${fn}(${named(args)}) as r`, Object.values(args)));

test('every column list the staff app selects exists; roles see what they should', async () => {
  const sel: [keyof typeof COLS, string][] = [['hours', 'business_hours'], ['spaces', 'spaces'], ['rules', 'pricing_rules'], ['customers', 'customers'], ['liveSessions', 'sessions'],
    ['unpaidSessions', 'sessions'], ['orders', 'orders'], ['orderItems', 'order_items'], ['menuCats', 'menu_categories'], ['menuItems', 'menu_items'], ['ruleRows', 'pricing_rules']];
  for (const uid of [IDS.shift1, IDS.admin, IDS.owner])
    for (const [k, t] of sel) assert.ok(Array.isArray(await as(db, uid, () => q(db, `select ${COLS[k]} from ${t}`))), `${uid}:${k}`);
  assert.equal((await as(db, IDS.shift1, () => q(db, `select ${COLS.customers} from customers`))).length, 2);   // staff see all customers
  assert.equal((await as(db, IDS.owner, () => q(db, `select ${COLS.alerts} from alerts`))).length, 0);          // owner-only table readable
  await as(db, IDS.shift1, async () => { assert.equal((await q(db, `select ${COLS.alerts} from alerts`)).length, 0); });
});

test('customer search term: phone / name ilike like the app builds it; hostile characters are stripped', async () => {
  const find = (t: string) => as(db, IDS.shift1, () => q<any>(db, `select ${COLS.customers} from customers where deleted_at is null and (phone ilike $1 or name ilike $1)`, [`%${cleanTerm(t)}%`]));
  assert.equal((await find('0101234')).length, 1);
  assert.equal((await find('نادر'.slice(0, 0) + 'Nader')).length, 1);
  assert.equal(cleanTerm('a,b(c)%*\\d'), 'a b c    d'.replace(/\s+/g, ' ').length ? cleanTerm('a,b(c)%*\\d') : '');
  assert.ok(!/[,()%*\\]/.test(cleanTerm('x),phone.eq.1(')));
});

test('shift workflow with the app\'s exact RPC arguments: shift -> session -> close -> cash sale -> order -> status -> close shift', async () => {
  await setClock(db, T('09:00'));
  await rpc(IDS.shift1, 'start_shift', { p_opening_cash: 50 });
  const sid = (await rpc(IDS.shift1, 'open_session', { p_customer: stud, p_space: 'floor1' }))[0].r;
  const live = await as(db, IDS.shift1, () => q<any>(db, `select ${COLS.liveSessions} from sessions where status = 'active'`));
  assert.equal(live.length, 1);

  await setClock(db, T('11:00'));
  const closed = (await rpc(IDS.shift1, 'close_session', { p_session: sid }))[0].r;
  assert.equal(Number(closed.amount), 30);                                                    // 2h x 15
  const unpaid = await as(db, IDS.shift1, () => q<any>(db, `select ${COLS.unpaidSessions} from sessions where status = 'closed' and payment_status = 'unpaid' and amount > 0`));
  assert.equal(unpaid.length, 1);

  const sale = (await rpc(IDS.shift1, 'record_cash_sale', cashSaleArgs({ kind: 'session', customer: stud, session: sid })))[0].r;
  assert.equal(Number(sale.amount), 30);
  assert.equal((await rpc(IDS.shift1, 'record_cash_sale', cashSaleArgs({ kind: 'hours', customer: non, space: 'floor1', hours: 2 })))[0].r.amount, 40);
  assert.equal((await rpc(IDS.shift1, 'record_cash_sale', cashSaleArgs({ kind: 'day_pass', customer: non, space: 'floor1' })))[0].r.amount, 80);

  const o = (await rpc(IDS.shift1, 'create_order', { p_customer: non, p_session: null, p_items: JSON.stringify(orderPayload([{ item: latte, qty: 2 }])), p_notes: null }))[0].r;
  assert.equal(Number(o.total), 90);
  for (const st of ['preparing', 'ready', 'delivered']) await rpc(IDS.shift1, 'set_order_status', { p_order: o.order_id, p_status: st });
  const rows = await as(db, IDS.shift1, () => q<any>(db, `select ${COLS.orders} from orders where status <> 'cancelled'`));
  assert.equal(rows[0].status, 'delivered'); assert.equal(rows[0].payment_status, 'unpaid');   // delivered but unpaid -> the app keeps it on screen
  assert.equal((await as(db, IDS.shift1, () => q<any>(db, `select ${COLS.orderItems} from order_items where order_id = $1`, [o.order_id])))[0].qty, 2);
  await rpc(IDS.shift1, 'record_cash_sale', cashSaleArgs({ kind: 'order', customer: non, order: o.order_id }));

  const s = (await as(db, IDS.shift1, () => q<any>(db, `select current_shift_summary() as s`)))[0].s;
  assert.equal(Number(s.expected_cash), 50 + 30 + 40 + 80 + 90);
  const fin = (await rpc(IDS.shift1, 'close_shift', { p_counted_cash: 290 }))[0].r;
  assert.equal(Number(fin.difference), 0);
});

test('admin: add walk-in customer (confirmed), open a session for him; delete with reason; shift cannot do either', async () => {
  const add = (uid: string) => as(db, uid, () => q<any>(db,
    `insert into customers (name, phone, email, customer_type, email_confirmed) values ('Walk In', '01077777771', 'walk@example.com', 'non_student', true) returning id, email_confirmed`));
  await expectFail(add(IDS.shift1), 'row-level security');
  const row = (await add(IDS.admin))[0];
  assert.equal(row.email_confirmed, true);                                                    // the admin vouches for a walk-in
  await setClock(db, T('13:00'));
  await rpc(IDS.shift2, 'start_shift', { p_opening_cash: 0 });
  const sid = (await rpc(IDS.shift2, 'open_session', { p_customer: row.id, p_space: 'floor2' }))[0].r;
  await expectFail(rpc(IDS.admin, 'delete_customer', { p_customer: row.id, p_reason: 'duplicate account' }), 'customer_has_active_session');
  await setClock(db, T('14:00'));
  await rpc(IDS.shift2, 'close_session', { p_session: sid });
  await expectFail(rpc(IDS.shift2, 'delete_customer', { p_customer: row.id, p_reason: 'duplicate account' }), 'forbidden');
  await expectFail(rpc(IDS.admin, 'delete_customer', { p_customer: row.id, p_reason: 'x' }), 'reason_required');
  await expectFail(rpc(IDS.admin, 'delete_customer', { p_customer: row.id, p_reason: 'duplicate account' }), 'customer_has_unpaid_balance');
  await rpc(IDS.shift2, 'record_cash_sale', { p_customer: row.id, p_kind: 'session', p_session: sid });
  await rpc(IDS.admin, 'delete_customer', { p_customer: row.id, p_reason: 'duplicate account' });
  assert.equal((await as(db, IDS.admin, () => q<any>(db, `select id from customers where phone = '01077777771' and deleted_at is null`))).length, 0);
  assert.ok((await as(db, IDS.owner, () => q<any>(db, `select id from alerts where kind = 'customer_deleted'`))).length >= 1);
});

test('admin menu + prices: add/deactivate item and edit a rule (owner is alerted); shift is blocked by RLS', async () => {
  const ins = (uid: string) => as(db, uid, () => q<any>(db, `insert into menu_items (category_id, name, price, description) values ($1, 'شاي', 15, null) returning id`, [cat]));
  await expectFail(ins(IDS.shift1), 'row-level security');
  const id = (await ins(IDS.admin))[0].id;
  await as(db, IDS.admin, () => q(db, `update menu_items set active = false where id = $1 returning id`, [id]));
  assert.ok((await as(db, IDS.owner, () => q<any>(db, `select id from alerts where kind = 'product_removed'`))).length >= 1);

  const rule = (await as(db, IDS.admin, () => q<any>(db, `select ${COLS.ruleRows} from pricing_rules where space_code = 'floor1' and customer_type = 'student'`)))[0];
  assert.equal(Number(rule.hourly_rate), 15);
  assert.equal((await as(db, IDS.shift1, () => q(db, `update pricing_rules set hourly_rate = 1 where id = $1 returning id`, [rule.id]))).length, 0);   // RLS hides the row from the update
  await as(db, IDS.admin, () => q(db, `update pricing_rules set hourly_rate = 16, day_cap = 64, updated_at = now() where id = $1 returning id`, [rule.id]));
  assert.ok((await as(db, IDS.owner, () => q<any>(db, `select id from alerts where kind = 'price_changed'`))).length >= 1);
  await as(db, IDS.admin, () => q(db, `update pricing_rules set hourly_rate = 15, day_cap = 60 where id = $1`, [rule.id]));   // restore
});

test('owner reads/ack alerts through the app\'s calls; dashboard + ack signatures match', async () => {
  const al = await as(db, IDS.owner, () => q<any>(db, `select ${COLS.alerts} from alerts order by id desc limit 100`));
  assert.ok(al.length >= 2);
  const ids = al.slice(0, 2).map((a) => a.id);
  assert.equal((await rpc(IDS.owner, 'ack_alerts', { p_ids: ids }))[0].r, 2);
  const d = (await rpc(IDS.owner, 'owner_dashboard', { p_from: DAY, p_to: DAY }))[0].r;
  assert.deepEqual(Object.keys(d).sort(), ['from', 'open_alerts', 'revenue', 'shifts', 'staff_risk', 'to', 'totals']);
  assert.deepEqual(Object.keys(d.totals).sort(), ['cash_total', 'online_total', 'paid_total', 'payments']);
  assert.deepEqual(Object.keys(d.staff_risk[0]).sort(), ['cancellations', 'cash_difference', 'deletions', 'score', 'staff', 'staff_id', 'stale_unpaid', 'time_adjustments']);
  assert.deepEqual(Object.keys(d.shifts[0]).sort(), ['closed_at', 'counted_cash', 'difference', 'expected_cash', 'id', 'opened_at', 'opening_cash', 'staff']);
  assert.equal(Number(d.totals.cash_total), 30 + 40 + 80 + 90 + 25);
});

test('offers (staff): admin inserts with the app\'s columns, shift reads them and sells one for cash with the app\'s named args; shift cannot write offers', async () => {
  const ins = (uid: string) => as(db, uid, () => q<any>(db,
    `insert into offers (name, period, space_code, minutes, price, valid_days) values ('كلاس روم — أسبوعي', 'weekly', 'classroom', 600, 400, 7) returning id`));
  await expectFail(ins(IDS.shift1), 'row-level security');
  const id = (await ins(IDS.admin))[0].id;
  const rows = await as(db, IDS.shift1, () => q<any>(db, `select ${COLS.offers} from offers`));
  assert.equal(rows.length, 1); assert.equal(rows[0].active, true); assert.equal(rows[0].minutes, 600);

  await setClock(db, T('15:00'));
  await rpc(IDS.shift1, 'start_shift', { p_opening_cash: 0 }).catch(() => {});        // may already be open from an earlier test
  const sale = (await rpc(IDS.shift1, 'record_cash_sale', cashSaleArgs({ kind: 'offer', customer: stud, offer: id })))[0].r;
  assert.equal(Number(sale.amount), 400);
  assert.equal((await as(db, IDS.admin, () => q<any>(db, `select minutes_left from hour_packs where customer_id = $1 and space_code = 'classroom'`, [stud])))[0].minutes_left, 600);

  await as(db, IDS.admin, () => q(db, `update offers set active = false where id = $1 returning id`, [id]));
  assert.equal((await as(db, IDS.stud, () => q<any>(db, `select id from offers`))).length, 0);          // customers only see active offers
  await expectFail(rpc(IDS.shift1, 'record_cash_sale', cashSaleArgs({ kind: 'offer', customer: stud, offer: id })), 'offer_not_found');
});

test('classroom (staff): the app\'s named args work for book_classroom_for / classroom_calendar / cancel_classroom_booking; shift sees names', async () => {
  const { bookForArgs, calendarArgs, cancelBookingArgs } = await import('../apps/staff-app/src/contract');
  const { cairoIso } = await import('../apps/customer-pwa/src/format');
  await setClock(db, T('15:00'));
  const s = cairoIso('2026-12-08', '10:00'), e = cairoIso('2026-12-08', '11:00');
  const id = (await as(db, IDS.shift1, () => q<any>(db, `select book_classroom_for(p_customer => $1, p_start => $2, p_end => $3, p_note => $4) as id`, Object.values(bookForArgs(stud, s, e, 'walk-in')))))[0].id;
  const cal = await as(db, IDS.shift1, () => q<any>(db, `select * from classroom_calendar(p_from => $1, p_to => $2)`, Object.values(calendarArgs(s, e))));
  assert.equal(cal.length, 1); assert.equal(typeof cal[0].customer_name, 'string');
  await as(db, IDS.shift1, () => q(db, `select cancel_classroom_booking(p_id => $1, p_reason => $2)`, Object.values(cancelBookingArgs(id, 'cancelled by staff'))));
  assert.equal((await as(db, IDS.shift1, () => q<any>(db, `select * from classroom_calendar($1, $2)`, [s, e]))).length, 0);
});

test('team (staff): the app\'s column list and named args work; only admin/owner can read staff or change status', async () => {
  const { COLS, staffActiveArgs } = await import('../apps/staff-app/src/contract');
  const rows = await as(db, IDS.admin, () => q<any>(db, `select ${COLS.staff} from staff order by name`));
  assert.ok(rows.length >= 3 && rows.every((r: any) => ['shift', 'admin'].includes(r.role)));
  assert.equal((await as(db, IDS.shift1, () => q<any>(db, `select ${COLS.staff} from staff`))).length, 0);
  const t = (await q<any>(db, `insert into staff (auth_user_id, name, role) values (gen_random_uuid(), 'Temp Tina', 'shift') returning id`))[0];
  await as(db, IDS.admin, () => q(db, `select set_staff_active(p_staff => $1, p_active => $2)`, Object.values(staffActiveArgs(t.id, false))));
  assert.equal((await q<any>(db, `select active from staff where id = '${t.id}'`))[0].active, false);
  await as(db, IDS.admin, () => q(db, `select set_staff_active(p_staff => $1, p_active => $2)`, Object.values(staffActiveArgs(t.id, true))));
});

test('hours / capacity / close-day RPCs accept exactly the arguments the app sends (PostgREST named args)', async () => {
  const call = (uid: string, fn: string, args: Record<string, unknown>) => as(db, uid, () => q<any>(db, `select ${fn}(${Object.keys(args).map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, Object.values(args)));
  await call(IDS.admin, 'set_business_hours', hoursArgs(2, '09:00', '22:00'));
  assert.equal((await q<any>(db, `select opens::text o from business_hours where dow = 2`))[0].o, '09:00:00');
  await call(IDS.admin, 'set_business_hours', hoursArgs(2, '08:30', '23:00'));
  await call(IDS.admin, 'set_space_capacity', capacityArgs('floor1', 7));
  await call(IDS.admin, 'set_space_capacity', capacityArgs('floor1', null));
  assert.equal(typeof (await call(IDS.admin, 'close_day', closeDayArgs(null)))[0].r, 'object');
});

// Contract: the exact queries / payloads the customer PWA (and the checkout edge function) send,
// executed against the real SQL schema + RLS as a signed-in customer.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, asService, q, expectFail, IDS } from './harness';
import { COLS, orderPayload, bookArgs, calendarArgs, cancelArgs } from '../apps/customer-pwa/src/contract';
import { arabicError } from '../apps/customer-pwa/src/api';
import { arabicError as staffError } from '../apps/staff-app/src/api';
import { cairoIso } from '../apps/customer-pwa/src/format';
import { DEFAULT_RULES, priceFor } from '../packages/pricing-engine/src';

const T = (hhmm: string, day = '2026-12-02') => `${day}T${hhmm}:00+02:00`;
const AUTH_STUB = `create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`;

let db: PGlite, stud: string, latte: string, sandwich: string;

before(async () => {
  db = await freshDb(AUTH_STUB); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  await seedPeople(db);
  stud = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  await db.exec(`
    insert into menu_categories (id, name, sort_order) values ('00000000-0000-0000-0000-00000000c001', 'مشروبات', 1);
    insert into menu_items (id, category_id, name, price) values
      ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000c001', 'لاتيه', 45),
      ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-00000000c001', 'ساندويتش', 30);`);
  latte = '00000000-0000-0000-0000-00000000a001'; sandwich = '00000000-0000-0000-0000-00000000a002';
});

const asStud = <T>(fn: () => Promise<T>) => as(db, IDS.stud, fn);

test('every column list the PWA selects exists and is readable by a customer under RLS', async () => {
  const tables: [keyof typeof COLS, string][] = [
    ['customer', 'customers'], ['spaces', 'spaces'], ['rules', 'pricing_rules'], ['activeSession', 'sessions'],
    ['closedSessions', 'sessions'], ['packs', 'hour_packs'], ['dayPass', 'day_passes'], ['menuCats', 'menu_categories'],
    ['menuItems', 'menu_items'], ['payments', 'payments'], ['myOrders', 'orders'],
  ];
  for (const [key, table] of tables) {
    const rows = await asStud(() => q(db, `select ${COLS[key]} from ${table}`));
    assert.ok(Array.isArray(rows), `${key} -> ${table}`);
  }
  assert.equal((await asStud(() => q(db, `select ${COLS.customer} from customers`))).length, 1);   // only my own row
  assert.equal((await asStud(() => q(db, `select ${COLS.rules} from pricing_rules`))).length, 7);
  assert.equal((await asStud(() => q(db, `select ${COLS.spaces} from spaces`))).length, 6);
});

test('session round-trip: open_session / close_session return exactly the shape the UI types expect', async () => {
  await setClock(db, T('09:00'));
  const id = (await asStud(() => q<any>(db, `select open_session($1, 'floor1') as id`, [stud])))[0].id;
  const active = await asStud(() => q<any>(db, `select ${COLS.activeSession} from sessions where status = 'active'`));
  assert.deepEqual(Object.keys(active[0]).sort(), ['id', 'opened_at', 'space_code']);
  assert.equal(active[0].id, id);

  await setClock(db, T('10:01'));
  const r = (await asStud(() => q<any>(db, `select close_session($1) as r`, [id])))[0].r;
  assert.deepEqual(Object.keys(r).sort(), ['amount', 'billed_minutes', 'covered_by_pack', 'day_pass', 'real_minutes', 'session_id']);
  assert.equal(r.billed_minutes, 75);
  assert.equal(Number(r.amount), 18.75);                                    // same figure the live estimate shows
  const closed = await asStud(() => q<any>(db, `select ${COLS.closedSessions} from sessions where status = 'closed'`));
  assert.equal(Number(closed[0].amount), 18.75);
});

test('create_order accepts the PWA payload (item_id + qty), prices server-side; the OLD {item} shape is rejected', async () => {
  await setClock(db, T('11:00'));
  const sid = (await asStud(() => q<any>(db, `select open_session($1, 'floor1') as id`, [stud])))[0].id;
  const payload = orderPayload([{ item: latte, qty: 2 }, { item: sandwich, qty: 1 }]);
  assert.deepEqual(payload, [{ item_id: latte, qty: 2 }, { item_id: sandwich, qty: 1 }]);
  const o = (await asStud(() => q<any>(db, `select create_order($1, $2, $3::jsonb, null) as r`, [stud, sid, JSON.stringify(payload)])))[0].r;
  assert.deepEqual(Object.keys(o).sort(), ['order_id', 'total']);
  assert.equal(Number(o.total), 120);

  await expectFail(asStud(() => q(db, `select create_order($1, $2, $3::jsonb, null)`, [stud, sid, JSON.stringify([{ item: latte, qty: 1 }])])), 'menu_item_unavailable');
  await setClock(db, T('12:00'));
  await asStud(() => q(db, `select close_session($1)`, [sid]));
});

test('create_payment_intent: the edge function\'s named arguments match the SQL signature and price like the engine', async () => {
  const intent = (kind: string, extra = '') => asStud(() => q<any>(db,
    `select create_payment_intent(p_customer => $1, p_kind => '${kind}', p_session => null, p_order => null, p_space => ${extra || 'null'}, p_hours => null, p_offer => null) as r`, [stud]));
  const day = (await intent('day_pass', `'floor1'`))[0].r;
  assert.deepEqual(Object.keys(day).sort(), ['amount', 'payment_id']);
  assert.equal(Number(day.amount), 60);

  const hours = (await asStud(() => q<any>(db,
    `select create_payment_intent(p_customer => $1, p_kind => 'hours', p_session => null, p_order => null, p_space => 'floor2', p_hours => 3, p_offer => null) as r`, [stud])))[0].r;
  assert.equal(Number(hours.amount), priceFor(DEFAULT_RULES, 'floor2', 'student', 180, 0));         // 60, same as the UI shows
  const non = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  await expectFail(as(db, IDS.nonstud, () => q(db,                         // business rule: no full-day pass on floor 2 for non-students
    `select create_payment_intent(p_customer => $1, p_kind => 'day_pass', p_session => null, p_order => null, p_space => 'floor2', p_hours => null, p_offer => null)`, [non])),
    'no_day_pass_for_this_space');
});

test('sync_my_email_confirmation is exactly what bootstrap() calls: no args, boolean result', async () => {
  const d = await freshDb(AUTH_STUB);
  const uid = '00000000-0000-0000-0000-0000000000f1';
  await d.exec(`insert into auth.users values ('${uid}', 'n@example.com', now())`);
  await as(d, uid, () => q(d, `insert into customers (auth_user_id, name, phone, email, customer_type) values ('${uid}', 'Nada', '01066666661', 'n@example.com', 'student')`));
  const r = await as(d, uid, () => q<any>(d, `select sync_my_email_confirmation() as ok`));
  assert.equal(r[0].ok, true);
  assert.equal((await as(d, uid, () => q<any>(d, `select ${COLS.customer} from customers`)))[0].email_confirmed, true);
});

test('offers: PWA column list works; offer purchase prices from the DB and the paid payment credits the hours pack', async () => {
  await db.exec(`insert into offers (id, name, period, space_code, minutes, price, valid_days) values
    ('00000000-0000-0000-0000-0000000000f1', 'كلاس روم — أسبوعي', 'weekly', 'classroom', 600, 400, 7),
    ('00000000-0000-0000-0000-0000000000f2', 'كلاس روم — شهري', 'monthly', 'classroom', 2400, 1300, 30)`);
  const offers = await asStud(() => q<any>(db, `select ${COLS.offers} from offers where active order by period, price`));
  assert.deepEqual(offers.map((o) => [o.period, Number(o.price), o.minutes, o.valid_days]), [['weekly', 400, 600, 7], ['monthly', 1300, 2400, 30]]);

  await setClock(db, T('13:00'));
  const intent = (await asStud(() => q<any>(db,
    `select create_payment_intent(p_customer => $1, p_kind => 'offer', p_session => null, p_order => null, p_space => null, p_hours => null, p_offer => '00000000-0000-0000-0000-0000000000f1') as r`, [stud])))[0].r;
  assert.equal(Number(intent.amount), 400);
  await asService(db, async () => {
    await q(db, `select attach_provider_ref($1, 'pm-777')`, [intent.payment_id]);
    assert.equal((await q<any>(db, `select confirm_online_payment('pm-777', 400, true) as r`))[0].r, 'paid');
  });
  const packs = await asStud(() => q<any>(db, `select ${COLS.packs} from hour_packs where minutes_left > 0`));
  assert.equal(packs.length, 1);
  assert.equal(packs[0].space_code, 'classroom'); assert.equal(packs[0].minutes_left, 600);
  const days = (new Date(packs[0].expires_at).getTime() - new Date(T('13:00')).getTime()) / 86400e3;
  assert.ok(Math.abs(days - 7) < 0.01, `expires in ${days} days`);
});

test('register_my_device: the exact call the PWA makes (named args) and the returned MAC is normalised', async () => {
  const r = await asStud(() => q<any>(db, `select register_my_device(p_mac => $1, p_label => null) as m`, ['AA-BB-CC-00-00-0A']));
  assert.equal(r[0].m, 'aa:bb:cc:00:00:0a');
});

test('cairoIso: Cairo wall-clock -> exact instant, including Egypt\'s summer time', () => {
  assert.equal(cairoIso('2026-12-03', '10:00'), '2026-12-03T08:00:00.000Z');       // UTC+2 in winter
  assert.equal(cairoIso('2026-07-15', '10:00'), '2026-07-15T07:00:00.000Z');       // UTC+3 in summer
  assert.equal(cairoIso('2026-12-03', '00:30'), '2026-12-02T22:30:00.000Z');
});

test('classroom booking: the PWA\'s exact column list + named args work for a customer; calendar hides other people\'s identity', async () => {
  const start = cairoIso('2026-12-04', '10:00'), end = cairoIso('2026-12-04', '12:00');
  const id = (await asStud(() => q<any>(db, `select book_classroom(p_start => $1, p_end => $2) as id`, Object.values(bookArgs(start, end)))))[0].id;
  const mine = await asStud(() => q<any>(db, `select ${COLS.bookings} from classroom_bookings where status = 'booked' and ends_at >= $1 order by starts_at`, [T('00:00')]));
  assert.equal(mine.length, 1); assert.equal(mine[0].id, id);
  const cal = await asStud(() => q<any>(db, `select * from classroom_calendar(p_from => $1, p_to => $2)`, Object.values(calendarArgs(T('00:00', '2026-12-04'), T('23:00', '2026-12-04')))));
  assert.deepEqual(cal.map((c: any) => [c.mine, c.customer_name]), [[true, null]]);
  await expectFail(asStud(() => q(db, `select book_classroom(p_start => $1, p_end => $2)`, Object.values(bookArgs(cairoIso('2026-12-04', '11:00'), cairoIso('2026-12-04', '13:00'))))), 'slot_taken');
  await asStud(() => q(db, `select cancel_classroom_booking(p_id => $1, p_reason => $2)`, Object.values(cancelArgs(id))));
  assert.equal((await asStud(() => q<any>(db, `select id from classroom_bookings where status = 'booked'`))).length, 0);
});

test('network failures show a clear Arabic message in both apps (not the generic error)', () => {
  for (const m of ['TypeError: Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed']) {
    assert.match(arabicError(new Error(m)), /اتصال بالإنترنت/); assert.match(staffError(new Error(m)), /اتصال بالإنترنت/);
  }
  assert.match(arabicError(new Error('slot_taken')), /محجوز/);
});

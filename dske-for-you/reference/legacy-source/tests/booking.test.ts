import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';

const T = (day: string, hhmm: string) => `2026-12-${day}T${hhmm}:00+02:00`;
let db: PGlite, stud: string, non: string, offer: string;
const rpc = (uid: string | null, fn: string, sql: string, args: unknown[] = []) => as(db, uid, async () => (await q<any>(db, `select ${fn}(${sql}) as r`, args))[0].r);
const book = (uid: string, s: string, e: string) => rpc(uid, 'book_classroom', '$1,$2', [s, e]);
const bookFor = (uid: string, c: string, s: string, e: string, note: string | null = null) => rpc(uid, 'book_classroom_for', '$1,$2,$3,$4', [c, s, e, note]);

before(async () => {
  db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  stud = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  non = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
  await setClock(db, T('01', '09:00'));
  offer = (await as(db, IDS.admin, () => q<any>(db, `insert into offers (name, period, space_code, minutes, price, valid_days) values ('weekly', 'weekly', 'classroom', 360, 400, 7) returning id`)))[0].id;
  await as(db, IDS.shift1, () => q(db, `select start_shift(0)`));
  await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'offer',null,null,null,null,$2)`, [stud, offer]));       // student owns 6 classroom hours
});

test('booking: needs prepaid minutes, aligned 15-min slots, 30min–8h, future only, within horizon', async () => {
  await expectFail(book(IDS.nonstud, T('03', '10:00'), T('03', '12:00')), 'insufficient_classroom_minutes');   // no offer bought
  await expectFail(book(IDS.stud, T('03', '10:07'), T('03', '11:07')), 'invalid_slot_alignment');
  await expectFail(book(IDS.stud, T('03', '10:00'), T('03', '10:15')), 'invalid_duration');
  await expectFail(book(IDS.stud, T('03', '10:00'), T('03', '19:00')), 'invalid_duration');
  await expectFail(book(IDS.stud, T('01', '08:00'), T('01', '09:00')), 'slot_in_past');
  await expectFail(book(IDS.stud, '2027-06-01T10:00:00+02:00', '2027-06-01T12:00:00+02:00'), 'slot_too_far');
  await expectFail(book(IDS.stud, T('03', '12:00'), T('03', '10:00')), 'invalid_duration');
  await expectFail(rpc(null, 'book_classroom', '$1,$2', [T('03', '10:00'), T('03', '12:00')]), 'permission denied');
  await expectFail(book(IDS.shift1, T('03', '10:00'), T('03', '12:00')), 'not_authenticated');                 // staff book through book_classroom_for
});

test('booking: reserves against the balance (6h total), refuses double booking, cancel frees both', async () => {
  const a = await book(IDS.stud, T('03', '10:00'), T('03', '13:00'));                                          // 3h reserved
  await expectFail(book(IDS.stud, T('04', '10:00'), T('04', '14:00')), 'insufficient_classroom_minutes');     // 3h left < 4h
  const b = await book(IDS.stud, T('04', '10:00'), T('04', '13:00'));                                          // exactly the rest
  await expectFail(book(IDS.stud, T('05', '10:00'), T('05', '10:30')), 'insufficient_classroom_minutes');
  // another customer cannot take an overlapping slot (even though they would need minutes first)
  await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'offer',null,null,null,null,$2)`, [non, offer]));
  await expectFail(book(IDS.nonstud, T('03', '12:00'), T('03', '14:00')), 'slot_taken');
  const edge = await book(IDS.nonstud, T('03', '13:00'), T('03', '14:00'));                                    // back-to-back is fine
  assert.ok(edge);
  await rpc(IDS.stud, 'cancel_classroom_booking', '$1,$2', [a, 'changed plans']);
  await rpc(IDS.stud, 'cancel_classroom_booking', '$1', [a]);                                                   // idempotent
  const c = await book(IDS.nonstud, T('03', '10:00'), T('03', '12:00'));                                        // slot is free again
  assert.ok(c && b);
});

test('cancel: customer only own booking and not inside the window; staff can, with an alert unless owner', async () => {
  const id = await bookFor(IDS.admin, stud, T('06', '10:00'), T('06', '11:00'), 'front desk');
  await expectFail(rpc(IDS.nonstud, 'cancel_classroom_booking', '$1', [id]), 'booking_not_found');
  await setClock(db, T('06', '09:00'));                                                                         // 1h before start (<2h window)
  await expectFail(rpc(IDS.stud, 'cancel_classroom_booking', '$1', [id]), 'cancel_window_passed');
  await rpc(IDS.shift1, 'cancel_classroom_booking', '$1,$2', [id, 'customer called']);
  assert.equal((await q<any>(db, `select count(*)::int n from alerts where kind = 'booking_cancelled_by_staff'`))[0].n, 1);
  const id2 = await bookFor(IDS.owner, stud, T('06', '15:00'), T('06', '16:00'));
  await rpc(IDS.owner, 'cancel_classroom_booking', '$1', [id2]);
  assert.equal((await q<any>(db, `select count(*)::int n from alerts where kind = 'booking_cancelled_by_staff'`))[0].n, 1);   // ghost owner leaves no alert
  await expectFail(bookFor(IDS.stud, stud, T('07', '10:00'), T('07', '11:00')), 'forbidden');
  await setClock(db, T('01', '09:00'));
});

test('calendar: busy slots visible to customers without other people\'s names; staff see names; RLS on the table', async () => {
  const slots = (uid: string) => rpc(uid, 'classroom_calendar', '$1,$2', [T('03', '00:00'), T('05', '00:00')]).then(async () =>
    as(db, uid, () => q<any>(db, `select * from classroom_calendar($1,$2)`, [T('03', '00:00'), T('05', '00:00')])));
  const asNon = await slots(IDS.nonstud);
  assert.ok(asNon.length >= 3);
  assert.ok(asNon.every((s: any) => s.customer_name === null));
  assert.ok(asNon.some((s: any) => s.mine) && asNon.some((s: any) => !s.mine));
  const asShift = await slots(IDS.shift1);
  assert.ok(asShift.every((s: any) => typeof s.customer_name === 'string'));
  assert.ok(asShift.every((s: any) => s.starts_at && s.ends_at));
  assert.equal((await as(db, IDS.nonstud, () => q<any>(db, `select id from classroom_bookings`))).every(Boolean), true);
  assert.ok((await as(db, IDS.nonstud, () => q<any>(db, `select customer_id from classroom_bookings`))).every((r: any) => r.customer_id === non));
  await expectFail(as(db, IDS.stud, () => q(db, `insert into classroom_bookings (customer_id, starts_at, ends_at, booked_by) values ('${stud}', now(), now() + interval '1 hour', 'customer')`)), 'permission denied');
  await expectFail(as(db, null, () => q(db, `select * from classroom_calendar(now(), now())`)), 'permission denied');
});

test('concurrency: two overlapping requests fired together -> exactly one wins, the other gets slot_taken', async () => {
  await expectFail(bookFor(IDS.admin, stud, T('10', '10:00'), T('10', '11:00')), 'insufficient_classroom_minutes');   // pack (7 days) expired before that day
  const r = await Promise.allSettled([bookFor(IDS.admin, stud, T('07', '10:00'), T('07', '11:00')), bookFor(IDS.admin, non, T('07', '10:30'), T('07', '11:30'))]);
  const won = r.filter((x) => x.status === 'fulfilled'), lost = r.filter((x): x is PromiseRejectedResult => x.status === 'rejected');
  assert.equal(won.length, 1, JSON.stringify(r.map((x) => (x as any).reason?.message)));
  assert.match(String(lost[0]?.reason?.message ?? lost[0]?.reason), /slot_taken/);
  assert.equal((await q<any>(db, `select count(*)::int n from classroom_bookings where starts_at >= '${T('07', '00:00')}' and status = 'booked'`))[0].n, 1);
});

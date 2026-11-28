import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, asService, q, expectFail, IDS } from './harness';

let db: PGlite;
let studentId: string, nonStudentId: string;

before(async () => {
  db = await freshDb();
  await seedPeople(db);
  await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);   // these tests are about money, not hours (see hours.test.ts)
  studentId = (await q(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  nonStudentId = (await q(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
});

let dayCounter = 0;
const nextDay = () => new Date(Date.UTC(2026, 10, 10 + dayCounter++)).toISOString().slice(0, 10);
const at = (day: string, hhmm: string) => `${day}T${hhmm}:00+02:00`;

/** Customer opens at `from`, closes at `to`. Returns the close_session JSON. */
async function visit(uid: string, custId: string, space: string, day: string, from: string, to: string) {
  await setClock(db, at(day, from));
  const id = await as(db, uid, async () => (await q(db, 'select open_session($1,$2) as id', [custId, space]))[0].id);
  await setClock(db, at(day, to));
  return as(db, uid, async () => (await q(db, 'select close_session($1) as r', [id]))[0].r);
}

const amount = (r: any) => Number(r.amount);

test('floor1 student: 15 EGP/h, capped at 60 (hits cap from 4h, flat all day)', async () => {
  const day = nextDay();
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', day, '09:00', '10:00')), 15);
  const d2 = nextDay();
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', d2, '09:00', '11:00')), 30);
  const d3 = nextDay();
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', d3, '09:00', '13:00')), 60);
  const d4 = nextDay();
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', d4, '09:00', '14:00')), 60);
  const d5 = nextDay();
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', d5, '09:00', '23:00')), 60);
});

test('floor1 non-student: 20 EGP/h, capped at 80', async () => {
  assert.equal(amount(await visit(IDS.nonstud, nonStudentId, 'floor1', nextDay(), '09:00', '12:00')), 60);
  assert.equal(amount(await visit(IDS.nonstud, nonStudentId, 'floor1', nextDay(), '09:00', '14:00')), 80);
  assert.equal(amount(await visit(IDS.nonstud, nonStudentId, 'floor1', nextDay(), '09:00', '23:00')), 80);
});

test('floor2 student: 20 EGP/h, capped at 100 ; non-student: 25 EGP/h, no cap', async () => {
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor2', nextDay(), '09:00', '11:00')), 40);
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor2', nextDay(), '09:00', '14:00')), 100);
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor2', nextDay(), '09:00', '23:00')), 100);
  assert.equal(amount(await visit(IDS.nonstud, nonStudentId, 'floor2', nextDay(), '09:00', '13:00')), 100);
  assert.equal(amount(await visit(IDS.nonstud, nonStudentId, 'floor2', nextDay(), '09:00', '17:00')), 200);
});

test('special rooms: 100 / 120 / 180 per hour, same for everyone', async () => {
  assert.equal(amount(await visit(IDS.stud, studentId, 'room_small', nextDay(), '10:00', '12:00')), 200);
  assert.equal(amount(await visit(IDS.nonstud, nonStudentId, 'room_medium', nextDay(), '10:00', '11:30')), 180);
  assert.equal(amount(await visit(IDS.stud, studentId, 'room_large', nextDay(), '10:00', '11:00')), 180);
});

test('rounding: billed up to the next 15 minutes', async () => {
  const r = await visit(IDS.stud, studentId, 'floor1', nextDay(), '09:00', '10:01'); // 61 min -> 75 min
  assert.equal(r.billed_minutes, 75);
  assert.equal(amount(r), 18.75);
});

test('day cap is per DAY across several visits (not per visit)', async () => {
  const day = nextDay();
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', day, '09:00', '12:00')), 45);
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', day, '14:00', '17:00')), 15); // 60 total
  assert.equal(amount(await visit(IDS.stud, studentId, 'floor1', day, '18:00', '20:00')), 0);  // already capped
});

test('full-day pass: student floor1 = 60, floor2 = 100; non-student floor2 has none', async () => {
  const day = nextDay();
  await setClock(db, at(day, '08:30'));
  const intent = await as(db, IDS.stud, async () =>
    (await q(db, `select create_payment_intent($1,'day_pass',null,null,'floor1') as r`, [studentId]))[0].r);
  assert.equal(Number(intent.amount), 60);

  await expectFail(
    as(db, IDS.nonstud, () => q(db, `select create_payment_intent($1,'day_pass',null,null,'floor2')`, [nonStudentId])),
    'no_day_pass_for_this_space');

  const i2 = await as(db, IDS.stud, async () =>
    (await q(db, `select create_payment_intent($1,'day_pass',null,null,'floor2') as r`, [studentId]))[0].r);
  assert.equal(Number(i2.amount), 100);

  // pay online through the webhook path, then the whole day is free
  await asService(db, async () => {
    await q(db, `select attach_provider_ref($1,'PM-1')`, [intent.payment_id]);
    const res = await q(db, `select confirm_online_payment('PM-1', 60, true) as r`);
    assert.equal(res[0].r, 'paid');
  });
  const r = await visit(IDS.stud, studentId, 'floor1', day, '09:00', '20:00');
  assert.equal(amount(r), 0);
  assert.equal(r.day_pass, true);
  await expectFail(
    as(db, IDS.stud, () => q(db, `select create_payment_intent($1,'day_pass',null,null,'floor1')`, [studentId])),
    'day_pass_already_bought');
});

test('prepaid hours: buy 2h, sit 3h -> pack covers 2h, 1h billed at normal rate', async () => {
  const day = nextDay();
  await setClock(db, at(day, '08:00'));
  const intent = await as(db, IDS.nonstud, async () =>
    (await q(db, `select create_payment_intent($1,'hours',null,null,'floor1',2) as r`, [nonStudentId]))[0].r);
  assert.equal(Number(intent.amount), 40);
  await asService(db, async () => {
    await q(db, `select attach_provider_ref($1,'PM-2')`, [intent.payment_id]);
    await q(db, `select confirm_online_payment('PM-2', 40, true)`);
  });
  const r = await visit(IDS.nonstud, nonStudentId, 'floor1', day, '09:00', '12:00');
  assert.equal(r.covered_by_pack, 120);
  assert.equal(amount(r), 20);
  const packs = await q(db, `select minutes_left from hour_packs where customer_id = $1 order by created_at desc limit 1`, [nonStudentId]);
  assert.equal(packs[0].minutes_left, 0);
});

test('buying many hours never costs more than the day cap', async () => {
  await setClock(db, at(nextDay(), '08:00'));
  const r = await as(db, IDS.stud, async () =>
    (await q(db, `select create_payment_intent($1,'hours',null,null,'floor1',8) as r`, [studentId]))[0].r);
  assert.equal(Number(r.amount), 60);
});

test('classroom: needs an offer; weekly offer unlocks it and expires', async () => {
  const day = nextDay();
  await setClock(db, at(day, '08:00'));
  const offerId = (await q(db, `insert into offers (name, period, space_code, minutes, price, valid_days)
                                values ('Weekly 10h', 'weekly', 'classroom', 600, 150, 7) returning id`))[0].id;
  await expectFail(
    as(db, IDS.stud, () => q(db, `select open_session($1,'classroom')`, [studentId])), 'classroom_requires_offer');

  const intent = await as(db, IDS.stud, async () =>
    (await q(db, `select create_payment_intent($1,'offer',null,null,null,null,$2) as r`, [studentId, offerId]))[0].r);
  assert.equal(Number(intent.amount), 150);
  await asService(db, async () => {
    await q(db, `select attach_provider_ref($1,'PM-3')`, [intent.payment_id]);
    await q(db, `select confirm_online_payment('PM-3', 150, true)`);
  });
  const r = await visit(IDS.stud, studentId, 'classroom', day, '09:00', '12:00');
  assert.equal(r.covered_by_pack, 180);
  assert.equal(amount(r), 0);

  // 8 days later the pack has expired
  await setClock(db, at('2026-12-20', '09:00'));
  await expectFail(
    as(db, IDS.stud, () => q(db, `select open_session($1,'classroom')`, [studentId])), 'classroom_requires_offer');
});

test('one active session per customer; unconfirmed email cannot open', async () => {
  const day = nextDay();
  await setClock(db, at(day, '09:00'));
  await as(db, IDS.stud, () => q(db, `select open_session($1,'floor1')`, [studentId]));
  await expectFail(as(db, IDS.stud, () => q(db, `select open_session($1,'floor2')`, [studentId])),
                   'customer_already_has_active_session');
  await as(db, IDS.stud, async () => {
    const s = await q(db, `select id from sessions where customer_id = $1 and status = 'active'`, [studentId]);
    await q(db, `select close_session($1)`, [s[0].id]);
  });
  await db.exec(`update customers set email_confirmed = false where id = '${nonStudentId}'`);
  await expectFail(as(db, IDS.nonstud, () => q(db, `select open_session($1,'floor1')`, [nonStudentId])), 'email_not_confirmed');
  await db.exec(`update customers set email_confirmed = true where id = '${nonStudentId}'`);
});

test('customer cannot act on someone else\'s account', async () => {
  await setClock(db, at(nextDay(), '09:00'));
  await expectFail(as(db, IDS.stud, () => q(db, `select open_session($1,'floor1')`, [nonStudentId])), 'forbidden');
});

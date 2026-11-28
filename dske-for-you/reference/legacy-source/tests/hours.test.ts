// Working hours: every day 08:30–23:00 (Cairo), Fridays 16:00–23:00. Boundaries are tested to the minute.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, asService, q, expectFail, IDS } from './harness';

let db: PGlite; let cid = '';
const THU = '2026-12-17', FRI = '2026-12-18', SAT = '2026-12-19';
const at = (day: string, hhmm: string) => `${day}T${hhmm}:00+02:00`;
const rpc = (uid: string, sql: string, p: unknown[] = []) => as(db, uid, () => q<any>(db, sql, p));
const clock = (day: string, hhmm: string) => setClock(db, at(day, hhmm));
const tryOpen = async (uid: string, day: string, hhmm: string) => {
  await clock(day, hhmm); const id = (await rpc(uid, `select open_session($1,'floor1') id`, [cid]))[0].id; await rpc(IDS.admin, `select close_session($1)`, [id]); return id;
};
before(async () => {
  db = await freshDb(); await seedPeople(db);
  cid = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  await clock(THU, '08:00'); await rpc(IDS.shift1, `select start_shift(100)`);
});

test('the schedule is exactly what the owner asked for', async () => {
  const rows = await q<any>(db, `select dow, opens::text o, closes::text c from business_hours order by dow`);
  assert.equal(rows.length, 7);
  for (const r of rows) assert.deepEqual([r.o, r.c], r.dow === 5 ? ['16:00:00', '23:00:00'] : ['08:30:00', '23:00:00'], `dow ${r.dow}`);
  assert.equal((await as(db, null, () => q<any>(db, `select count(*)::int n from business_hours`)))[0].n, 7, 'anyone may read the hours');
});

test('weekdays: 08:29 refused, 08:30 accepted, 22:59 accepted, 23:00 refused (shift staff and self-service alike)', async () => {
  await clock(THU, '08:29'); await expectFail(rpc(IDS.shift1, `select open_session($1,'floor1')`, [cid]), 'outside_hours');
  await expectFail(rpc(IDS.stud, `select open_session($1,'floor1')`, [cid]), 'outside_hours');
  await tryOpen(IDS.shift1, THU, '08:30'); await tryOpen(IDS.stud, THU, '22:59');
  await clock(THU, '23:00'); await expectFail(rpc(IDS.shift1, `select open_session($1,'floor1')`, [cid]), 'outside_hours');
  await clock(THU, '23:45'); await expectFail(rpc(IDS.stud, `select open_session($1,'floor1')`, [cid]), 'outside_hours');
});

test('Friday: closed all morning, opens at 16:00 sharp; Saturday is a normal day again', async () => {
  for (const t of ['00:30', '08:30', '12:00', '15:59']) { await clock(FRI, t); await expectFail(rpc(IDS.shift1, `select open_session($1,'floor1')`, [cid]), 'outside_hours'); }
  await tryOpen(IDS.shift1, FRI, '16:00'); await tryOpen(IDS.stud, FRI, '22:59');
  await clock(FRI, '23:00'); await expectFail(rpc(IDS.shift1, `select open_session($1,'floor1')`, [cid]), 'outside_hours');
  await tryOpen(IDS.shift1, SAT, '08:30');
});

test('admin/owner may open outside the hours (emergency / late guest); nobody else', async () => {
  await clock(FRI, '10:00');
  const id = (await rpc(IDS.admin, `select open_session($1,'floor1') id`, [cid]))[0].id; await rpc(IDS.admin, `select close_session($1)`, [id]);
  const id2 = (await rpc(IDS.owner, `select open_session($1,'floor1') id`, [cid]))[0].id; await rpc(IDS.owner, `select close_session($1)`, [id2]);
});

test('set_business_hours: admin only; validates; a NULL day is closed all day; changes apply immediately', async () => {
  await expectFail(rpc(IDS.shift1, `select set_business_hours(1,'09:00','22:00')`), 'forbidden');
  await expectFail(rpc(IDS.admin, `select set_business_hours(9,'09:00','22:00')`), 'invalid_day');
  await expectFail(rpc(IDS.admin, `select set_business_hours(1,'22:00','09:00')`), 'invalid_hours');
  await expectFail(rpc(IDS.admin, `select set_business_hours(1,'09:00',null)`), 'invalid_hours');
  await rpc(IDS.admin, `select set_business_hours(6, null, null)`);                                         // Saturday closed
  await clock(SAT, '12:00'); await expectFail(rpc(IDS.shift1, `select open_session($1,'floor1')`, [cid]), 'outside_hours');
  await rpc(IDS.admin, `select set_business_hours(6,'08:30','23:00')`);
  await tryOpen(IDS.shift1, SAT, '12:00');
});

test('business_status tells the app whether the place is open and when it closes', async () => {
  await clock(THU, '12:00'); const o = (await rpc(IDS.stud, `select business_status() s`))[0].s;
  assert.equal(o.open, true); assert.equal(new Date(o.closing_at).toISOString(), '2026-12-17T21:00:00.000Z');
  await clock(FRI, '12:00'); const c = (await rpc(IDS.stud, `select business_status() s`))[0].s; assert.equal(c.open, false); assert.equal(c.closing_at ?? null, null);
});

test('closing time: a forgotten session is ended AT 23:00 and billed only until then; before closing the sweeper leaves it alone', async () => {
  await clock(THU, '20:00'); const id = (await rpc(IDS.shift1, `select open_session($1,'floor1') id`, [cid]))[0].id;
  await clock(THU, '22:59'); assert.equal((await asService(db, () => q<any>(db, `select auto_close_stale_sessions() n`)))[0].n, 0);
  await clock(THU, '23:20'); assert.equal((await asService(db, () => q<any>(db, `select auto_close_stale_sessions() n`)))[0].n, 1);
  const s = (await q<any>(db, `select status, closed_at, billed_minutes, amount::float8 amount from sessions where id = '${id}'`))[0];
  assert.equal(s.status, 'closed'); assert.equal(new Date(s.closed_at).toISOString(), '2026-12-17T21:00:00.000Z'); assert.equal(s.billed_minutes, 180); assert.equal(s.amount, 45);
});

test('the 12-hour safety net still wins when it is earlier than closing (opened 08:30 -> ended 20:30, capped day price)', async () => {
  await clock(SAT, '08:30'); const id = (await rpc(IDS.shift1, `select open_session($1,'floor1') id`, [cid]))[0].id;
  await clock(SAT, '20:31'); await asService(db, () => q(db, `select auto_close_stale_sessions()`));
  const s = (await q<any>(db, `select closed_at, billed_minutes from sessions where id = '${id}'`))[0];
  assert.equal(new Date(s.closed_at).toISOString(), '2026-12-19T18:30:00.000Z'); assert.equal(s.billed_minutes, 720);
});

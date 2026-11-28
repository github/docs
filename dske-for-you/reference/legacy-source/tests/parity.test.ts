import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, q } from './harness';
import { DEFAULT_RULES, priceFor, roundMinutes, dayPassPrice, liveEstimate } from '../packages/pricing-engine/src';

test('TS pricing engine == SQL app.price_for for every rule x minute x already-charged combination', async () => {
  const db = await freshDb();
  const rows = await q<any>(db, `
    select r.space_code, t.ct::text as ct, m, a, app.price_for(r.space_code, t.ct, m, a)::float8 as sql_price
      from pricing_rules r
      cross join lateral (select unnest(case when r.customer_type is null then array['student','non_student']::customer_type[]
                                             else array[r.customer_type] end) as ct) t
      cross join generate_series(15, 900, 15) m
      cross join unnest(array[0, 15, 40, 59.99, 100]) a`);
  // 4 typed rules + 3 generic room rules x 2 customer types = 10 combos; 60 minute steps; 5 "already charged" values
  assert.equal(rows.length, 10 * 60 * 5);
  for (const r of rows) {
    const ts = priceFor(DEFAULT_RULES, r.space_code, r.ct, r.m, Number(r.a));
    assert.equal(ts, r.sql_price, `${r.space_code}/${r.ct}/${r.m}min/already ${r.a}: ts=${ts} sql=${r.sql_price}`);
  }
});

test('TS roundMinutes == SQL app.round_minutes', async () => {
  const db = await freshDb();
  const rows = await q<any>(db, `select m::float8 as m, app.round_minutes(m) as r from generate_series(0, 900, 0.5) m`);
  for (const r of rows) assert.equal(roundMinutes(r.m), r.r, `minutes=${r.m}`);
});

test('day pass prices + live estimate behave like the server', () => {
  assert.equal(dayPassPrice(DEFAULT_RULES, 'floor1', 'student'), 60);
  assert.equal(dayPassPrice(DEFAULT_RULES, 'floor1', 'non_student'), 80);
  assert.equal(dayPassPrice(DEFAULT_RULES, 'floor2', 'student'), 100);
  assert.equal(dayPassPrice(DEFAULT_RULES, 'floor2', 'non_student'), null);
  const t0 = new Date('2026-11-20T09:00:00+02:00');
  assert.deepEqual(liveEstimate(DEFAULT_RULES, 'floor1', 'student', t0, new Date('2026-11-20T10:01:00+02:00')), { billedMinutes: 75, amount: 18.75 });
  assert.equal(liveEstimate(DEFAULT_RULES, 'floor1', 'student', t0, new Date('2026-11-20T20:00:00+02:00')).amount, 60);
  assert.equal(liveEstimate(DEFAULT_RULES, 'floor1', 'student', t0, new Date('2026-11-20T12:00:00+02:00'), 0, 180).amount, 0);
  assert.equal(liveEstimate(DEFAULT_RULES, 'floor1', 'student', t0, new Date('2026-11-20T12:00:00+02:00'), 0, 0, true).amount, 0);
});

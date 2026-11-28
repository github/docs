// Property tests: thousands of seeded-random cases, TS engine vs the real SQL function, plus invariants any price list must obey.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, q } from './harness';
import { DEFAULT_RULES, priceFor, roundMinutes } from '../packages/pricing-engine/src';

function prng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SPACES = ['floor1', 'floor2', 'room_small', 'room_medium', 'room_large'];
const TYPES = ['student', 'non_student'] as const;

test('TS == SQL for 4000 random (space, type, minutes, already-charged) cases, including fractional money', async () => {
  const db = await freshDb();
  const rnd = prng(20261110); const cases: [string, (typeof TYPES)[number], number, number][] = [];
  for (let i = 0; i < 4000; i++) cases.push([SPACES[Math.floor(rnd() * SPACES.length)]!, TYPES[Math.floor(rnd() * 2)]!, 15 * (1 + Math.floor(rnd() * 80)), Math.round(rnd() * 12000) / 100]);
  const values = cases.map(([s, t, m, a], i) => `(${i}, '${s}', '${t}'::customer_type, ${m}, ${a})`).join(',');
  const rows = await q<any>(db, `select i, app.price_for(s, t, m, a)::float8 p from (values ${values}) v(i, s, t, m, a)`);
  assert.equal(rows.length, cases.length);
  for (const r of rows) { const [s, t, m, a] = cases[r.i]!; assert.equal(priceFor(DEFAULT_RULES, s, t, m, a), r.p, `${s}/${t}/${m}min/already ${a}`); }
});

test('invariants: never negative, never above the remaining cap, monotonic in time, students never pay more than non-students', () => {
  const rnd = prng(7);
  for (let i = 0; i < 5000; i++) {
    const space = SPACES[Math.floor(rnd() * SPACES.length)]!; const m = 15 * (1 + Math.floor(rnd() * 80)); const a = Math.round(rnd() * 15000) / 100;
    const st = priceFor(DEFAULT_RULES, space, 'student', m, a), ns = priceFor(DEFAULT_RULES, space, 'non_student', m, a);
    assert.ok(st >= 0 && ns >= 0, 'never negative');
    assert.ok(st <= ns, `${space}: student ${st} > non-student ${ns}`);
    assert.ok(priceFor(DEFAULT_RULES, space, 'student', m + 15, a) >= st, 'more time never costs less');
    assert.ok(priceFor(DEFAULT_RULES, space, 'student', m, a + 10) <= st, 'more already paid never raises the bill');
    assert.equal(Math.round(st * 100) / 100, st, 'whole piasters only');
  }
  for (const [space, type, cap] of [['floor1', 'student', 60], ['floor1', 'non_student', 80]] as const) assert.equal(priceFor(DEFAULT_RULES, space, type, 15 * 60, 0), cap, 'day cap holds');
});

test('roundMinutes: always a multiple of 15, never rounds down, never adds a full extra block', () => {
  const rnd = prng(99);
  for (let i = 0; i < 5000; i++) { const m = rnd() * 900; const r = roundMinutes(m); assert.equal(r % 15, 0); assert.ok(r >= m && r - m < 15, `${m} -> ${r}`); }
  assert.equal(roundMinutes(0), 0);
});

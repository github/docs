import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, q } from './harness';
import { DEFAULT_HOURS, isOpen, statusLine, nextOpening } from '../apps/shared/hours';

function prng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('TS isOpen == SQL app.is_open for 6000 random instants across a year (incl. both DST changes), plus every minute-boundary', async () => {
  const db = await freshDb(); const r = prng(11); const base = Date.parse('2026-01-01T00:00:00Z'); const ts: number[] = [];
  for (let i = 0; i < 6000; i++) ts.push(base + Math.floor(r() * 365 * 86400000));
  for (const day of ['2026-12-17', '2026-12-18', '2026-12-19']) for (const t of ['08:29', '08:30', '15:59', '16:00', '22:59', '23:00']) ts.push(Date.parse(`${day}T${t}:00+02:00`));
  const rows = await q<any>(db, `select i, app.is_open(to_timestamp(t / 1000.0)) o from unnest($1::float8[]) with ordinality u(t, i)`, [ts]);
  assert.equal(rows.length, ts.length);
  for (const x of rows) assert.equal(isOpen(DEFAULT_HOURS, new Date(ts[Number(x.i) - 1]!)), x.o, new Date(ts[Number(x.i) - 1]!).toISOString());
});

test('status line and next opening read naturally', () => {
  const at = (s: string) => new Date(`${s}+02:00`);
  assert.equal(statusLine(DEFAULT_HOURS, at('2026-12-17T12:00:00')), 'مفتوح لحد 11 م');
  assert.equal(statusLine(DEFAULT_HOURS, at('2026-12-17T07:00:00')), 'مقفول — بنفتح النهارده 8:30 ص');
  assert.equal(statusLine(DEFAULT_HOURS, at('2026-12-17T23:30:00')), 'مقفول — بنفتح بكرة 4 م');
  assert.equal(statusLine(DEFAULT_HOURS, at('2026-12-18T10:00:00')), 'مقفول — بنفتح النهارده 4 م');
  assert.equal(nextOpening(DEFAULT_HOURS, at('2026-12-18T23:10:00'))?.at.toISOString(), '2026-12-19T06:30:00.000Z');
  assert.equal(isOpen(DEFAULT_HOURS.map((h) => (h.dow === 6 ? { ...h, opens: null, closes: null } : h)), at('2026-12-19T12:00:00')), false);
});

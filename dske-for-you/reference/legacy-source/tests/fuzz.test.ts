// Seeded fuzzing of the pure helpers that touch untrusted input (phone numbers, CSV export, e-mail masking).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEgPhone, maskEmail } from '../supabase/functions/_shared/phone';
import { toCsv, csvCell } from '../apps/staff-app/src/csv';

function prng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ALPHABET = '0123456789٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹+-() .\t\n,"\'=@abcXYZ‮\u0000😀';
const rndString = (r: () => number, max: number) => Array.from({ length: Math.floor(r() * max) }, () => ALPHABET[Math.floor(r() * ALPHABET.length)]).join('');
const WEIRD: unknown[] = [null, undefined, 0, NaN, {}, [], true, Symbol.iterator, () => 1, 12345678901, ''];

test('phone: never throws; result is null or canonical 01[0125]xxxxxxxx; idempotent', () => {
  const r = prng(1);
  for (const w of WEIRD) assert.equal(normalizeEgPhone(w), null);
  for (let i = 0; i < 20000; i++) {
    const out = normalizeEgPhone(rndString(r, 24));
    if (out !== null) { assert.match(out, /^01[0125][0-9]{8}$/); assert.equal(normalizeEgPhone(out), out); }
  }
});

test('phone: every common way of writing the same valid number gives the same canonical value', () => {
  const r = prng(2);
  for (let i = 0; i < 3000; i++) {
    const body = String(Math.floor(r() * 1e8)).padStart(8, '0'); const prefix = ['10', '11', '12', '15'][Math.floor(r() * 4)]!;
    const local = `0${prefix}${body}`; const sub = `${prefix}${body}`;
    const arabic = (s: string) => s.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);
    for (const v of [local, `+20${sub}`, `20${sub}`, `0020${sub}`, sub, `${local.slice(0, 4)} ${local.slice(4, 7)}-${local.slice(7)}`, arabic(local), ` ${local} `]) assert.equal(normalizeEgPhone(v), local, v);
  }
});

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\r') { /* part of CRLF */ } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  return rows;
}

test('csv: random cells round-trip through a strict RFC-4180 parser; formula starters are neutralised; BOM + CRLF present', () => {
  const r = prng(3);
  for (let n = 0; n < 400; n++) {
    const cols = 1 + Math.floor(r() * 5); const headers = Array.from({ length: cols }, (_, i) => `h${i}`);
    const rows = Array.from({ length: 1 + Math.floor(r() * 6) }, () => Array.from({ length: cols }, () => (r() < 0.1 ? null : rndString(r, 14))));
    const csv = toCsv(headers, rows);
    assert.ok(csv.startsWith('﻿') && csv.endsWith('\r\n'));
    const parsed = parseCsv(csv.slice(1));
    assert.equal(parsed.length, rows.length + 1);
    rows.forEach((row, i) => row.forEach((v, j) => {
      const got = parsed[i + 1]![j]!; const want = v == null ? '' : /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
      assert.equal(got.replace(/\r\n/g, '\n'), want.replace(/\r\n/g, '\n').replace(/\r/g, ''), JSON.stringify(v));
      assert.ok(!/^[=+\-@]/.test(got), `formula starter survived: ${JSON.stringify(got)}`);
    }));
  }
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
});

test('maskEmail: never throws, never shows more than the first two characters of the local part', () => {
  const r = prng(4);
  for (let i = 0; i < 5000; i++) {
    const email = `${rndString(r, 12)}@${rndString(r, 8)}`; const m = maskEmail(email);
    const local = email.split('@')[0] ?? '';
    assert.ok(m.startsWith(local.slice(0, 2)));
    assert.match(m.slice(Math.min(2, local.length), m.lastIndexOf('@')), /^\*+$/, m);
  }
});

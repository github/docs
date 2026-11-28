// Guards the de-duplication of the two PWAs: shared assets stay shared, and no app re-copies them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const APPS = ['customer-pwa', 'staff-app'] as const;
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const strip = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');
// Splits CSS into top-level rules (handles @media blocks) and normalises whitespace.
function rules(css: string): string[] {
  const out: string[] = []; let depth = 0; let cur = '';
  for (const ch of strip(css)) {
    cur += ch;
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) { out.push(cur.replace(/\s+/g, ' ').trim()); cur = ''; }
  }
  return out;
}

test('service worker and offline shell live once in apps/shared, never per app', () => {
  for (const f of ['sw.template.js', 'offline.html', 'offline.js']) assert.ok(existsSync(join(ROOT, 'apps/shared', f)), `apps/shared/${f}`);
  for (const app of APPS) for (const f of ['sw.js', 'offline.html', 'offline.js']) assert.ok(!existsSync(join(ROOT, 'apps', app, f)), `apps/${app}/${f} must not be copied back`);
});

test('the service-worker template has exactly one cache-name placeholder, and the build names every app', () => {
  const tpl = read('apps/shared/sw.template.js');
  assert.equal(tpl.split('__CACHE_NAME__').length - 1, 1);
  const build = read('scripts/build-pwa.mjs');
  for (const app of APPS) assert.match(build, new RegExp(`'${app}': '[a-z-]+-v\\d+'`), `CACHE_NAMES entry for ${app}`);
});

test('no CSS rule is duplicated between base.css and an app stylesheet, or between the two apps', () => {
  const base = new Set(rules(read('apps/shared/base.css')));
  const [a, b] = APPS.map((app) => rules(read(`apps/${app}/styles.css`)));
  assert.ok(base.size > 0 && a && b);
  for (const [i, own] of [a, b].entries()) for (const r of own) assert.ok(!base.has(r), `${APPS[i]} repeats a base rule: ${r.slice(0, 70)}`);
  const inA = new Set(a);
  for (const r of b!) assert.ok(!inA.has(r), `both apps define the same rule (move it to base.css): ${r.slice(0, 70)}`);
});

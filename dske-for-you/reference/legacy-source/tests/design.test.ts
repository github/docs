// Design-system guard: WCAG 2.2 AA contrast for every text/background pair in BOTH themes, token parity between the explicit
// and the automatic light theme, self-hosted fonts present, and no hard-coded colours leaking back into the app code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = join(__dirname, '..');
const css = readFileSync(join(ROOT, 'apps/shared/theme.css'), 'utf8');

function block(start: string): Record<string, string> {
  const i = css.indexOf(start); assert.ok(i >= 0, `missing ${start}`);
  const body = css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}
const dark = block(':root {'), light = block(':root[data-theme="light"] {');
const autoLight = (() => { const i = css.indexOf('@media (prefers-color-scheme: light)'); const j = css.indexOf(':root:not([data-theme="dark"]) {', i); const body = css.slice(css.indexOf('{', j) + 1, css.indexOf('}', j)); return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()])); })();

const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

// [foreground, background, minimum ratio]: 4.5 for text, 3 for large text / UI components
const PAIRS: [string, string, number][] = [
  ['text', 'bg', 7], ['text', 'surface', 7], ['text', 'surface-2', 7],
  ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['muted', 'surface-2', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'surface', 4.5], ['accent', 'surface-2', 4.5],
  ['brand-ink', 'brand', 4.5], ['brand-ink', 'brand-hi', 4.5],
  ['danger', 'bg', 4.5], ['danger', 'surface', 4.5], ['danger', 'err-bg', 4.5],
  ['ok', 'ok-bg', 4.5], ['ok', 'surface', 4.5], ['accent', 'warn-bg', 4.5],
  ['brand', 'bg', 3], ['line', 'bg', 1.1], ['accent', 'line', 4.5],
];
for (const [name, t] of [['dark', dark], ['light', light]] as const) {
  test(`design: ${name} theme meets WCAG AA contrast on every text/background pair`, () => {
    for (const [fg, bg, min] of PAIRS) {
      const f = t[fg], b = t[bg]; assert.ok(f && b && /^#[0-9a-f]{6}$/i.test(f) && /^#[0-9a-f]{6}$/i.test(b), `${fg}/${bg} must be hex tokens`);
      const r = ratio(f, b); assert.ok(r >= min, `${name}: ${fg} ${f} on ${bg} ${b} = ${r.toFixed(2)} < ${min}`);
    }
  });
}
test('design: danger button text is readable in both themes (dark ink on light-red / white on dark-red)', () => {
  assert.ok(ratio('#1a0705', dark.danger!) >= 4.5); assert.ok(ratio('#ffffff', light.danger!) >= 4.5);
  assert.ok(ratio('#1a0705', dark.danger!) >= 4.5 && ratio('#ffffff', light.danger!) >= 4.5);
});
test('design: automatic light theme (device preference) has exactly the same tokens as the explicit light theme', () => {
  for (const k of Object.keys(light)) assert.equal(autoLight[k], light[k], `--${k}`);
});
test('design: fonts are self-hosted (CSP font-src self) and every @font-face file ships in the build', () => {
  const files = [...css.matchAll(/url\("(fonts\/[^"]+)"\)/g)].map((m) => m[1]!);
  assert.ok(files.length >= 7);
  const dir = join(ROOT, 'node_modules/@fontsource/ibm-plex-sans-arabic/files');
  for (const f of files) assert.ok(existsSync(join(dir, f.replace('fonts/', ''))), f);
  assert.ok(!/https?:\/\//.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'no external URLs in the theme');
});
test('design: app code carries no hard-coded colours or inline styles (theme tokens only; CSP forbids inline styles anyway)', () => {
  for (const app of ['customer-pwa', 'staff-app']) {
    for (const f of readdirSync(join(ROOT, 'apps', app, 'src')).filter((n) => n.endsWith('.ts') && n !== 'mock-api.ts')) {
      const src = readFileSync(join(ROOT, 'apps', app, 'src', f), 'utf8');
      assert.ok(!/style="/.test(src), `${app}/${f}: inline style`);
      assert.ok(!/(?<![&\w])#[0-9a-fA-F]{6}\b(?!;)/.test(src.replace(/&#\d+;/g, '')), `${app}/${f}: hard-coded colour`);
    }
  }
});

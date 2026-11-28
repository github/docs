import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { DEFAULT_RULES } from '../packages/pricing-engine/src';

const { chromium } = require('playwright');
const ROOT = join(__dirname, '..'); let OUT = ''; let server: Server, base = '', browser: any;
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const build = (env: Record<string, string>, out: string) => execFileSync('npx', ['tsx', 'scripts/build-landing.ts'], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, ...env, OUT: out } });

before(async () => {
  OUT = join(mkdtempSync(join(tmpdir(), 'landing-')), 'dist');
  build({ VENUE_NAME: 'ORCA <Space>', APP_URL: 'https://app.example.org/', CONTACT_PHONE: '+20 101 234 5678' }, OUT);
  const csp = /Content-Security-Policy: (.*)/.exec(readFileSync(join(OUT, '_headers'), 'utf8'))![1]!;
  server = createServer((req, res) => {
    const p = join(OUT, (req.url ?? '/').split('?')[0] === '/' ? 'index.html' : (req.url ?? '/').split('?')[0]!);
    if (!p.startsWith(OUT) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream', 'content-security-policy': csp }).end(readFileSync(p));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${(server.address() as any).port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

test('landing: every price and every opening hour comes from the system data; zero JavaScript; venue name is escaped', () => {
  const html = readFileSync(join(OUT, 'index.html'), 'utf8');
  assert.ok(!/<script/i.test(html)); assert.ok(html.includes('<bdi>ORCA &lt;Space&gt;</bdi>') && !html.includes('<Space>'));
  for (const r of DEFAULT_RULES) assert.ok(html.includes(`${r.hourlyRate} ج`), `price ${r.hourlyRate}`);
  assert.ok(html.includes('4 م – 11 م') && html.includes('8:30 ص – 11 م'), 'Friday 4–11 pm and 8:30 am–11 pm');
  assert.match(html, /href="https:\/\/app\.example\.org\/"/); assert.match(html, /wa\.me\/201012345678/);
});

test('landing: strict CSP headers; no external resources at all', () => {
  const h = readFileSync(join(OUT, '_headers'), 'utf8');
  assert.match(h, /default-src 'none'/); assert.match(h, /frame-ancestors 'none'/); assert.ok(!/unsafe-|\*/.test(h.replace('/*', '')));
  const html = readFileSync(join(OUT, 'index.html'), 'utf8'); const css = readFileSync(join(OUT, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/(src|href)="https?:\/\/(?!app\.example\.org|wa\.me)/.test(html)); assert.ok(!/https?:\/\//.test(css));
});

test('landing: bad configuration fails the build instead of shipping a broken page', () => {
  assert.throws(() => build({ APP_URL: 'javascript:alert(1)' }, join(tmpdir(), 'landing-bad1')));
  assert.throws(() => build({ CONTACT_PHONE: '123' }, join(tmpdir(), 'landing-bad2')));
});

for (const [name, scheme, width] of [['phone dark', 'dark', 360], ['phone light', 'light', 360], ['desktop', 'light', 1280]] as const) {
  test(`landing renders on ${name}: Arabic RTL, no overflow, no CSP violations, CTA reachable`, async () => {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, locale: 'ar-EG' }); const page = await ctx.newPage();
    const bad: string[] = []; page.on('console', (m: any) => { if (m.type() === 'error') bad.push(m.text()); }); page.on('pageerror', (e: Error) => bad.push(e.message));
    await page.goto(base); await page.waitForSelector('#prices');
    assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).fontFamily.includes('Plex Arabic')), true);
    assert.equal(await page.locator('a.cta').first().isVisible(), true);
    assert.equal(await page.locator('#prices tbody tr').count(), 5); assert.equal(await page.locator('#hours tbody tr').count(), 7);
    if (process.env.SHOTS_DIR) await page.screenshot({ path: join(process.env.SHOTS_DIR, `landing-${name.replace(' ', '-')}.png`), fullPage: true });
    assert.deepEqual(bad, []); await ctx.close();
  });
}

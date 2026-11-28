import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { chromium } = require('playwright');

const ROOT = join(__dirname, '..');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const tmp = mkdtempSync(join(tmpdir(), 'csp-'));
const dirs = { 'customer-pwa': join(tmp, 'customer'), 'staff-app': join(tmp, 'staff') };
let browser: any; const servers: Server[] = [];

before(async () => {
  for (const [app, out] of Object.entries(dirs)) execFileSync('node', ['scripts/build-pwa.mjs', `--app=${app}`, '--mock', `--out=${out}`], { cwd: ROOT, stdio: 'pipe' });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); servers.forEach((s) => s.close()); });

const headersOf = (dir: string) => Object.fromEntries(readFileSync(join(dir, '_headers'), 'utf8').split('\n').filter((l) => /^\s+[\w-]+:/.test(l)).slice(0, 6).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));

test('_headers: strict CSP (no unsafe-inline / unsafe-eval / wildcard), no framing, no referrer, no sensors; production build pins the Supabase origin', () => {
  for (const dir of Object.values(dirs)) {
    const h = headersOf(dir);
    const policy = h['Content-Security-Policy'] ?? '';
    assert.ok(!/unsafe-|\*/.test(policy.replace('default-src', '')), policy);
    assert.match(policy, /frame-ancestors 'none'/); assert.match(policy, /object-src 'none'/);
    assert.equal(h['X-Frame-Options'], 'DENY'); assert.equal(h['Referrer-Policy'], 'no-referrer'); assert.equal(h['X-Content-Type-Options'], 'nosniff');
    assert.match(h['Permissions-Policy'] ?? '', dir === dirs['staff-app'] ? /camera=\(self\)/ : /camera=\(\)/);
  }
  const prod = join(tmp, 'prod');
  execFileSync('node', ['scripts/build-pwa.mjs', '--app=staff-app', `--out=${prod}`], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiJ9.test-fixture-key' } });
  const csp = headersOf(prod)['Content-Security-Policy'] ?? '';
  assert.match(csp, /connect-src 'self' https:\/\/abc\.supabase\.co wss:\/\/abc\.supabase\.co;/);
  assert.ok(!existsSync(join(prod, 'main.js.map')));
});

for (const [app, dir] of Object.entries(dirs)) {
  test(`${app} runs under its own CSP: loads, renders, no policy violations, inline injection is blocked`, async () => {
    const h = headersOf(dir);
    const server = createServer((req, res) => {
      const path = (req.url ?? '/').split('?')[0] ?? '/';
      const p = join(dir, path === '/' ? 'index.html' : path);
      if (!p.startsWith(dir) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream', ...h }).end(readFileSync(p));
    });
    servers.push(server); await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const page = await browser.newPage(); const violations: string[] = [], errors: string[] = [];
    page.on('console', (m: any) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text()); });
    page.on('pageerror', (e: Error) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${(server.address() as any).port}/`);
    await page.waitForSelector('#app *');
    assert.deepEqual(violations, []); assert.deepEqual(errors, []);
    const blocked = await page.evaluate(() => new Promise<boolean>((resolve) => {
      document.addEventListener('securitypolicyviolation', () => resolve(true));
      const s = document.createElement('script'); s.textContent = 'window.__pwned = 1'; document.body.appendChild(s);
      setTimeout(() => resolve(false), 300);
    }));
    assert.equal(blocked, true); assert.equal(await page.evaluate(() => (window as any).__pwned), undefined);
    await page.close();
  });
}

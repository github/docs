// English mode: unit rules for the translator + a real-browser crawl of every customer screen that must show no Arabic.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { makeTranslator, hasArabic } from '../apps/shared/i18n';
import { EN_DICT } from '../apps/customer-pwa/src/i18n-en';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { chromium } = require('playwright');
const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'apps', 'customer-pwa', 'dist-mock');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const tr = makeTranslator(EN_DICT);

test('translator: numbers, units, times and phrases', () => {
  assert.equal(tr('15 ج/ساعة — فل داي 60 ج'), '15 EGP/hr — Full day 60 EGP');
  assert.equal(tr('مفتوح لحد 11 م'), 'Open until 11 PM');
  assert.equal(tr('مفتوح لحد 11:59 م'), 'Open until 11:59 PM');
  assert.equal(tr('مقفول — بنفتح الجمعة 4 م'), 'Closed — opens Friday 4 PM');
  assert.equal(tr('1 س و 30 د'), '1 h 30 min');
  assert.equal(tr('١٢‏/١١‏/٢٠٢٦، ٩:٣٤:٥٥ ص'), '12/11/2026, 9:34:55 AM');
  assert.equal(tr('أهلاً Salma Ahmed'), 'Hello, Salma Ahmed');
  assert.equal(tr('Plain English stays'), 'Plain English stays');
  assert.equal(tr('الإيميل ده مسجل قبل كده — استخدم "دخول".'), 'This email is already registered — use "Sign in".');
});

test('translator: every weekday and month as ar-EG prints them, incl. the Arabic comma', () => {
  const d = (m: number, day: number) => new Date(Date.UTC(2026, m, day, 12));
  for (let i = 0; i < 7; i++) { const s = d(10, 15 + i).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long' }); assert.ok(!hasArabic(tr(s)), `${s} -> ${tr(s)}`); }
  for (let m = 0; m < 12; m++) { const s = d(m, 5).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long' }); assert.ok(!hasArabic(tr(s)), `${s} -> ${tr(s)}`); }
  for (const h of [0, 7, 11, 12, 13, 23]) { const s = d(10, 15).toLocaleTimeString('ar-EG', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: true }); void h; assert.ok(!hasArabic(tr(s)), `${s} -> ${tr(s)}`); }
});

test('translator: whole words only (no partial matches inside longer Arabic words)', () => {
  assert.equal(tr('شايفاك'), 'شايفاك');
  assert.equal(tr('الشاي'), 'الشاي'); // 'شاي' inside a longer word is left alone
  assert.ok(hasArabic(tr('كلمة غير معروفة')));
});

let server: Server, base: string, browser: any;
before(async () => {
  execFileSync('node', ['scripts/build-pwa.mjs', '--mock'], { cwd: ROOT, stdio: 'pipe' });
  server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0] ?? '/';
    const p = join(DIST, path === '/' ? 'index.html' : path);
    if (!p.startsWith(DIST) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as any).port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

test('English crawl: every customer screen has zero Arabic text, ltr layout, no overflow at 360px', async () => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem('lang', 'en'); } catch { /* ignore */ } });
  const leftovers = new Set<string>();
  const check = async (label: string) => {
    await page.waitForTimeout(250);
    const found: string[] = await page.evaluate(() => {
      const out: string[] = [];
      const ar = /[؀-ۿ]/;
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = w.nextNode())) { const el = (n as Text).parentElement; if (el?.closest('[data-i18n-skip]')) continue; const t = (n.nodeValue ?? '').trim(); if (ar.test(t)) out.push(t); }
      document.querySelectorAll('[placeholder],[aria-label],[title]').forEach((e) => { if (e.closest('[data-i18n-skip]')) return; for (const a of ['placeholder', 'aria-label', 'title']) { const v = e.getAttribute(a); if (v && ar.test(v)) out.push(v); } });
      return out;
    });
    found.forEach((t) => leftovers.add(`[${label}] ${t}`));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 1, `horizontal overflow ${over}px on ${label}`);
  };
  await page.goto(base);
  await page.waitForSelector('text=Welcome to the workspace');
  assert.equal(await page.getAttribute('html', 'dir'), 'ltr');
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  await check('login');
  await page.click('[data-act=tab-register]'); await check('register');
  await page.fill('form[data-form=register] input[name=name]', 'Salma Ahmed');
  await page.fill('form[data-form=register] input[name=phone]', '01012345678');
  await page.fill('form[data-form=register] input[name=email]', 'x@example.com');
  await page.click('form[data-form=register] button.primary'); await check('check-email');
  await page.evaluate(() => { const m = (window as any).__mock; m.clickEmailLink?.(); (window as any).__reopen(); }); await check('after-confirm');
  await page.evaluate(() => { (window as any).__mock.hoursRows = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, opens: dow === 5 ? '16:00:00' : '08:30:00', closes: '23:00:00' })); (window as any).__reopen(); }); await check('home-closed');
  await page.evaluate(() => { (window as any).__mock.hoursRows = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, opens: '00:00:00', closes: '23:59:00' })); (window as any).__reopen(); }); await check('home-open');
  await page.click('[data-act=open][data-space=floor1]'); await check('session');
  await page.click('[data-act=go-menu]'); await check('menu');
  await page.click('[data-act=inc][data-id=i1]'); await page.click('[data-act=order]'); await check('ordered');
  await page.click('[data-act=go-home]'); await page.waitForTimeout(200);
  await page.click('[data-act=close-session]'); await check('closed');
  await page.click('[data-act=pay-session]').catch(() => { /* cash-only mock */ }); await check('pay');
  await page.evaluate(() => { (window as any).__mock.manualMode = true; }); await page.click('[data-act=pay-session]').catch(() => { /* already shown */ }); await check('manual-pay');
  for (const t of ['offers', 'bookings', 'invoices']) { await page.click(`[data-act=go-${t}]`); await check(t); }
  assert.deepEqual([...leftovers].sort(), [], 'untranslated Arabic left on screen');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('toggle: AR -> EN in place, EN -> AR restores Arabic + rtl, choice is remembered', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  await page.goto(base);
  await page.waitForSelector('text=أهلاً بيك في مساحة العمل');
  assert.equal(await page.getAttribute('html', 'dir'), 'rtl');
  await page.click('#lang-toggle');
  await page.waitForSelector('text=Welcome to the workspace');
  assert.equal(await page.getAttribute('html', 'dir'), 'ltr');
  assert.equal(await page.textContent('#lang-toggle'), 'عربي');
  await page.reload(); await page.waitForSelector('text=Welcome to the workspace');
  await Promise.all([page.waitForNavigation(), page.click('#lang-toggle')]);
  await page.waitForSelector('text=أهلاً بيك في مساحة العمل');
  assert.equal(await page.getAttribute('html', 'dir'), 'rtl');
  assert.equal(await page.textContent('#lang-toggle'), 'EN');
  await ctx.close();
});

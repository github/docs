// Real-browser tests (Chromium) of the customer PWA against the in-memory backend, with a controllable clock.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { chromium } = require('playwright');

const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'apps', 'customer-pwa', 'dist-mock');
const SHOTS = process.env.SHOTS_DIR;           // optional: write screenshots for manual review
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

let server: Server, base: string, browser: any;

before(async () => {
  execFileSync('node', ['scripts/build-pwa.mjs', '--mock'], { cwd: ROOT, stdio: 'pipe' });
  server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0]?.split('#')[0] ?? '/';
    const p = join(DIST, path === '/' ? 'index.html' : path);
    if (!p.startsWith(DIST) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as any).port}/`;
  browser = await chromium.launch();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(async () => { await browser?.close(); server?.close(); });

async function open(opts: { type?: 'student' | 'non_student'; width?: number; query?: string } = {}) {
  const ctx = await browser.newContext({ viewport: { width: opts.width ?? 390, height: 844 }, locale: 'ar-EG', deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-11-20T09:00:00+02:00') });
  await page.goto(base + (opts.query ?? ''));
  await page.waitForSelector('text=أهلاً بيك');
  if (opts.type) {                                  // a returning, confirmed customer
    await page.evaluate((t: string) => {
      const m = (window as any).__mock;
      m.seedCustomer({ name: 'سلمى أحمد', phone: '01012345678', email: 'salma@example.com', type: t });
      m.me = m.customers[0]; m.authed = true; (window as any).__reopen();
    }, opts.type);
    await page.waitForSelector('text=أهلاً سلمى');
  }
  return { page, ctx, errors };
}
const shot = async (page: any, name: string) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const mock = (page: any, expr: string) => page.evaluate(`(() => { const m = window.__mock; return ${expr}; })()`);

test('register once -> check-email screen -> link clicked -> app opens as a ready student; no JS errors', async () => {
  const { page, ctx, errors } = await open();
  await shot(page, '01-auth');
  await page.click('[data-act="tab-register"]');
  await page.fill('input[name=name]', 'سلمى أحمد');
  await page.fill('input[name=phone]', '٠١٠١٢٣٤٥٦٧٨');                  // Arabic-Indic digits are accepted by the server normaliser; UI passes them through
  await page.fill('input[name=email]', 'salma@example.com');
  await page.check('input[value=student]');
  await page.click('form[data-form=register] button.primary');
  await page.waitForSelector('text=شوف إيميلك');
  assert.equal(await mock(page, 'm.pendingProfile.type'), 'student');
  assert.equal(await mock(page, 'm.authed'), false);                    // NOT signed in before the email link
  await page.evaluate(() => { (window as any).__mock.clickEmailLink(); (window as any).__reopen(); });
  await page.waitForSelector('text=أهلاً سلمى');
  assert.ok(await page.locator('.badge', { hasText: 'طالب' }).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('duplicate phone on register shows the Arabic message (not the raw SQL error)', async () => {
  const { page, ctx } = await open();
  await page.evaluate(() => (window as any).__mock.seedCustomer({ name: 'X', phone: '01012345678', email: 'x@example.com', type: 'student' }));
  await page.click('[data-act="tab-register"]');
  await page.fill('input[name=name]', 'سلمى'); await page.fill('input[name=phone]', '01012345678'); await page.fill('input[name=email]', 'new@example.com');
  await page.click('form[data-form=register] button.primary');
  await page.waitForSelector('.banner.err');
  const t = await page.textContent('.banner.err');
  assert.ok(t.includes('مسجل قبل كده') && !t.includes('duplicate key'), t);
  await ctx.close();
});

test('login by phone: same "check your email" screen for known AND unknown numbers (no enumeration)', async () => {
  const { page, ctx } = await open();
  await page.evaluate(() => (window as any).__mock.seedCustomer({ name: 'S', phone: '01012345678', email: 's@example.com', type: 'student' }));
  for (const phone of ['01012345678', '01199999999']) {
    await page.fill('input[name=phone]', phone);
    await page.click('form[data-form=login] button.primary');
    await page.waitForSelector('text=شوف إيميلك');
    assert.ok(!(await page.textContent('main')).includes('مش موجود'));
    await page.click('[data-act="back-auth"]');
  }
  assert.deepEqual(await mock(page, 'm.loginRequests'), ['01012345678', '01199999999']);
  await ctx.close();
});

test('student home: bookable spaces with real prices; classroom hidden; day passes 60 and 100', async () => {
  const { page, ctx } = await open({ type: 'student' });
  const text = await page.textContent('main');
  for (const s of ['الدور الأول', 'الدور الثاني', 'غرفة خاصة صغيرة', 'غرفة خاصة متوسطة', 'غرفة خاصة كبيرة']) assert.ok(text.includes(s), s);
  assert.ok(!text.includes('كلاس روم'));
  assert.ok(text.includes('15 ج/ساعة') && text.includes('20 ج/ساعة') && text.includes('100 ج/ساعة') && text.includes('120 ج/ساعة') && text.includes('180 ج/ساعة'));
  assert.ok(await page.locator('[data-act=buy-pass][data-space=floor1]').textContent().then((t: string) => t.includes('60 ج')));
  assert.ok(await page.locator('[data-act=buy-pass][data-space=floor2]').textContent().then((t: string) => t.includes('100 ج')));
  await shot(page, '02-home-student');
  await ctx.close();
});

test('non-student: floor1 day pass 80, NO floor2 day pass, floor2 hourly 25', async () => {
  const { page, ctx } = await open({ type: 'non_student' });
  assert.ok((await page.locator('[data-act=buy-pass][data-space=floor1]').textContent()).includes('80 ج'));
  assert.equal(await page.locator('[data-act=buy-pass][data-space=floor2]').count(), 0);
  assert.ok((await page.textContent('main')).includes('25 ج/ساعة'));
  await ctx.close();
});

test('live session: clock + estimate follow the pricing rules; day cap kicks in (student floor1: 75min=18.75, 5h=60)', async () => {
  const { page, ctx } = await open({ type: 'student' });
  await page.click('[data-act=open][data-space=floor1]');
  await page.waitForSelector('#live-clock');
  await page.clock.fastForward('01:01:00');                              // 61 min -> billed 75 min -> 75/60*15 = 18.75
  await page.clock.runFor(1000);
  assert.match(await page.textContent('#live-clock'), /^01:01:0\d$/);
  assert.equal((await page.textContent('#live-amount')).trim(), '18.75 ج');
  await shot(page, '03-session');
  await page.clock.fastForward('04:00:00');                              // > 5h -> capped at the 60 EGP full-day price
  await page.clock.runFor(1000);
  assert.equal((await page.textContent('#live-amount')).trim(), '60 ج');
  await ctx.close();
});

test('close session: receipt shows billed minutes + amount; "pay online" requests a session checkout', async () => {
  const { page, ctx } = await open({ type: 'non_student' });
  await page.click('[data-act=open][data-space=floor1]');
  await page.waitForSelector('#live-clock');
  await page.clock.fastForward('01:59:00');                               // the fake clock keeps running, so a few real seconds on top
  await page.click('[data-act=close-session]');                           // round UP to the next 15 min => exactly 120 billed minutes
  await page.waitForSelector('#close-amount');
  assert.equal((await page.textContent('#close-amount')).trim(), '40 ج');         // 2h x 20
  assert.ok((await page.textContent('.receipt')).includes('2 س'));
  await page.click('[data-act=pay-session]');
  await page.waitForFunction(() => (window as any).__mock.checkouts.length === 1);
  const c = await mock(page, 'm.checkouts[0]');
  assert.equal(c.kind, 'session'); assert.ok(c.session);
  assert.ok(!('amount' in c));                                           // the client never sends a price
  await ctx.close();
});

test('a second session while one is active surfaces the Arabic "already active" message', async () => {
  const { page, ctx } = await open({ type: 'student' });
  await page.evaluate(() => { (window as any).__mock.failNextOpen = 'duplicate key value violates unique constraint "sessions_one_active_per_customer"'; });
  await page.click('[data-act=open][data-space=floor1]');
  await page.waitForSelector('.banner.err');
  assert.ok((await page.textContent('.banner.err')).includes('سيشن شغالة بالفعل'));
  await page.evaluate(() => { (window as any).__mock.failNextOpen = 'email_not_confirmed'; });
  await page.click('[data-act=open][data-space=floor1]');
  await page.waitForFunction(() => document.querySelector('.banner.err')?.textContent?.includes('تأكد الإيميل'));
  await ctx.close();
});

test('day pass purchase sends only kind+space; hours purchase shows the server-identical price (3h floor2 student = 60)', async () => {
  const { page, ctx } = await open({ type: 'student' });
  await page.selectOption('select[name=space]', 'floor2');
  await page.selectOption('select[name=hours]', '3');
  assert.ok((await page.textContent('form[data-form=hours] button.primary')).includes('60 ج'));
  await page.click('form[data-form=hours] button.primary');
  await page.click('[data-act=buy-pass][data-space=floor1]');
  await page.waitForFunction(() => (window as any).__mock.checkouts.length === 2);
  assert.deepEqual(await mock(page, 'm.checkouts'), [{ kind: 'hours', space: 'floor2', hours: 3 }, { kind: 'day_pass', space: 'floor1' }]);
  await ctx.close();
});

test('menu: ordering needs a session; order payload carries ids+qty only; markup in item text is escaped (XSS)', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.click('[data-act=go-menu]');
  await page.waitForSelector('text=قهوة تركي');
  assert.ok(await page.locator('[data-act=order]').isDisabled());
  assert.ok((await page.textContent('main')).includes('لازم تبدأ سيشن'));
  const small = await page.locator('.item small', { hasText: 'طازج' }).innerHTML();
  assert.ok(small.includes('&lt;b&gt;'), small);                         // rendered as text, not as a <b> element
  assert.equal(await page.locator('.item small b').count(), 0);

  await page.click('[data-act=go-home]'); await page.click('[data-act=open][data-space=floor1]'); await page.waitForSelector('#live-clock');
  await page.click('[data-act=go-menu]'); await page.waitForSelector('text=قهوة تركي');
  await page.click('[data-act=inc][data-id=i1]'); await page.click('[data-act=inc][data-id=i1]'); await page.click('[data-act=inc][data-id=i3]');
  assert.equal((await page.textContent('#cart-total')).trim(), '70 ج');                // 2x15 + 40
  await shot(page, '04-menu');
  await page.click('[data-act=order]');
  await page.waitForSelector('#order-total');
  assert.deepEqual(await mock(page, 'm.orders[0].items'), [{ item: 'i1', qty: 2 }, { item: 'i3', qty: 1 }]);
  await page.click('[data-act=pay-order]');
  await page.waitForFunction(() => (window as any).__mock.checkouts.some((c: any) => c.kind === 'order'));
  await page.click('[data-act=go-invoices]');
  await page.waitForSelector('text=طلب مشروبات');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('layout: no horizontal scroll at 320px, document is RTL Arabic, every control is keyboard-reachable & >=44px', async () => {
  const { page, ctx } = await open({ type: 'student', width: 320 });
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('dir')), 'rtl');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'ar');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'horizontal overflow');
  const small = await page.evaluate(() => [...document.querySelectorAll('button, input, select')]
    .filter((e) => { const r = (e as HTMLElement).getBoundingClientRect(); return r.width > 0 && r.height < 44; }).map((e) => e.outerHTML.slice(0, 60)));
  assert.deepEqual(small, []);
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => document.activeElement && document.activeElement !== document.body));
  await ctx.close();
});

test('offers tab: weekly + monthly classroom packages with price, hours and validity; buying sends only kind + offer id', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.click('[data-act=go-offers]');
  await page.waitForSelector('text=عروض أسبوعي');
  const t = await page.textContent('main');
  assert.ok(t.includes('عروض شهري') && t.includes('400 ج') && t.includes('1300 ج') && t.includes('10 س') && t.includes('40 س') && t.includes('صالح 7 يوم') && t.includes('صالح 30 يوم'));
  assert.ok(t.includes('كلاس روم'));
  await shot(page, '05-offers');
  await page.click('[data-act=buy-offer][data-id=o2]');
  await page.waitForFunction(() => (window as any).__mock.checkouts.length === 1);
  assert.deepEqual(await mock(page, 'm.checkouts[0]'), { kind: 'offer', offer: 'o2' });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('captive portal ?mac= links the device once, shows a confirmation and removes the parameter from the URL', async () => {
  const { page, ctx } = await open({ type: 'student', query: '?mac=AA-BB-CC-00-00-01' });
  await page.waitForSelector('text=تم ربط جهازك بالواي فاي');
  assert.deepEqual(await mock(page, 'm.macs'), ['AA-BB-CC-00-00-01']);
  assert.equal(await page.evaluate(() => location.search), '');
  await page.evaluate(() => (window as any).__reopen());                           // reopening must not link again
  await page.waitForSelector('text=أهلاً سلمى');
  assert.deepEqual(await mock(page, 'm.macs'), ['AA-BB-CC-00-00-01']);
  assert.ok(!(await page.textContent('main')).includes('تم ربط جهازك'));
  await ctx.close();
});

test('device limit reached is explained in Arabic and does not break the app', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.evaluate(() => { (window as any).__mock.macs = ['a', 'b', 'c']; history.pushState(null, '', '?mac=dd-ee-ff-00-00-01'); (window as any).__reopen(); });
  await page.waitForSelector('.banner.err');
  assert.ok((await page.textContent('.banner.err')).includes('الأقصى من الأجهزة'));
  assert.ok(await page.locator('[data-act=open]').first().isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('bookings tab: needs an offer first; then books in Cairo time, shows balance + busy slots, blocks clashes, cancels', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.click('[data-act=go-bookings]');
  await page.waitForSelector('text=حجز الكلاس روم');
  assert.ok((await page.textContent('main')).includes('محتاج عرض'));
  assert.equal(await page.locator('form[data-form=book]').count(), 0);

  await page.evaluate(() => {                                            // customer bought a weekly offer (5h) and someone else has a slot
    const m = (window as any).__mock; m.classroomMinutes = 300;
    m.bookings.push({ id: 'x1', starts_at: '2026-11-25T08:00:00.000Z', ends_at: '2026-11-25T10:00:00.000Z', status: 'booked', note: null, mine: false });
    (window as any).__reopen();
  });
  await page.waitForSelector('text=أهلاً سلمى'); await page.click('[data-act=go-bookings]');
  await page.waitForSelector('form[data-form=book]');
  let t = await page.textContent('main');
  assert.ok(t.includes('5 س') && t.includes('الأوقات المشغولة'));
  await shot(page, '06-bookings');

  await page.fill('input[name=date]', '2026-11-25'); await page.fill('input[name=time]', '11:00'); await page.selectOption('select[name=hours]', '1');
  await page.click('form[data-form=book] button.primary');                       // 11:00–12:00 Cairo = 09:00–10:00Z, clashes with 08:00–10:00Z
  await page.waitForSelector('text=الميعاد ده محجوز');
  await page.fill('input[name=date]', '2026-11-26'); await page.fill('input[name=time]', '10:00'); await page.selectOption('select[name=hours]', '2');
  await page.click('form[data-form=book] button.primary');
  await page.waitForSelector('text=تم الحجز');
  assert.deepEqual(await mock(page, 'm.bookings.filter(b => b.mine).map(b => [b.starts_at, b.ends_at])'), [['2026-11-26T08:00:00.000Z', '2026-11-26T10:00:00.000Z']]);
  t = await page.textContent('main');
  assert.ok(t.includes('محجوز: ') && t.includes('2 س') && t.includes('(حجزك)'));
  await page.fill('input[name=date]', '2026-11-27'); await page.fill('input[name=time]', '10:00'); await page.selectOption('select[name=hours]', '4');
  await page.click('form[data-form=book] button.primary');                       // 3h left < 4h
  await page.waitForSelector('text=رصيد ساعات الكلاس روم مش كفاية');
  assert.equal(await mock(page, 'm.bookings.filter(b => b.mine).length'), 1);
  await page.click('[data-act=cancel-booking]');
  await page.waitForSelector('text=تم إلغاء الحجز');
  assert.equal(await mock(page, 'm.bookings.filter(b => b.mine && b.status === "booked").length'), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('manual wallet transfer (gateway not configured): amount + receiving numbers shown, claim needs a valid reference, then the panel closes', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.evaluate(() => { (window as any).__mock.manualMode = true; });
  await page.click('[data-act=nav][data-view=offers]').catch(() => {});
  await page.click('[data-act=tab-home], [data-view=home]').catch(() => {});
  await page.fill('form[data-form=hours] input[name=hours]', '2').catch(() => {});
  await page.click('form[data-form=hours] button.primary');
  await page.waitForSelector('#manual-pay');
  const txt = await page.textContent('#manual-pay');
  assert.ok(txt.includes('01012345678') && txt.includes('أورنج كاش') && txt.includes('اتصالات كاش') && txt.includes('40'));
  await page.fill('#manual-pay input[name=phone]', '01099998888');
  await page.fill('#manual-pay input[name=ref]', 'abc');                         // too short -> browser validation blocks it
  await page.click('#manual-pay button.primary');
  assert.equal(await mock(page, 'm.claims.length'), 0);
  await page.fill('#manual-pay input[name=ref]', 'TX-778899');
  await page.selectOption('#manual-pay select[name=wallet]', 'etisalat_cash');
  await page.click('#manual-pay button.primary');
  await page.waitForSelector('#manual-pay', { state: 'detached' });
  assert.deepEqual(await mock(page, 'm.claims.map(c => [c.wallet, c.phone, c.ref])'), [['etisalat_cash', '01099998888', 'TX-778899']]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Etisalat-only venue: one wallet -> no wallet question, number is shown with a copy button, claim is sent for that wallet', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.click('[data-act=open][data-space=floor1]'); await page.waitForSelector('#live-clock');
  await page.evaluate(() => { const m = (window as any).__mock; m.manualMode = true; m.receivers = [{ wallet: 'etisalat_cash', number: '01112345678', label: 'اسم المكان' }]; });
  await page.clock.runFor(60 * 60000);
  await page.click('[data-act=close-session]'); await page.waitForSelector('[data-act=pay-session]');
  await page.click('[data-act=pay-session]'); await page.waitForSelector('#manual-pay');
  const txt = await page.textContent('#manual-pay');
  assert.ok(txt.includes('اتصالات كاش') && txt.includes('01112345678') && !txt.includes('أورنج'));
  assert.equal(await page.locator('#manual-pay select').count(), 0);
  assert.ok(await page.locator('#manual-pay [data-act=copy]').isVisible());
  await page.fill('#manual-pay input[name=phone]', '01099998888'); await page.fill('#manual-pay input[name=ref]', 'ET-445566');
  await page.click('#manual-pay button.primary'); await page.waitForSelector('#manual-pay', { state: 'detached' });
  assert.deepEqual(await mock(page, 'm.claims.map(c => [c.wallet, c.phone, c.ref])'), [['etisalat_cash', '01099998888', 'ET-445566']]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('customer sees the kitchen progress of his order live and gets a "ready" message without reloading', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.click('[data-act=open][data-space=floor1]'); await page.waitForSelector('#live-clock');
  await page.click('[data-act=go-menu]'); await page.waitForSelector('text=قهوة تركي');
  await page.click('[data-act=inc][data-id=i1]'); await page.click('[data-act=order]');
  await page.waitForSelector('#my-orders');
  assert.equal(await page.getAttribute('[data-ostatus]', 'data-ostatus'), 'new');
  await page.evaluate(() => { const m = (window as any).__mock; m.orderStatus[m.orders[0].id] = 'preparing'; });
  await page.clock.runFor(11000);
  await page.waitForSelector('[data-ostatus=preparing]');
  await page.evaluate(() => { const m = (window as any).__mock; m.orderStatus[m.orders[0].id] = 'ready'; });
  await page.clock.runFor(11000);
  await page.waitForSelector('#order-toast');
  assert.ok((await page.textContent('#order-toast')).includes('طلبك جاهز'));
  await page.click('[data-act=dismiss-toast]');
  await page.evaluate(() => { const m = (window as any).__mock; m.orderStatus[m.orders[0].id] = 'delivered'; });
  await page.clock.runFor(11000);
  await page.waitForSelector('#my-orders', { state: 'detached' });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('working hours: Friday 09:00 shows "closed — opens today 4 pm" and the start buttons are disabled; at 16:00 they unlock', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.evaluate(() => { const m = (window as any).__mock; m.hoursRows = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, opens: dow === 5 ? '16:00:00' : '08:30:00', closes: '23:00:00' })); (window as any).__reopen(); });
  await page.waitForSelector('#hours-status.is-closed');
  assert.equal((await page.textContent('#hours-status'))?.trim(), 'مقفول — بنفتح النهارده 4 م');
  assert.equal(await page.locator('#start-card .space-btn:not([disabled])').count(), 0);
  await shot(page, 's11-closed');
  await page.clock.setFixedTime(new Date('2026-11-20T16:05:00+02:00')); await page.evaluate(() => (window as any).__reopen());
  await page.waitForSelector('#hours-status.is-open');
  assert.equal((await page.textContent('#hours-status'))?.trim(), 'مفتوح لحد 11 م');
  assert.ok(await page.locator('#start-card .space-btn:not([disabled])').count() >= 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('menu: category chips filter, search narrows by name or description, empty search says so, cart survives filtering', async () => {
  const { page, ctx, errors } = await open({ type: 'student' });
  await page.click('[data-act=go-menu]'); await page.waitForSelector('text=قهوة تركي');
  assert.equal(await page.locator('.cards .item, main .item').count(), 3);
  await page.click('[data-act=cat][data-id=c2]');
  assert.equal(await page.locator('main .item').count(), 1); assert.equal(await page.getAttribute('[data-act=cat][data-id=c2]', 'aria-pressed'), 'true');
  await page.click('[data-act=cat][data-id=""]');
  await page.fill('form[data-form=menu-search] input[name=q]', 'تركي'); await page.click('form[data-form=menu-search] button');
  assert.equal(await page.locator('main .item').count(), 1); assert.match(await page.textContent('main'), /قهوة تركي/);
  await page.click('[data-act=inc][data-id=i2]');
  await page.fill('form[data-form=menu-search] input[name=q]', 'أسود'); await page.click('form[data-form=menu-search] button');     // matches the description of "شاي"
  assert.equal(await page.locator('main .item').count(), 1); assert.match(await page.textContent('main'), /شاي/);
  assert.match(await page.textContent('#cart-total'), /25/);                                                                          // the coffee is still in the cart
  await page.fill('form[data-form=menu-search] input[name=q]', 'مفيش-صنف-كده'); await page.click('form[data-form=menu-search] button');
  await page.waitForSelector('#menu-empty'); assert.equal(await page.locator('main .item').count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

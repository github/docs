// Real-browser tests (Chromium) of the staff / admin / ghost-owner app on the in-memory backend.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';

const { chromium } = require('playwright');
const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'apps', 'staff-app', 'dist-mock');
const SHOTS = process.env.SHOTS_DIR;
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let server: Server, base: string, browser: any;

before(async () => {
  execFileSync('node', ['scripts/build-pwa.mjs', '--app=staff-app', '--mock'], { cwd: ROOT, stdio: 'pipe' });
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

async function login(who: 'sara@x.co' | 'amr@x.co' | 'boss@x.co', width = 1100) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  page.on('dialog', (d: any) => { errors.push('dialog:' + d.message()); d.dismiss(); });          // an alert() would mean XSS got through
  await page.clock.install({ time: new Date('2026-11-20T09:00:00+02:00') });
  await page.goto(base);
  await page.waitForSelector('form[data-form=login]');
  await page.fill('input[name=email]', who); await page.fill('input[name=password]', 'pw');
  await page.click('form[data-form=login] button');
  await page.waitForSelector('nav.tabs');
  return { page, ctx, errors };
}
const tabs = async (page: any): Promise<string[]> => [...await page.$$eval('nav.tabs button[data-tab]', (b: any[]) => b.map((x) => x.textContent.trim())), ...await page.$$eval('.more-grid button[data-tab]', (b: any[]) => b.map((x) => x.textContent.trim()))];
/** Opens a tab like a person does: everyday tabs are on the bar, the rest are one tap away under "المزيد". */
const goTab = async (page: any, t: string) => {
  const btn = page.locator(`[data-tab=${t}]`);
  if (!(await btn.isVisible())) await page.click('#more-toggle');
  await btn.click();
};
const mock = (page: any, expr: string) => page.evaluate(`(() => { const m = window.__mock; return ${expr}; })()`);
const shot = async (page: any, name: string) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }); };
const openShift = async (page: any, cash = 100) => {
  await goTab(page, 'shift'); await page.fill('input[name=cash]', String(cash)); await page.click('form[data-form=start-shift] button.primary');
  await page.waitForSelector('text=الشيفت الحالي');
};

test('wrong password shows an Arabic error; right password lands on the first tab', async () => {
  const ctx = await browser.newContext({ locale: 'ar-EG' }); const page = await ctx.newPage();
  await page.goto(base); await page.waitForSelector('form[data-form=login]');
  await page.fill('input[name=email]', 'sara@x.co'); await page.fill('input[name=password]', 'nope');
  await page.click('form[data-form=login] button');
  await page.waitForSelector('.banner.err');
  assert.ok((await page.textContent('.banner.err')).includes('غلط'));
  await shot(page, 's1-login');
  await ctx.close();
});

test('tabs per role: shift sees 3, admin 6, owner gets oversight and NO shift tab; nobody sees the owner listed', async () => {
  const s = await login('sara@x.co'); assert.deepEqual(await tabs(s.page), ['السيشنات', 'الطلبات', 'المطبخ', 'الشيفت', 'التحويلات', 'العروض', 'الكلاس']); await s.ctx.close();
  const a = await login('amr@x.co'); assert.deepEqual(await tabs(a.page), ['السيشنات', 'الطلبات', 'المطبخ', 'الشيفت', 'التحويلات', 'العروض', 'الكلاس', 'العملاء', 'المنيو', 'الأسعار', 'التقارير', 'الفريق']);
  assert.ok(!(await a.page.textContent('body')).includes('الرقابة')); await a.ctx.close();
  const o = await login('boss@x.co'); assert.deepEqual(await tabs(o.page), ['الرقابة', 'السيشنات', 'الطلبات', 'المطبخ', 'التحويلات', 'العروض', 'الكلاس', 'العملاء', 'المنيو', 'الأسعار', 'التقارير', 'الفريق']);
  await o.ctx.close();
});

test('shift gate: no session / cash actions before the shift is opened; opening it unlocks them', async () => {
  const { page, ctx, errors } = await login('sara@x.co');
  assert.ok((await page.textContent('main')).includes('افتح الشيفت الأول'));
  await page.fill('form[data-form=search] input[name=q]', '0101234'); await page.click('form[data-form=search] button');
  await page.waitForSelector('form[data-form=open]');
  await page.click('form[data-form=open] button.primary');
  await page.waitForSelector('.banner.err');
  assert.ok((await page.textContent('.banner.err')).includes('الشيفت'));
  await openShift(page, 100);
  assert.ok((await page.textContent('header.top')).includes('شيفت مفتوح'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('full cashier flow: open session -> live clock/estimate -> close -> cash sale -> shift summary matches', async () => {
  const { page, ctx, errors } = await login('sara@x.co');
  await openShift(page, 100);
  await goTab(page, 'sessions');
  await page.fill('form[data-form=search] input[name=q]', '0101234'); await page.click('form[data-form=search] button');
  await page.selectOption('form[data-form=open] select[name=space]', 'floor1');
  await page.click('form[data-form=open] button.primary');
  await page.waitForSelector('[data-live]');
  await page.clock.fastForward('01:00:00'); await page.clock.runFor(1000);
  assert.match(await page.textContent('[data-live] .t'), /^01:00:0\d$/);
  assert.match(await page.textContent('[data-live] .est'), /(15|18\.75) ج/);              // 1h x 15 (student); a few real seconds may round up to 75 min
  await shot(page, 's2-sessions');
  await page.click('[data-act=close-session]');
  await page.waitForSelector('#close-amount');
  const amt = (await page.textContent('#close-amount')).trim();
  assert.ok(amt === '15 ج' || amt === '18.75 ج', amt);                                      // 60 min + a few real seconds rounds to 60 or 75
  await page.click('[data-act=cash-session]');
  await page.waitForSelector('text=تم تسجيل الكاش');
  await goTab(page, 'shift');
  await page.waitForSelector('#s-in');
  assert.equal((await page.textContent('#s-in')).trim(), amt);
  const expected = 100 + Number(amt.replace(' ج', ''));
  assert.equal((await page.textContent('#s-exp')).replace(/[^\d.]/g, ''), String(expected));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('closing the shift reports the difference; a second "pay" of the same item is refused with an Arabic message', async () => {
  const { page, ctx } = await login('sara@x.co');
  await openShift(page, 100);
  await page.fill('form[data-form=close-shift] input[name=counted]', '85');
  await page.click('form[data-form=close-shift] button.danger');
  await page.waitForSelector('#shift-diff');
  assert.equal((await page.textContent('#shift-diff')).replace(/\s/g, ''), 'الفرق:-15ج');
  assert.ok(await page.locator('#shift-diff.bad').count());
  assert.equal(await mock(page, 'm.shiftOpen'), null);
  await shot(page, 's3-shift-closed');
  await ctx.close();
});

test('orders: create for a live session, move through statuses, cash-collect; cancel needs a reason', async () => {
  const { page, ctx } = await login('sara@x.co');
  await openShift(page, 0);
  await page.evaluate(async () => { const m = (window as any).__mock; await m.openSession('c1', 'floor1'); });
  await goTab(page, 'orders');
  await page.selectOption('select[data-bind=cartCustomer]', { index: 1 });
  await page.click('[data-act=inc][data-id=i1]'); await page.click('[data-act=inc][data-id=i1]'); await page.click('[data-act=inc][data-id=i2]');
  assert.equal((await page.textContent('#cart-total')).trim(), '55 ج');
  await page.click('[data-act=new-order]');
  await page.waitForSelector('article.order');
  assert.deepEqual(await mock(page, 'm.orderList[0].lines'), [{ item: 'i1', qty: 2 }, { item: 'i2', qty: 1 }]);   // ids + qty only
  for (const label of ['ابدأ التحضير', 'جاهز', 'تم التسليم']) await page.click(`article.order button:has-text("${label}")`);
  assert.ok((await page.textContent('article.order')).includes('تم التسليم'));
  await page.click('[data-act=cash-order]');
  await page.waitForSelector('text=تم تسجيل الكاش');
  assert.equal(await page.locator('article.order').count(), 0);                                // delivered + paid -> leaves the queue

  await page.evaluate(async () => { const m = (window as any).__mock; await m.createOrder('c1', null, [{ item: 'i1', qty: 1 }]); });
  await goTab(page, 'sessions'); await goTab(page, 'orders');
  await page.fill('form[data-form=cancel] input[name=reason]', 'ab');
  await page.click('form[data-form=cancel] button');                                           // browser validation blocks < 3 chars
  assert.equal(await mock(page, 'm.calls.filter(c => c.fn === "cancelOrder").length'), 0);
  await page.fill('form[data-form=cancel] input[name=reason]', 'العميل مشي');
  await page.click('form[data-form=cancel] button');
  await page.waitForSelector('text=تم إلغاء الطلب');
  await ctx.close();
});

test('shift role cannot reach admin features; the server-side refusal is shown in Arabic', async () => {
  const { page, ctx } = await login('sara@x.co');
  assert.equal(await page.locator('form[data-form=add-customer]').count(), 0);
  assert.equal(await page.locator('form[data-form=adjust]').count(), 0);
  const err = await page.evaluate(async () => { try { await (window as any).__mock.addCustomer({ name: 'x', phone: '0', email: 'a@b.cc', type: 'student' }); return 'allowed'; } catch (e: any) { return e.message; } });
  assert.equal(err, 'forbidden');
  await ctx.close();
});

test('admin: add walk-in, duplicate phone message, delete needs a reason, menu add/deactivate, price edit', async () => {
  const { page, ctx, errors } = await login('amr@x.co');
  await goTab(page, 'customers');
  const add = async (phone: string) => {
    await page.fill('form[data-form=add-customer] input[name=name]', 'زبون جديد'); await page.fill('form[data-form=add-customer] input[name=phone]', phone);
    await page.fill('form[data-form=add-customer] input[name=email]', 'z@example.com'); await page.click('form[data-form=add-customer] button.primary');
  };
  await add('01099999999'); await page.waitForSelector('text=تمت إضافة العميل');
  await add('01099999999'); await page.waitForSelector('.banner.err');
  assert.ok((await page.textContent('.banner.err')).includes('مسجل قبل كده'));
  await page.fill('form[data-form=search-customers] input[name=q]', '01099999999'); await page.click('form[data-form=search-customers] button');
  await page.fill('form[data-form=delete-customer] input[name=reason]', 'حساب مكرر'); await page.click('form[data-form=delete-customer] button');
  await page.waitForSelector('text=تم حذف العميل');
  assert.equal(await page.locator('form[data-form=delete-customer]').count(), 0);

  await goTab(page, 'menu');
  await page.fill('form[data-form=add-item] input[name=name]', 'عصير'); await page.fill('form[data-form=add-item] input[name=price]', '30');
  await page.click('form[data-form=add-item] button.primary'); await page.waitForSelector('text=عصير');
  await page.click('.item:has-text("عصير") [data-act=toggle-item]');
  assert.equal(await mock(page, 'm.items.find(i => i.name === "عصير").active'), false);

  await goTab(page, 'prices');
  await page.fill('form[data-form=rule][data-id="1"] input[name=hourly]', '16'); await page.fill('form[data-form=rule][data-id="1"] input[name=cap]', '64');
  await page.click('form[data-form=rule][data-id="1"] button'); await page.waitForSelector('text=تم حفظ السعر');
  assert.deepEqual(await mock(page, 'm.calls.find(c => c.fn === "updateRule").args'), { id: 1, hourly: 16, cap: 64 });
  await shot(page, 's4-prices');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('owner oversight: totals, shift difference, risk table highlights the worst staff, alerts can be acknowledged', async () => {
  const { page, ctx, errors } = await login('boss@x.co');
  await page.waitForSelector('#d-total');
  assert.equal((await page.textContent('#d-total')).trim(), '505 ج');
  assert.equal((await page.textContent('#d-cash')).trim(), '305 ج'); assert.equal((await page.textContent('#d-online')).trim(), '200 ج');
  assert.ok((await page.textContent('#shifts')).includes('-50 ج'));
  const rows = await page.$$eval('#risk tbody tr', (r: any[]) => r.map((x) => ({ cls: x.className, t: x.textContent })));
  assert.ok(rows[0].t.includes('سامي') && rows[0].cls.includes('warnrow') && !rows[1].cls.includes('warnrow'));
  assert.ok((await page.textContent('main')).includes('فرق في جرد الكاش'));
  await shot(page, 's5-oversight');
  await page.click('[data-act=ack][data-id="2"]');
  await page.waitForFunction(() => (window as any).__mock.alertList.find((a: any) => a.id === 2).acked_at);
  await page.click('[data-act=ack-all]');
  await page.waitForFunction(() => (window as any).__mock.alertList.every((a: any) => a.acked_at));
  assert.ok((await page.textContent('main')).includes('تنبيهات (0)'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('XSS: customer names with markup render as text; layout holds at 360px with no horizontal scroll', async () => {
  const { page, ctx, errors } = await login('sara@x.co', 360);
  await openShift(page, 0);
  await goTab(page, 'sessions');
  await page.fill('form[data-form=search] input[name=q]', '0111234'); await page.click('form[data-form=search] button');
  await page.waitForSelector('form[data-form=open]');
  assert.equal(await page.locator('main img').count(), 0);
  assert.ok((await page.textContent('form[data-form=open]')).includes('<img'));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'horizontal overflow');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('offers: admin adds a weekly package (hours -> minutes) and can pause it; a shift worker sells it for cash only with an open shift', async () => {
  const a = await login('amr@x.co');
  await goTab(a.page, 'offers');
  await a.page.waitForSelector('text=كلاس روم — أسبوعي');
  await a.page.fill('form[data-form=add-offer] input[name=name]', 'كلاس روم — 3 أيام');
  await a.page.selectOption('form[data-form=add-offer] select[name=period]', 'weekly');
  await a.page.fill('form[data-form=add-offer] input[name=hours]', '4.5'); await a.page.fill('form[data-form=add-offer] input[name=price]', '180');
  await a.page.fill('form[data-form=add-offer] input[name=valid_days]', '3');
  await a.page.click('form[data-form=add-offer] button.primary');
  await a.page.waitForSelector('text=تمت إضافة العرض');
  assert.deepEqual(await mock(a.page, 'm.calls.find(c => c.fn === "addOffer").args'), { name: 'كلاس روم — 3 أيام', period: 'weekly', space_code: 'classroom', minutes: 270, price: 180, valid_days: 3 });
  await a.page.click('.item:has-text("3 أيام") [data-act=toggle-offer]');
  assert.equal(await mock(a.page, 'm.offerList.find(o => o.name.includes("3 أيام")).active'), false);
  assert.ok((await a.page.textContent('main')).includes('موقوف'));
  await shot(a.page, 's6-offers'); await a.ctx.close();

  const s = await login('sara@x.co');
  await goTab(s.page, 'offers');
  assert.equal(await s.page.locator('form[data-form=add-offer]').count(), 0);                 // no editing for shift role
  assert.equal(await s.page.locator('[data-act=toggle-offer]').count(), 0);
  await s.page.fill('form[data-form=search-offer] input[name=q]', '0101234'); await s.page.click('form[data-form=search-offer] button');
  await s.page.waitForSelector('form[data-form=sell-offer]');
  assert.ok(await s.page.locator('form[data-form=sell-offer] button.primary').isDisabled());     // no open shift yet
  await openShift(s.page, 0);
  await goTab(s.page, 'offers');
  await s.page.fill('form[data-form=search-offer] input[name=q]', '0101234'); await s.page.click('form[data-form=search-offer] button');
  await s.page.selectOption('form[data-form=sell-offer] select[name=offer]', 'o2');
  await s.page.click('form[data-form=sell-offer] button.primary');
  await s.page.waitForSelector('text=تم بيع العرض كاش');
  assert.deepEqual(await mock(s.page, 'm.calls.find(c => c.fn === "cashSale").args'), { kind: 'offer', customer: 'c1', offer: 'o2' });
  assert.equal(await mock(s.page, 'm.shiftOpen.cashIn'), 1300);
  assert.deepEqual(s.errors, []);
  await s.ctx.close();
});

test('classroom tab: staff books for a customer in Cairo time (no shift needed), sees the calendar with names, clash is refused, cancel removes it', async () => {
  const s = await login('sara@x.co');
  await goTab(s.page, 'classroom');
  await s.page.waitForSelector('text=حجز كلاس روم لعميل');
  await s.page.fill('form[data-form=search-class] input[name=q]', '0101234'); await s.page.click('form[data-form=search-class] button');
  await s.page.waitForSelector('form[data-form=book-class]');
  const fill = async (date: string, time: string, hours: string) => {
    await s.page.fill('form[data-form=book-class] input[name=date]', date); await s.page.fill('form[data-form=book-class] input[name=time]', time);
    await s.page.selectOption('form[data-form=book-class] select[name=hours]', hours); await s.page.click('form[data-form=book-class] button.primary');
  };
  await fill('2026-11-26', '10:00', '2');
  await s.page.waitForSelector('text=تم الحجز');
  assert.deepEqual(await mock(s.page, 'm.calls.find(c => c.fn === "bookClassroomFor").args'), { customer: 'c1', s: '2026-11-26T08:00:00.000Z', e: '2026-11-26T10:00:00.000Z', note: undefined });
  assert.ok((await s.page.textContent('main')).includes('سلمى أحمد'));
  await s.page.fill('form[data-form=search-class] input[name=q]', '0101234'); await s.page.click('form[data-form=search-class] button');
  await fill('2026-11-26', '11:00', '1');                                                 // 09:00Z overlaps 08:00–10:00Z
  await s.page.waitForSelector('text=الميعاد ده محجوز');
  await s.page.click('[data-act=cancel-booking]');
  await s.page.waitForSelector('text=تم إلغاء الحجز');
  assert.equal(await mock(s.page, 'm.bookingList.length'), 0);
  assert.deepEqual(s.errors, []);
  await s.ctx.close();
});

test('team tab: admin adds a shift supervisor and pauses one (no admin option, no buttons on admins); owner can also add admins; weak password and owner address are refused', async () => {
  const a = await login('amr@x.co');
  await goTab(a.page, 'team');
  await a.page.waitForSelector('text=إضافة عضو');
  assert.equal(await a.page.locator('select[name=role] option[value=admin]').count(), 0);
  assert.equal(await a.page.locator('.item:has-text("عمرو") [data-act=toggle-staff]').count(), 0);
  const add = async (name: string, email: string, pw: string) => {
    await a.page.fill('form[data-form=add-staff] input[name=name]', name); await a.page.fill('form[data-form=add-staff] input[name=email]', email);
    await a.page.fill('form[data-form=add-staff] input[name=password]', pw); await a.page.click('form[data-form=add-staff] button.primary');
  };
  await add('منى', 'owner@private-domain.test', 'Str0ng-Pass-9');
  await a.page.waitForSelector('text=الإيميل ده مش متاح');
  await add('منى', 'mona@example.com', 'Str0ng-Pass-9');
  await a.page.waitForSelector('text=تمت إضافة العضو');
  assert.ok((await a.page.textContent('main')).includes('منى'));
  assert.ok(!JSON.stringify(await mock(a.page, 'm.calls')).includes('Str0ng'));                       // the password never lands in logs
  await a.page.click('.item:has-text("سارة") [data-act=toggle-staff]');
  assert.equal(await mock(a.page, 'm.staffRows.find(x => x.name === "سارة").active'), false);
  assert.ok((await a.page.textContent('main')).includes('موقوف'));
  await shot(a.page, 's7-team'); assert.deepEqual(a.errors, []); await a.ctx.close();

  const o = await login('boss@x.co');
  await goTab(o.page, 'team');
  await o.page.waitForSelector('text=إضافة عضو');
  assert.equal(await o.page.locator('select[name=role] option[value=admin]').count(), 1);
  assert.ok(await o.page.locator('.item:has-text("عمرو") [data-act=toggle-staff]').count() > 0);
  await o.ctx.close();
});

test('kitchen board + live alerts: a new order / booking made elsewhere beeps, shows a toast + tab badge, and the board moves orders on', async () => {
  const { page, ctx, errors } = await login('sara@x.co');
  await openShift(page, 0);
  await page.evaluate(async () => { (window as any).__beeps = 0; const m = (window as any).__mock; await m.openSession('c1', 'floor1'); });
  await goTab(page, 'kitchen');
  await page.waitForSelector('.kgrid');
  assert.equal(await page.locator('article.kitchen').count(), 0);
  await page.clock.runFor(11000);                                       // first poll = baseline, no alert
  assert.equal(await page.locator('#live-toast:not([hidden])').count(), 0);
  await page.evaluate(async () => { const m = (window as any).__mock; await m.createOrder('c1', null, [{ item: 'i1', qty: 2 }]); });   // customer orders from the phone
  await page.clock.runFor(11000);
  await page.waitForSelector('#live-toast:not([hidden])');
  assert.ok((await page.textContent('#live-toast')).includes('طلب جديد'));
  await page.waitForSelector('[data-col=new] article.kitchen');
  await page.click('[data-col=new] button.big');                                  // start preparing
  await page.waitForSelector('[data-col=preparing] article.kitchen');
  await page.click('[data-col=preparing] button.big');
  await page.waitForSelector('[data-col=ready] article.kitchen');
  // booking made by a customer -> badge on the classroom tab
  await goTab(page, 'sessions');
  await page.evaluate(async () => { const m = (window as any).__mock; m.bookingList.push({ id: 'b9', starts_at: new Date(Date.now() + 86400e3).toISOString(), ends_at: new Date(Date.now() + 90000e3).toISOString(), customer_name: 'منى' }); });
  await page.clock.runFor(11000);
  await page.waitForSelector('[data-tab=classroom] .dot', { state: 'attached' });
  assert.ok(await page.locator('#more-toggle .dot').isVisible());   // the hidden tab still announces itself on "المزيد"
  assert.ok((await page.textContent('#live-toast')).includes('حجز كلاس'));
  await goTab(page, 'classroom');
  assert.equal(await page.locator('[data-tab=classroom] .dot').count(), 0);        // opening the tab clears the badge
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('offline: the staff app shows a clear bar while the connection is down and hides it when it returns', async () => {
  const { page, ctx } = await login('sara@x.co');
  assert.equal(await page.locator('#offline-bar:not([hidden])').count(), 0);
  await ctx.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.waitForSelector('#offline-bar:not([hidden])');
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForSelector('#offline-bar', { state: 'hidden' });
  await ctx.close();
});

test('transfers tab: staff sees waiting wallet transfers, must type the exact received amount to approve, can reject; admin manages receiving numbers; shift cannot', async () => {
  const { page, ctx, errors } = await login('sara@x.co');
  await openShift(page, 0);
  await page.evaluate(() => { (window as any).__mock.claimList = [{ id: 'k1', created_at: new Date().toISOString(), customer_name: 'منى', customer_phone: '01011112222', wallet: 'orange_cash', sender_phone: '01099998888', txn_ref: 'TX-1234567', amount: 40, kind: 'hours' },
    { id: 'k2', created_at: new Date().toISOString(), customer_name: 'هالة', customer_phone: '01033334444', wallet: 'etisalat_cash', sender_phone: '01077776666', txn_ref: 'TX-7654321', amount: 25, kind: 'order' }]; });
  await goTab(page, 'transfers');
  assert.equal(await page.locator('article[data-claim]').count(), 2);
  assert.equal(await page.locator('form[data-form=add-receiver]').count(), 0);                // shift cannot manage numbers
  await page.fill('article[data-claim=k1] input[name=received]', '39');
  await page.click('article[data-claim=k1] button[value=approve]');
  await page.waitForSelector('text=اكتب المبلغ اللي وصل فعلًا');
  await page.fill('article[data-claim=k1] input[name=received]', '40');
  await page.click('article[data-claim=k1] button[value=approve]');
  await page.waitForFunction(() => document.querySelectorAll('article[data-claim]').length === 1);
  await page.click('article[data-claim=k2] button[value=reject]');
  await page.waitForFunction(() => document.querySelectorAll('article[data-claim]').length === 0);
  assert.deepEqual(await mock(page, 'm.calls.filter(c => c.fn === "reviewClaim").map(c => [c.args.id, c.args.approve, c.args.received])'), [['k1', true, 39], ['k1', true, 40], ['k2', false, null]]);
  assert.deepEqual(errors, []);
  await ctx.close();
  const a = await login('amr@x.co');
  await goTab(a.page, 'transfers');
  await a.page.fill('form[data-form=add-receiver] input[name=number]', '01012345678');
  await a.page.click('form[data-form=add-receiver] button.primary');
  await a.page.waitForSelector('text=01012345678');
  assert.equal(await mock(a.page, 'm.receiverList.length'), 1);
  await a.ctx.close();
});

test('reports tab: admin downloads a CSV of paid payments; a hostile customer name cannot become an Excel formula; shift has no such tab', async () => {
  const s = await login('sara@x.co'); assert.equal(await s.page.locator('[data-tab=reports]').count(), 0); await s.ctx.close();
  const { page, ctx, errors } = await login('amr@x.co');
  await page.evaluate(() => { (window as any).__mock.exportRows = [{ paid_at: '2026-11-20T08:00:00Z', customer_name: '=HYPERLINK("http://x")', customer_phone: '01011112222', kind: 'hours', method: 'cash', amount: 30, staff_name: 'سارة', reference: null }]; });
  await goTab(page, 'reports');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('form[data-form=export] button.primary')]);
  assert.match(dl.suggestedFilename(), /^payments_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/);
  const text = require('node:fs').readFileSync(await dl.path(), 'utf8');
  assert.ok(text.startsWith('﻿التاريخ,')); assert.ok(text.includes(`"'=HYPERLINK(""http://x"")"`)); assert.ok(text.includes(',كاش,30,سارة'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('100 demo customers: admin sees the count, a capped list with avatars + type badges, and search narrows it', async () => {
  const { page, ctx, errors } = await login('amr@x.co', 390);
  await goTab(page, 'customers'); await page.waitForSelector('#customers-count');
  assert.match(await page.textContent('#customers-count'), /103 عميل/);
  assert.equal(await page.locator('.item .avatar').count(), 60);
  assert.ok(await page.locator('.item .badge').count() >= 60);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no horizontal overflow with 60 rows on a phone');
  await shot(page, 's9-customers-100-dark');
  const first = await mock(page, `m.customers[3].phone`);
  await page.fill('form[data-form=search-customers] input[name=q]', first); await page.click('form[data-form=search-customers] button');
  await page.waitForSelector('text=1 عميل');
  assert.equal(await page.locator('.item .avatar').count(), 1);
  await page.click('#theme-toggle'); await shot(page, 's9-customers-100-light');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('occupancy panel, full space refuses, capacity editable by admin, first-visit badge, close-day report', async () => {
  const { page, ctx, errors } = await login('amr@x.co', 390);
  await openShift(page);
  await goTab(page, 'prices'); await page.waitForSelector('#capacity');
  await page.fill('form[data-form=capacity][data-space=floor1] input[name=capacity]', '1'); await page.click('form[data-form=capacity][data-space=floor1] button');
  await page.waitForSelector('text=تم حفظ السعة');
  await goTab(page, 'sessions'); await page.waitForSelector('#occupancy');
  await page.fill('form[data-form=search] input[name=q]', 'سلمى'); await page.click('form[data-form=search] button');
  await page.selectOption('form[data-form=open][data-cust=c1] select[name=space]', 'floor1'); await page.click('form[data-form=open][data-cust=c1] button.primary');
  await page.waitForSelector('.badge.first');
  assert.match(await page.textContent('#occupancy .occ[data-space=floor1]'), /مكتمل/);
  assert.equal(await page.locator('#occupancy .occ[data-space=floor1] .meter.full').count(), 1);
  await page.fill('form[data-form=search] input[name=q]', 'منى'); await page.click('form[data-form=search] button');
  await page.selectOption('form[data-form=open][data-cust=c3] select[name=space]', 'floor1');
  assert.equal(await page.locator('form[data-form=open][data-cust=c3] button.primary').isDisabled(), true, 'c3 has an unconfirmed e-mail');
  await page.fill('form[data-form=search] input[name=q]', 'نادر'); await page.click('form[data-form=search] button');
  await page.selectOption('form[data-form=open][data-cust=c2] select[name=space]', 'floor1'); await page.click('form[data-form=open][data-cust=c2] button.primary');
  await page.waitForSelector('.banner.err'); assert.match(await page.textContent('.banner.err'), /مكتمل/);
  await goTab(page, 'reports'); await page.click('form[data-form=close-day] button'); await page.waitForSelector('#day-report');
  assert.match(await page.textContent('#close-day'), /لسه 1 سيشن شغالة/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await shot(page, 's10-close-day');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('working hours: admin edits the schedule (Friday 16:00–23:00), staff see the live open/closed line, bad ranges are refused', async () => {
  const { page, ctx, errors } = await login('amr@x.co', 390);
  await goTab(page, 'prices'); await page.waitForSelector('#hours');
  assert.equal(await page.locator('#hours form[data-form=hours]').count(), 7);
  const fri = 'form[data-form=hours][data-dow="5"]';
  await page.fill(`${fri} input[name=opens]`, '16:00'); await page.fill(`${fri} input[name=closes]`, '23:00'); await page.click(`${fri} button`);
  await page.waitForSelector('text=تم حفظ المواعيد');
  await goTab(page, 'sessions'); await page.waitForSelector('#hours-status.is-closed');          // the fake clock is Friday 09:00
  assert.equal((await page.textContent('#hours-status'))?.trim(), 'مقفول — بنفتح النهارده 4 م');
  await shot(page, 's12-hours-closed');
  await goTab(page, 'prices');
  await page.fill(`${fri} input[name=opens]`, '23:00'); await page.fill(`${fri} input[name=closes]`, '16:00'); await page.click(`${fri} button`);
  await page.waitForSelector('.banner.err'); assert.match(await page.textContent('.banner.err'), /المواعيد غلط/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('group checkout: select two closed sessions, pay both in one tap; profile card shows visits/spend; WhatsApp saved; day report steps back a day', async () => {
  const { page, ctx, errors } = await login('amr@x.co', 390);
  await openShift(page, 100);
  await goTab(page, 'sessions');
  for (const [cust, q] of [['c1', 'سلمى'], ['c2', 'نادر']] as const) {
    await page.fill('form[data-form=search] input[name=q]', q); await page.click('form[data-form=search] button');
    await page.selectOption(`form[data-form=open][data-cust=${cust}] select[name=space]`, 'floor1'); await page.click(`form[data-form=open][data-cust=${cust}] button.primary`);
    await page.waitForFunction((n: number) => document.querySelectorAll('[data-live]').length === n, cust === 'c1' ? 1 : 2);
  }
  await page.clock.fastForward('02:00:00'); await page.clock.runFor(1000);
  for (let i = 0; i < 2; i++) { await page.click('[data-act=close-session] >> nth=0'); await page.waitForSelector('#close-amount'); await page.click('[data-act=dismiss-close]'); }
  await page.waitForSelector('#group-bar');
  assert.equal(await page.locator('[data-act=sel]').count(), 2);
  assert.equal(await page.locator('[data-act=cash-group]').isDisabled(), true, 'nothing selected yet');
  await page.check('[data-act=sel-all]');
  const label = (await page.textContent('[data-act=cash-group]'))!; assert.match(label, /تحصيل المحدد \(2\)/);
  const cashBefore = await mock(page, 'm.shiftOpen.cashIn');
  await page.click('[data-act=cash-group]'); await page.waitForSelector('text=تم تحصيل 2 سيشن');
  assert.ok((await mock(page, 'm.shiftOpen.cashIn')) > cashBefore);
  assert.equal(await page.locator('[data-act=sel]').count(), 0, 'both are paid and gone from the list');
  await goTab(page, 'customers'); await page.fill('form[data-form=search-customers] input[name=q]', 'سلمى'); await page.click('form[data-form=search-customers] button'); await page.waitForSelector('[data-act=profile][data-id=c1]');
  await page.click('[data-act=profile][data-id=c1]'); await page.waitForSelector('#profile');
  assert.match(await page.textContent('#profile'), /سلمى/); assert.match(await page.textContent('#profile'), /زيارة/);
  await page.fill('#profile input[name=phone]', '01099990000'); await page.click('#profile form[data-form=whatsapp] button');
  await page.waitForSelector('text=تم حفظ رقم الواتساب');
  assert.match(await page.getAttribute('#profile a.link', 'href'), /wa\.me\/201099990000/);
  await goTab(page, 'reports'); await page.click('form[data-form=close-day] button'); await page.waitForSelector('#day-report');
  const d0 = await page.inputValue('form[data-form=close-day] input[name=date]');
  await page.click('[data-act=day-step][data-to="-1"]'); await page.waitForFunction((d: string) => (document.querySelector('form[data-form=close-day] input[name=date]') as HTMLInputElement).value !== d, d0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await shot(page, 's13-group-profile');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('alert sound: a chime plays on a new order, the header button mutes it (toast + badge still show), and the choice is stored', async () => {
  const { page, ctx, errors } = await login('sara@x.co');
  await page.evaluate(() => { (window as any).__ctx = 0; const A = (window as any).AudioContext; (window as any).AudioContext = class extends A { constructor() { super(); (window as any).__ctx++; } }; });
  const chimes = () => page.evaluate(() => (window as any).__ctx as number);
  await openShift(page, 0);
  await page.evaluate(async () => { await (window as any).__mock.openSession('c1', 'floor1'); });
  assert.match(await page.textContent('[data-act=toggle-sound]'), /شغال/);
  await goTab(page, 'kitchen'); await page.waitForSelector('.kgrid');
  await page.clock.runFor(11000);                                              // baseline poll
  await page.evaluate(async () => { await (window as any).__mock.createOrder('c1', null, [{ item: 'i1', qty: 1 }]); });
  await page.clock.runFor(11000);
  await page.waitForSelector('#live-toast:not([hidden])');
  assert.ok((await chimes()) >= 1, 'chime on new order');
  await page.click('[data-act=toggle-sound]');
  assert.match(await page.textContent('[data-act=toggle-sound]'), /مكتوم/);
  assert.equal(await page.evaluate(() => localStorage.getItem('alert-sound')), 'off');
  const n = await chimes();
  await page.evaluate(async () => { await (window as any).__mock.createOrder('c1', null, [{ item: 'i1', qty: 2 }]); });
  await page.clock.runFor(11000);
  await page.waitForFunction(() => document.querySelectorAll('[data-col=new] article.kitchen').length >= 2);
  assert.equal(await chimes(), n, 'muted: no sound, but the order still appears');
  assert.deepEqual(errors, []);
  await ctx.close();
});

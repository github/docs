// End-to-end QR check-in with a SIMULATED CAMERA: Chromium is fed a video file that shows the QR, the staff app really decodes it with jsQR.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { makeCode } from '../apps/shared/checkin';

const { chromium } = require('playwright'); const { PNG } = require('pngjs');
const ROOT = join(__dirname, '..'); const WORK = mkdtempSync(join(tmpdir(), 'qr-ui-'));
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const servers: Server[] = []; const bases: Record<string, string> = {}; let camera: any, noCamera: any;

const serve = async (dist: string) => {
  const s = createServer((req, res) => { const path = (req.url ?? '/').split('?')[0]!; const p = join(dist, path === '/' ? 'index.html' : path);
    if (!p.startsWith(dist) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p)); });
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)); servers.push(s); return `http://127.0.0.1:${(s.address() as any).port}/`;
};
/** QR text -> a looping .y4m "camera" file (white margin, 640x480) */
async function cameraFile(text: string, name: string) {
  const png = join(WORK, `${name}.png`), y4m = join(WORK, `${name}.y4m`);
  await QRCode.toFile(png, text, { errorCorrectionLevel: 'M', margin: 2, width: 420 });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-t', '2', '-vf', 'pad=640:480:(ow-iw)/2:(oh-ih)/2:white,fps=10,format=yuv420p', y4m]);
  return y4m;
}
const launch = (y4m: string | null) => chromium.launch({ args: y4m ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`] : ['--use-fake-ui-for-media-stream'] });

before(async () => {
  for (const app of ['staff-app', 'customer-pwa']) execFileSync('node', ['scripts/build-pwa.mjs', `--app=${app}`, '--mock'], { cwd: ROOT, stdio: 'pipe' });
  bases.staff = await serve(join(ROOT, 'apps/staff-app/dist-mock')); bases.customer = await serve(join(ROOT, 'apps/customer-pwa/dist-mock'));
  camera = await launch(await cameraFile(await makeCode('c1'), 'good'));
});
after(async () => { await camera?.close(); await noCamera?.close(); servers.forEach((s) => s.close()); });

async function staffPage(browser: any, who = 'sara@x.co') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, locale: 'ar-EG', permissions: ['camera'] }); const page = await ctx.newPage();
  const errors: string[] = []; page.on('pageerror', (e: Error) => errors.push(e.message));
  await page.goto(bases.staff);
  await page.waitForSelector('form[data-form=login]'); await page.fill('input[name=email]', who); await page.fill('input[name=password]', 'pw'); await page.click('form[data-form=login] button');
  await page.waitForSelector('nav.tabs'); return { page, ctx, errors };
}

test('staff scans a customer QR with the (simulated) camera -> customer identified -> session opened', async () => {
  const { page, ctx, errors } = await staffPage(camera);
  await page.click('[data-tab=shift]'); await page.fill('input[name=cash]', '100'); await page.click('form[data-form=start-shift] button.primary'); await page.waitForSelector('text=الشيفت الحالي');
  await page.click('[data-tab=sessions]'); await page.click('[data-act=scan-start]');
  await page.waitForSelector('#scan-video');
  await page.waitForSelector('text=تم التعرف على سلمى', { timeout: 20000 });
  assert.equal(await page.locator('#scan').count(), 0, 'the camera is released once a code is read');
  assert.equal(await page.locator('form[data-form=open][data-cust=c1]').count(), 1);
  assert.match(await page.textContent('.banner.ok'), /أول زيارة/);
  await page.click('form[data-form=open][data-cust=c1] button.primary'); await page.waitForSelector('[data-live]');
  assert.match(await page.textContent('table'), /سلمى/);
  assert.deepEqual(errors, []); await ctx.close();
});

test('a QR that is not ours (or tampered) is refused with an Arabic message and opens nothing', async () => {
  const bad = await launch(await cameraFile('https://evil.example/pay', 'evil'));
  try {
    const { page, ctx } = await staffPage(bad, 'amr@x.co');
    await page.click('[data-act=scan-start]'); await page.waitForSelector('text=الكود ده مش صحيح', { timeout: 15000 });
    assert.equal(await page.locator('form[data-form=open]').count(), 0); assert.equal(await page.locator('#scan').count(), 0, 'camera released');
    await ctx.close();
  } finally { await bad.close(); }
});

test('no camera / permission denied: friendly message, phone search still works', async () => {
  noCamera = await chromium.launch();                                      // no fake device: getUserMedia fails
  const ctx = await noCamera.newContext({ viewport: { width: 390, height: 800 }, locale: 'ar-EG' }); const page = await ctx.newPage();
  await page.goto(bases.staff);
  await page.waitForSelector('form[data-form=login]'); await page.fill('input[name=email]', 'sara@x.co'); await page.fill('input[name=password]', 'pw'); await page.click('form[data-form=login] button');
  await page.waitForSelector('nav.tabs'); await page.click('[data-act=scan-start]');
  await page.waitForSelector('.banner.err:has-text("كاميرا")', { timeout: 20000 });
  await page.fill('form[data-form=search] input[name=q]', '0101234'); await page.click('form[data-form=search] button'); await page.waitForSelector('form[data-form=open]');
  await ctx.close();
});

test('customer app shows the personal QR; decoding the pixels gives the exact code staff accept (full loop, no shortcuts)', async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 390, height: 1400 }, deviceScaleFactor: 2, locale: 'ar-EG' }); const page = await ctx.newPage();   // tall: the fixed tab bar must not sit on top of the code while we read its pixels
  await page.goto(bases.customer); await page.waitForSelector('text=أهلاً بيك');
  await page.evaluate(() => { const m = (window as any).__mock; m.seedCustomer({ name: 'سلمى أحمد', phone: '01012345678', email: 'salma@example.com', type: 'student' }); m.me = m.customers[0]; m.authed = true; (window as any).__reopen(); });
  await page.click('#checkin summary');          // the code sits behind one tap so "start a session" stays first
  await page.waitForSelector('#checkin .qr svg'); await page.waitForTimeout(600);   // let the card's entrance animation finish before reading pixels
  const code = await page.getAttribute('#checkin .qr', 'data-code'); assert.match(code!, /^WS1\..+\.[0-9a-f]{6}$/);
  const buf = await page.locator('#checkin .qr svg').screenshot(); const png = PNG.sync.read(buf);
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.equal(decoded?.data, code);
  await ctx.close(); await browser.close();
});

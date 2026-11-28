import { test } from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { chromium } = require('playwright');

test('QR poster: refuses non-https; the printed QR really decodes (rendered in Chromium) to the exact app URL; text is escaped', async () => {
  const { posterSvg } = await import('../scripts/make-qr.mjs' as string);
  await assert.rejects(posterSvg('http://insecure.example'), /https/);
  await assert.rejects(posterSvg('javascript:alert(1)'), /https/);
  const url = 'https://workspace.example.com/?src=qr';
  const svg: string = await posterSvg(url, '<b>Orca & Co</b>');
  assert.ok(!svg.includes('<b>Orca')); assert.ok(svg.includes('&lt;b&gt;Orca &amp; Co'));

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
    await page.setContent(`<body style="margin:0;background:#fff">${svg}</body>`);
    const shot = await page.locator('svg').screenshot();
    // decode from raw pixels via the browser canvas (no extra dependency)
    const px = await page.evaluate(async (b64: string) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
      return { w: c.width, h: c.height, d: Array.from(g.getImageData(0, 0, c.width, c.height).data) };
    }, shot.toString('base64'));
    const res = jsQR(Uint8ClampedArray.from(px.d), px.w, px.h);
    assert.equal(res?.data, url);
  } finally { await browser.close(); }
});

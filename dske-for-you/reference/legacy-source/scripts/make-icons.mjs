// Renders each app's icon.svg to the PNGs a PWA needs (192, 512, maskable 512, apple-touch 180).  usage: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
for (const app of ['customer-pwa', 'staff-app']) {
  const svg = readFileSync(`apps/${app}/icon.svg`, 'utf8');
  const bg = (svg.match(/fill="(#[0-9a-fA-F]{3,8})"/) ?? [])[1] ?? '#0f766e';
  for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 0.12], ['apple-touch-icon.png', 180, 0]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    const inner = Math.round(size * (1 - pad * 2));
    await p.setContent(`<body style="margin:0;background:${bg};display:grid;place-items:center;width:${size}px;height:${size}px"><img style="width:${inner}px;height:${inner}px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
    writeFileSync(`apps/${app}/${name}`, await p.screenshot({ type: 'png' }));
    await p.close();
  }
}
await b.close(); console.log('icons written');

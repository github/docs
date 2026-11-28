// Replaces the default Capacitor icons in the Android + iOS projects with the apps' own icon.  usage: node scripts/make-native-icons.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const APPS = { customer: 'customer-pwa', staff: 'staff-app' };
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const b = await chromium.launch();
async function png(svg, bg, size, { scale = 1, round = false, transparent = false } = {}) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  const inner = Math.round(size * scale), data = Buffer.from(svg).toString('base64');
  await p.setContent(`<body style="margin:0;width:${size}px;height:${size}px;background:${transparent ? 'transparent' : bg};display:grid;place-items:center;${round ? 'border-radius:50%;overflow:hidden;' : ''}"><img style="width:${inner}px;height:${inner}px" src="data:image/svg+xml;base64,${data}"></body>`);
  const buf = await p.screenshot({ type: 'png', omitBackground: transparent }); await p.close(); return buf;
}
for (const [app, src] of Object.entries(APPS)) {
  const svg = readFileSync(`apps/${src}/icon.svg`, 'utf8'), bg = (svg.match(/fill="(#[0-9a-fA-F]{3,8})"/) ?? [])[1];
  const res = `packaging/${app}/android/app/src/main/res`;
  if (existsSync(res)) {
    for (const [d, k] of Object.entries(DENS)) {
      writeFileSync(`${res}/mipmap-${d}/ic_launcher.png`, await png(svg, bg, Math.round(48 * k)));
      writeFileSync(`${res}/mipmap-${d}/ic_launcher_round.png`, await png(svg, bg, Math.round(48 * k), { round: true }));
      writeFileSync(`${res}/mipmap-${d}/ic_launcher_foreground.png`, await png(svg, bg, Math.round(108 * k), { scale: 0.62, transparent: true }));
    }
    writeFileSync(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${bg}</color>\n</resources>\n`);
  }
  const ios = `packaging/${app}/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`;
  if (existsSync(ios)) writeFileSync(ios, await png(svg, bg, 1024));
}
await b.close(); console.log('native icons written');

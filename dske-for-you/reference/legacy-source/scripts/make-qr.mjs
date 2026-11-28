// Printable QR poster (SVG) for the entrance / tables:  node scripts/make-qr.mjs --url=https://app.example.com [--name="اسم المكان"] [--out=out/qr-poster.svg]
// ONE QR code -> the customer app (registration, session, menu). Wi-Fi access is gated server-side, so no Wi-Fi password is printed.
import QRCode from 'qrcode';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? '').slice(k.length + 3) || d;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function posterSvg(url, name = 'Work Space') {
  if (!/^https:\/\/[^\s]+$/.test(url)) throw new Error('--url must be an https:// address');
  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size, cell = 10, quiet = 4, size = (n + quiet * 2) * cell;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(x, y)) d += `M${(x + quiet) * cell} ${(y + quiet) * cell}h${cell}v${cell}h-${cell}z`;
  const W = 700, ox = (W - size) / 2, H = size + 330;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" direction="rtl" font-family="Cairo, Tahoma, Arial, sans-serif">
<rect width="${W}" height="${H}" fill="#fff"/>
<text x="${W / 2}" y="80" text-anchor="middle" font-size="48" font-weight="700" fill="#111">${esc(name)}</text>
<text x="${W / 2}" y="130" text-anchor="middle" font-size="28" fill="#333">امسح الكود — سجّل مرة واحدة وابدأ</text>
<g transform="translate(${ox} 160)"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></g>
<text x="${W / 2}" y="${size + 220}" text-anchor="middle" font-size="26" fill="#111">واي فاي • عدّاد الساعات • المشروبات والأكل</text>
<text x="${W / 2}" y="${size + 265}" text-anchor="middle" font-size="22" fill="#555">الدخول بعد كده برقم الموبايل فقط</text>
<text x="${W / 2}" y="${size + 305}" text-anchor="middle" font-size="16" fill="#777" direction="ltr">${esc(url)}</text></svg>`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = arg('out', 'out/qr-poster.svg');
  const svg = await posterSvg(arg('url', ''), arg('name', 'Work Space'));
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, svg);
  console.log(`wrote ${out}`);
}

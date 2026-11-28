// Inline SVG QR (no <img>, no inline style: fine under the strict CSP). Black on white with a quiet zone so every scanner can read it.
import QRCode from 'qrcode';
export function qrSvg(text: string, px = 220): string {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' }); const n = qr.modules.size, quiet = 3, size = n + quiet * 2;
  let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(x, y)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${px}" height="${px}" role="img" aria-label="كود الدخول" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${d}" fill="#000000"/></svg>`;
}

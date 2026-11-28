// R4 monogram on a 64×64 grid: the R's leg and the 4's crossbar meet on one baseline — desk + connection point.
// Shared by <BrandMark /> and scripts/make-icons.mjs so the app mark and the store icons never drift apart.
export const R4 = {
  viewBox: "0 0 64 64",
  frame: { x: 9, y: 9, size: 46, radius: 11 },
  strokeWidth: 4.2,
  paths: [
    "M20 19 V45", // R stem
    "M20 19 H29.5 A6.5 6.5 0 0 1 29.5 32 H20", // R bowl
    "M27.5 32 L35 45", // R leg
    "M44.5 19 V45", // 4 stem
    "M44.5 19 L33.5 36.5 H49", // 4 diagonal + crossbar
  ],
  dot: { cx: 49.5, cy: 14.5, r: 2.3 }, // connection point
} as const;

/** Standalone SVG (for icon generation). Colours are passed in so the script reads them from theme.config.js. */
export function r4Svg(opts: { size: number; bg: string; bgDeep: string; copper: string; copperLight: string; rounded: boolean; frame: boolean; padding?: number }) {
  const pad = opts.padding ?? 0;
  const view = 64 + pad * 2;
  const paths = R4.paths.map((d) => `<path d="${d}"/>`).join("");
  const bg = opts.rounded ? `<rect x="${-pad + 2}" y="${-pad + 2}" width="${view - 4}" height="${view - 4}" rx="16" fill="url(#bg)"/>` : `<rect x="${-pad}" y="${-pad}" width="${view}" height="${view}" fill="url(#bg)"/>`;
  const f = R4.frame;
  const frame = opts.frame ? `<rect x="${f.x}" y="${f.y}" width="${f.size}" height="${f.size}" rx="${f.radius}" fill="none" stroke="${opts.copper}" stroke-opacity="0.45" stroke-width="1.6"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.size}" height="${opts.size}" viewBox="${-pad} ${-pad} ${view} ${view}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${opts.bg}"/><stop offset="1" stop-color="${opts.bgDeep}"/></linearGradient>
<linearGradient id="cu" gradientUnits="userSpaceOnUse" x1="16" y1="16" x2="52" y2="48"><stop offset="0" stop-color="${opts.copperLight}"/><stop offset="1" stop-color="${opts.copper}"/></linearGradient></defs>
${opts.bg === "transparent" ? "" : bg}${frame}<g fill="none" stroke="url(#cu)" stroke-width="${R4.strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
<circle cx="${R4.dot.cx}" cy="${R4.dot.cy}" r="${R4.dot.r}" fill="${opts.copperLight}"/></svg>`;
}

// Bundles a web app.   usage: node scripts/build-pwa.mjs [--app=customer-pwa|staff-app] [--mock]
//   production needs SUPABASE_URL + SUPABASE_ANON_KEY in the environment (public values; RLS protects the data)
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const mock = process.argv.includes('--mock');
const app = (process.argv.find((a) => a.startsWith('--app=')) ?? '--app=customer-pwa').slice(6);
if (!['customer-pwa', 'staff-app'].includes(app)) { console.error('unknown app ' + app); process.exit(1); }
const CACHE_NAMES = { 'customer-pwa': 'workspace-shell-v2', 'staff-app': 'staff-shell-v3' };
const src = `apps/${app}`;
const outArg = process.argv.find((a) => a.startsWith('--out='));
const out = outArg ? outArg.slice(6) : join(src, mock ? 'dist-mock' : 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const define = {};
if (!mock) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) { console.error('SUPABASE_URL and SUPABASE_ANON_KEY are required'); process.exit(1); }
  // Refuse placeholder values: an APK/PWA built against example.supabase.co installs fine but can never sign anyone in.
  let host = '';
  try { host = new URL(SUPABASE_URL).hostname; } catch { console.error('SUPABASE_URL is not a valid URL'); process.exit(1); }
  if (!/^https:/i.test(SUPABASE_URL) || /(^|\.)example\.|localhost|\.invalid$|your-project|xxxx/i.test(host) || /^(x+|test|dummy|placeholder|anon|your[-_ ]?key)/i.test(SUPABASE_ANON_KEY)) {
    console.error(`Refusing to build: SUPABASE_URL / SUPABASE_ANON_KEY look like placeholders (${host}). Use the real project values, or pass --mock for a demo build.`);
    process.exit(1);
  }
  define.__SUPABASE_URL__ = JSON.stringify(SUPABASE_URL);
  define.__SUPABASE_ANON_KEY__ = JSON.stringify(SUPABASE_ANON_KEY);
}

await build({
  entryPoints: [join(src, 'src', mock ? 'main-mock.ts' : 'main.ts')],
  outfile: join(out, 'main.js'), bundle: true, minify: !mock, sourcemap: mock, legalComments: mock ? 'inline' : 'none', drop: mock ? [] : ['console', 'debugger'], target: ['es2020'], format: 'iife', define, logLevel: 'info',
});
for (const f of ['index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) cpSync(join(src, f), join(out, f));
// offline shell shared by both apps (apps/shared); bump the version suffix in CACHE_NAMES to invalidate an app's offline cache
if (!mock) for (const f of ['offline.html', 'offline.js']) cpSync(join('apps/shared', f), join(out, f));
if (!mock) writeFileSync(join(out, 'sw.js'), readFileSync('apps/shared/sw.template.js', 'utf8').replace('__CACHE_NAME__', CACHE_NAMES[app]));

// Static-host security headers (Netlify / Cloudflare Pages read `_headers`). Strict CSP: no inline script/style, no eval,
// network only to this origin + your Supabase project; cannot be framed; no referrer; no sensors.
const api = mock ? '' : ` ${new URL(process.env.SUPABASE_URL).origin} ${new URL(process.env.SUPABASE_URL).origin.replace(/^https/, 'wss')}`;
const csp = `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self'${api}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`;
writeFileSync(join(out, '_headers'), `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=${app === 'staff-app' ? '(self)' : '()'}, microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
/sw.js
  Cache-Control: no-cache
`);
// one stylesheet: shared base + the app's own layout rules + the shared luxury theme (later rules win), plus the self-hosted fonts
writeFileSync(join(out, 'styles.css'), readFileSync('apps/shared/base.css', 'utf8') + '\n' + readFileSync(join(src, 'styles.css'), 'utf8') + '\n' + readFileSync('apps/shared/theme.css', 'utf8'));
const FONT_DIR = 'node_modules/@fontsource/ibm-plex-sans-arabic/files';
mkdirSync(join(out, 'fonts'), { recursive: true });
for (const w of [400, 500, 600, 700]) cpSync(join(FONT_DIR, `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`), join(out, 'fonts', `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`));
for (const w of [400, 600, 700]) cpSync(join(FONT_DIR, `ibm-plex-sans-arabic-latin-${w}-normal.woff2`), join(out, 'fonts', `ibm-plex-sans-arabic-latin-${w}-normal.woff2`));
console.log(`built ${out}`);

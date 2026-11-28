// Public landing page: static HTML (no JavaScript at all), generated from the SAME price list and working hours the system enforces.
// Env: VENUE_NAME, APP_URL (customer app), CONTACT_PHONE (optional, Egyptian mobile), OUT (default apps/landing/dist)
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_RULES } from '../packages/pricing-engine/src';
import { DEFAULT_HOURS, DAY_AR, time12 } from '../apps/shared/hours';
import { normalizeEgPhone } from '../supabase/functions/_shared/phone';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const name = process.env.VENUE_NAME?.trim() || 'مساحة العمل';
const appUrl = process.env.APP_URL?.trim() || '/app/';
if (!/^(https:\/\/|\/)/.test(appUrl)) throw new Error('APP_URL must be https://… or a path');
const phone = process.env.CONTACT_PHONE ? normalizeEgPhone(process.env.CONTACT_PHONE) : null;
if (process.env.CONTACT_PHONE && !phone) throw new Error('CONTACT_PHONE is not a valid Egyptian mobile number');
const out = process.env.OUT ?? 'apps/landing/dist';

const rule = (space: string, type: 'student' | 'non_student' | null) => DEFAULT_RULES.find((r) => r.spaceCode === space && r.customerType === type);
const price = (n: number | null | undefined) => (n == null ? '—' : `${n} ج`);
const floorRow = (label: string, space: string) => { const s = rule(space, 'student'), n = rule(space, 'non_student');
  return `<tr><td>${label}</td><td class="num">${price(s?.hourlyRate)}</td><td class="num">${price(n?.hourlyRate)}</td><td class="num">${s?.dayCap || n?.dayCap ? `${s?.dayCap ?? '—'} / ${n?.dayCap ?? '—'} ج` : '—'}</td></tr>`; };
const roomRow = (label: string, space: string) => `<tr><td>${label}</td><td class="num" colspan="3">${price(rule(space, null)?.hourlyRate)} / ساعة</td></tr>`;
const hoursRows = DEFAULT_HOURS.map((h) => `<tr><td>${DAY_AR[h.dow]}</td><td class="num">${h.opens && h.closes ? `${time12(h.opens)} – ${time12(h.closes)}` : '<span class="closed">إجازة</span>'}</td></tr>`).join('');

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(name)} — مساحة عمل مشتركة</title>
  <meta name="description" content="${esc(name)}: مساحات عمل مشتركة بالساعة، أسعار واضحة، دفع بالمحفظة أو كاش، وإنترنت سريع.">
  <meta name="theme-color" content="#0a101c"><link rel="icon" href="icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="styles.css">
</head>
<body>
<main class="land">
  <header class="hero"><h1><bdi>${esc(name)}</bdi></h1><p>مكان هادي تشتغل أو تذاكر فيه بالساعة. بتدفع على قد وقتك بس — وفي آخر اليوم الحساب بيقف عند سقف اليوم.</p>
    <a class="cta" href="${esc(appUrl)}" rel="noopener">ابدأ دلوقتي</a>${phone ? `<a class="cta ghost" dir="ltr" href="https://wa.me/20${phone.slice(1)}" rel="noopener noreferrer">واتساب</a>` : ''}</header>
  <section class="card" id="prices"><h2>الأسعار</h2>
    <table><thead><tr><th>المكان</th><th>طالب / ساعة</th><th>غير طالب / ساعة</th><th>سقف اليوم</th></tr></thead><tbody>
      ${floorRow('الدور الأول — منطقة عامة', 'floor1')}${floorRow('الدور الثاني — بزنس', 'floor2')}
      ${roomRow('غرفة خاصة صغيرة', 'room_small')}${roomRow('غرفة خاصة متوسطة', 'room_medium')}${roomRow('غرفة خاصة كبيرة', 'room_large')}
    </tbody></table><p class="hint">الحساب بالربع ساعة. الكلاس روم بالعروض الأسبوعية والشهرية.</p></section>
  <section class="card" id="hours"><h2>مواعيد العمل</h2><table><tbody>${hoursRows}</tbody></table></section>
  <section class="card" id="how"><h2>إزاي بتشتغل؟</h2><ol class="steps">
    <li><div><b>سجّل مرة واحدة</b><br><span class="hint">بالموبايل والإيميل من الموبايل بتاعك.</span></div></li>
    <li><div><b>ابدأ سيشن واقفلها وقت ما تمشي</b><br><span class="hint">الوقت بيتحسب أوتوماتيك، والواي فاي بيشتغل طول السيشن.</span></div></li>
    <li><div><b>ادفع كاش أو بمحفظتك</b><br><span class="hint">أورنج كاش، فودافون كاش، اتصالات كاش، إنستاباي.</span></div></li></ol></section>
  <footer><bdi>${esc(name)}</bdi> · القاهرة</footer>
</main>
</body>
</html>
`;

rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'fonts'), { recursive: true });
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, 'styles.css'), readFileSync('apps/shared/theme.css', 'utf8') + '\n' + readFileSync('apps/landing/landing.css', 'utf8'));
cpSync('apps/customer-pwa/icon.svg', join(out, 'icon.svg'));
const FONT_DIR = 'node_modules/@fontsource/ibm-plex-sans-arabic/files';
for (const w of [400, 500, 600, 700]) cpSync(join(FONT_DIR, `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`), join(out, 'fonts', `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`));
for (const w of [400, 600, 700]) cpSync(join(FONT_DIR, `ibm-plex-sans-arabic-latin-${w}-normal.woff2`), join(out, 'fonts', `ibm-plex-sans-arabic-latin-${w}-normal.woff2`));
writeFileSync(join(out, '_headers'), `/*
  Content-Security-Policy: default-src 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
`);
console.log(`landing page -> ${out}/index.html`);

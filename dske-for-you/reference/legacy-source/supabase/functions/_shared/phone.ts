// Egyptian mobile number normalisation. Pure (Deno + Node).
// Accepts: 01012345678, +201012345678, 201012345678, 00201012345678, 1012345678, spaces/dashes/dots,
// and Arabic-Indic / Persian digits. Returns the canonical local form 01XXXXXXXXX, or null.

const DIGIT_MAP: Record<string, string> = {};
'٠١٢٣٤٥٦٧٨٩'.split('').forEach((d, i) => (DIGIT_MAP[d] = String(i)));
'۰۱۲۳۴۵۶۷۸۹'.split('').forEach((d, i) => (DIGIT_MAP[d] = String(i)));

export function normalizeEgPhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let s = input.replace(/[٠-٩۰-۹]/g, (d) => DIGIT_MAP[d] ?? d).replace(/[\s\-().]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('0020')) s = s.slice(4);
  else if (s.startsWith('20') && s.length === 12) s = s.slice(2);
  if (/^1[0125][0-9]{8}$/.test(s)) s = '0' + s;
  return /^01[0125][0-9]{8}$/.test(s) ? s : null;
}

export function maskEmail(email: string): string {
  const [u = '', d = ''] = email.split('@');
  return `${u.slice(0, 2)}${'*'.repeat(Math.max(u.length - 2, 1))}@${d}`;
}

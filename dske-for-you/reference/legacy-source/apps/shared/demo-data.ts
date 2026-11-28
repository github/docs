// Deterministic demo customers (seeded PRNG): the same 100 people every time, valid Egyptian mobiles, never real data.
// Used by the staff mock API (`--mock` demo) and by scripts/demo-customers.ts (SQL seed for a Supabase demo project).
export interface DemoCustomer { n: number; name: string; phone: string; email: string; type: 'student' | 'non_student'; }

const FIRST = ['أحمد', 'محمد', 'محمود', 'مصطفى', 'عمر', 'يوسف', 'كريم', 'خالد', 'هادي', 'زياد', 'مازن', 'ياسين', 'سيف', 'آدم', 'تامر', 'طارق', 'حسام', 'أمير', 'وليد', 'عمرو',
  'سلمى', 'نور', 'مريم', 'ياسمين', 'هبة', 'سارة', 'فاطمة', 'جنى', 'ليلى', 'رنا', 'دينا', 'ندى', 'إيمان', 'هدى', 'شروق', 'آية', 'مي', 'لينا', 'رحمة', 'بسمة'];
const LAST = ['السيد', 'عبد الله', 'حسن', 'إبراهيم', 'الشناوي', 'منصور', 'فؤاد', 'رمضان', 'جابر', 'عيسى', 'نصر', 'الجمال', 'شحاتة', 'البنا', 'سليمان', 'عثمان', 'فهمي', 'زكي', 'مرسي', 'عطية', 'الدسوقي', 'عامر', 'غانم', 'صبري', 'الكومي'];
const PREFIX = ['010', '011', '012', '015'];

function prng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function demoCustomers(count = 100, seed = 20261110): DemoCustomer[] {
  const r = prng(seed); const phones = new Set<string>(); const names = new Set<string>(); const out: DemoCustomer[] = [];
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
  while (out.length < count) {
    const name = `${pick(FIRST)} ${pick(LAST)}`; if (names.has(name)) continue;
    // 0xx 7000 0000 + running number: valid, unique, and cannot collide with the numbers the tests use (…12345678, …99999999)
    const phone = `${pick(PREFIX)}7${String(Math.floor(r() * 1e7)).padStart(7, '0')}`; if (phones.has(phone)) continue;
    names.add(name); phones.add(phone); const n = out.length + 1;
    out.push({ n, name, phone, email: `demo.${String(n).padStart(3, '0')}@demo.invalid`, type: r() < 0.62 ? 'student' : 'non_student' });
  }
  return out;
}

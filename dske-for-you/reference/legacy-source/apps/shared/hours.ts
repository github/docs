// Working hours (Cairo wall clock). Pure and shared by both apps; tests/hours-parity.test.ts proves it equals SQL app.is_open().
export interface HoursRow { dow: number; opens: string | null; closes: string | null; }   // dow 0 = Sunday … 5 = Friday; "HH:MM[:SS]"
export const DEFAULT_HOURS: HoursRow[] = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, opens: dow === 5 ? '16:00:00' : '08:30:00', closes: '23:00:00' }));

const parts = (d: Date) => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const get = (t: string) => f.find((p) => p.type === t)?.value ?? '';
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { dow, minutes: (Number(get('hour')) % 24) * 60 + Number(get('minute')) };
};
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function isOpen(hours: HoursRow[], at: Date): boolean {
  const { dow, minutes } = parts(at); const h = hours.find((r) => r.dow === dow);
  return !!h && h.opens != null && h.closes != null && minutes >= toMin(h.opens) && minutes < toMin(h.closes);
}
/** The next moment the place opens (today later, or the next open day). Minute resolution. */
export function nextOpening(hours: HoursRow[], from: Date): { at: Date; dow: number; opens: string } | null {
  for (let m = 0; m <= 8 * 24 * 60; m++) {
    const at = new Date(from.getTime() + m * 60000);
    if (isOpen(hours, at) && (m === 0 || !isOpen(hours, new Date(at.getTime() - 60000)))) { const p = parts(at); return { at, dow: p.dow, opens: hhmm(Math.floor(p.minutes / 60), p.minutes % 60) }; }
  }
  return null;
}
const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
export const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export function time12(t: string): string { const h = Number(t.slice(0, 2)), m = t.slice(3, 5); const hh = h % 12 === 0 ? 12 : h % 12; return `${hh}${m === '00' ? '' : ':' + m} ${h < 12 ? 'ص' : 'م'}`; }
/** One-line status for banners: "مفتوح لحد 11 م" / "مقفول — بنفتح الجمعة 4 م". */
export function statusLine(hours: HoursRow[], now: Date): string {
  const { dow, minutes } = parts(now); const h = hours.find((r) => r.dow === dow);
  if (isOpen(hours, now) && h?.closes) return `مفتوح لحد ${time12(h.closes)}`;
  if (h?.opens && minutes < toMin(h.opens)) return `مقفول — بنفتح النهارده ${time12(h.opens)}`;
  const n = nextOpening(hours, now); return n ? `مقفول — بنفتح ${n.dow === (dow + 1) % 7 ? 'بكرة' : DAY_AR[n.dow]} ${time12(n.opens)}` : 'مقفول';
}

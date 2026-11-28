const HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Every dynamic string that reaches innerHTML goes through this. */
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => HTML[c] ?? c);

export const egp = (n: number): string => {
  const v = Math.round(n * 100) / 100;
  return `${Number.isInteger(v) ? v : v.toFixed(2)} ج`;
};

export function duration(totalMinutes: number): string {
  const m = Math.max(0, Math.floor(totalMinutes));
  const h = Math.floor(m / 60), r = m % 60;
  if (h && r) return `${h} س و ${r} د`;
  return h ? `${h} س` : `${r} د`;
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** Cairo wall-clock date + time ("2026-12-03", "10:00") -> exact ISO instant (handles Egypt's DST). */
export function cairoIso(date: string, time: string): string {
  const offset = (t: number) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
    const g = (k: string) => Number(p.find((x) => x.type === k)!.value);
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - t;
  };
  const guess = Date.parse(`${date}T${time}:00Z`);
  const t1 = guess - offset(guess);
  return new Date(guess - offset(t1)).toISOString();
}
export const slotDay = (iso: string) => new Date(iso).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long' });
export const slotTime = (iso: string) => new Date(iso).toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });

export const KIND_LABEL: Record<string, string> = {
  session: 'سيشن', order: 'طلب مشروبات', hours: 'ساعات مسبقة', day_pass: 'فل داي', offer: 'عرض',
};
export const STATUS_LABEL: Record<string, string> = { pending: 'قيد الدفع', paid: 'مدفوع', failed: 'فشل', refunded: 'مسترد' };

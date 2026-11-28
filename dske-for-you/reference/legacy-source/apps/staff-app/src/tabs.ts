import type { Me } from './api';

// Pure, stateless presentation rules of the staff app (tabs per role, labels, alert wording).
export type Tab = 'sessions' | 'orders' | 'kitchen' | 'transfers' | 'reports' | 'offers' | 'classroom' | 'team' | 'shift' | 'customers' | 'menu' | 'prices' | 'oversight';
export const TAB_LABEL: Record<Tab, string> = { sessions: 'السيشنات', orders: 'الطلبات', kitchen: 'المطبخ', transfers: 'التحويلات', reports: 'التقارير', offers: 'العروض', classroom: 'الكلاس', team: 'الفريق', shift: 'الشيفت', customers: 'العملاء', menu: 'المنيو', prices: 'الأسعار', oversight: 'الرقابة' };
export const NEXT: Record<string, { to: 'preparing' | 'ready' | 'delivered'; label: string } | undefined> = {
  new: { to: 'preparing', label: 'ابدأ التحضير' }, preparing: { to: 'ready', label: 'جاهز' }, ready: { to: 'delivered', label: 'تم التسليم' },
};
export const STATUS_AR: Record<string, string> = { new: 'جديد', preparing: 'قيد التحضير', ready: 'جاهز', delivered: 'تم التسليم' };

/** Tabs per role. The owner has NO shift tab: he never opens shifts and never appears in staff lists. */
export function tabsFor(role: Me['role']): Tab[] {
  if (role === 'shift') return ['sessions', 'orders', 'kitchen', 'transfers', 'offers', 'classroom', 'shift'];
  if (role === 'admin') return ['sessions', 'orders', 'kitchen', 'transfers', 'offers', 'classroom', 'shift', 'customers', 'menu', 'prices', 'reports', 'team'];
  if (role === 'owner') return ['oversight', 'sessions', 'orders', 'kitchen', 'transfers', 'offers', 'classroom', 'customers', 'menu', 'prices', 'reports', 'team'];
  return [];
}
/** Bottom bar shows at most 4 everyday tabs; the rest live behind "المزيد". */
export function primaryTabs(tabs: Tab[]): Tab[] { return (['oversight', 'sessions', 'orders', 'kitchen', 'shift'] as Tab[]).filter((t) => tabs.includes(t)).slice(0, 4); }
/** Owner-readable alert details: Arabic labels, space codes as names, internal ids hidden. */
const DETAIL_AR: Record<string, string> = { expected: 'المتوقع', counted: 'المعدود', difference: 'الفرق', space: 'المكان', old_rate: 'السعر القديم', new_rate: 'السعر الجديد', old_cap: 'الحد اليومي القديم', new_cap: 'الحد اليومي الجديد', amount: 'المبلغ', reason: 'السبب', staff: 'الموظف' };
const HIDDEN_DETAIL = /(^|_)id$/;
export function alertDetail(d: Record<string, unknown>): string {
  return Object.entries(d).filter(([k, v]) => !HIDDEN_DETAIL.test(k) && v != null && v !== '').map(([k, v]) => `${DETAIL_AR[k] ?? k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
}
export const soundLabel = (on: boolean): string => (on ? '🔊<span class="lbl"> الصوت شغال</span>' : '🔇<span class="lbl"> الصوت مكتوم</span>');
export const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

export const KIND_AR: Record<string, string> = { session: 'سيشن', order: 'طلب', hours: 'ساعات', day_pass: 'فل داي', offer: 'عرض' };

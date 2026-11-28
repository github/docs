// Formats owner alerts (Arabic) for email / the in-app owner panel. Pure function — unit tested.
export interface AlertRow { id: number; at: string; kind: string; severity: string; detail: Record<string, unknown>; }

export const ICON: Record<string, string> = { info: 'ℹ️', warn: '⚠️', critical: '🚨' };

export const TITLES: Record<string, string> = {
  cash_mismatch: 'فرق في جرد الكاش',
  unpaid_sessions: 'سيشنات مغلقة بدون دفع',
  repeated_cancellations: 'إلغاءات طلبات متكررة',
  customer_deleted: 'تم حذف عميل',
  product_removed: 'تم حذف/إيقاف منتج',
  price_changed: 'تم تعديل سعر',
  session_time_adjusted: 'تعديل يدوي لوقت سيشن',
  wifi_after_session_closed: 'العميل ما زال متصلاً بالواي فاي بعد إغلاق السيشن',
  wifi_without_session: 'اتصال واي فاي بدون سيشن',
  payment_amount_mismatch: 'مبلغ الدفع الإلكتروني لا يطابق المطلوب',
  payment_unknown_ref: 'دفعة إلكترونية بمرجع غير معروف',
  payment_rejected_non_wallet: 'تم دفع بوسيلة غير محفظة (كارت) — لم يُحتسب، يلزم استرداده',
  booking_cancelled_by_staff: 'إلغاء حجز كلاس روم بواسطة موظف',
  staff_status_changed: 'تغيير حالة موظف',
  classroom_overrun: 'تجاوز ساعات باقة الكلاس روم',
  wallet_claim_pending: 'تحويل محفظة جديد ينتظر المراجعة',
  wallet_claim_approved: 'تم اعتماد تحويل محفظة يدويًا',
  payment_receiver_changed: 'تغيير رقم استلام محفظة',
};

export function formatAlert(a: AlertRow): string {
  const title = TITLES[a.kind] ?? a.kind;
  const lines = Object.entries(a.detail).map(([k, v]) => `• ${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`);
  return `${ICON[a.severity] ?? ''} ${title}\n${lines.join('\n')}\n#${a.id} — ${a.at}`.trim();
}

export async function sendEmail(resendKey: string, from: string, to: string, subject: string, text: string): Promise<void> {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${resendKey}` },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!r.ok) throw new Error(`resend_${r.status}`);
}

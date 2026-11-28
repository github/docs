// Staff / admin / owner app: the UI talks only to this interface (SupabaseStaffApi in production, MockStaffApi in browser tests).
import type { CustomerType, PricingRule } from '../../../packages/pricing-engine/src';

export type Role = 'shift' | 'admin' | 'owner';
export interface Me { role: Role | 'customer'; name: string | null; open_shift_id: string | null; }

export interface Space { code: string; name: string; kind: 'floor' | 'room' | 'classroom'; }
export interface CustomerLite { id: string; name: string; phone: string; email: string; customer_type: CustomerType; email_confirmed: boolean; }
export interface LiveSession { id: string; customer_id: string; space_code: string; opened_at: string; name: string; phone: string; customer_type: CustomerType; }
export interface UnpaidSession { id: string; customer_id: string; name: string; phone: string; space_code: string; amount: number; closed_at: string; }
import type { HoursRow } from '../../shared/hours';
export interface ScannedCustomer { id: string; name: string; phone: string; email: string; customer_type: CustomerType; email_confirmed: boolean; active_session: boolean; first_visit: boolean; }
export interface OccupancyRow { space_code: string; name: string; capacity: number | null; in_use: number; free: number | null; }
export interface CustomerProfile { id: string; name: string; phone: string; whatsapp: string | null; email: string; customer_type: CustomerType; email_confirmed: boolean; member_since: string; visits: number; total_spent: number; avg_minutes: number; last_visit: string | null; favorite_space: string | null; prepaid_minutes: number; unpaid_amount: number; orders: number; active_session: boolean; }
export interface DayReport { date: string; revenue: number; by_space: Record<string, number>; by_method: Record<string, number>; by_kind: Record<string, number>; sessions_opened: number; sessions_still_active: number; unpaid_closed_sessions: number; unpaid_amount: number; new_customers: number; open_shifts: number; cash_in: number; cash_out: number; }
export interface OrderRow { id: string; customer_id: string; customer_name: string; status: 'new' | 'preparing' | 'ready' | 'delivered' | 'cancelled'; payment_status: 'unpaid' | 'paid'; total: number; notes: string | null; created_at: string; items: string; }
export interface WalletClaimRow { id: string; created_at: string; customer_name: string; customer_phone: string; wallet: string; sender_phone: string; txn_ref: string; amount: number; kind: string; }
export interface PaymentExportRow { paid_at: string; customer_name: string; customer_phone: string; kind: string; method: string; amount: number; staff_name: string | null; reference: string | null; }
export interface ReceiverRow { wallet: string; number: string; label: string | null; }
export const WALLET_LABEL: Record<string, string> = { orange_cash: 'أورنج كاش', vodafone_cash: 'فودافون كاش', etisalat_cash: 'اتصالات كاش', we_pay: 'WE Pay', instapay: 'إنستا باي' };
export interface MenuCategory { id: string; name: string; sort_order: number; }
export interface MenuItemRow { id: string; category_id: string; name: string; description: string | null; price: number; active: boolean; }
export interface OfferRow { id: string; name: string; period: 'weekly' | 'monthly'; space_code: string; minutes: number; price: number; valid_days: number; active: boolean; }
export interface BookingAdminRow { id: string; starts_at: string; ends_at: string; customer_name: string | null; }
export interface StaffRow { id: string; name: string; role: 'shift' | 'admin'; active: boolean; }
export interface NewStaff { name: string; email: string; password: string; role: 'shift' | 'admin'; }
export interface RuleRow { id: number; space_code: string; customer_type: CustomerType | null; hourly_rate: number | null; day_cap: number | null; }
export interface ShiftSummary {
  shift_id: string; opened_at: string; closed_at: string | null; opening_cash: number; cash_in: number; cash_out: number; expected_cash: number;
  sessions_opened: number; sessions_closed: number; orders_created: number; online_sales_during_shift: number; unpaid_closed_sessions: number;
}
export interface CloseShiftResult { shift_id: string; expected: number; counted: number; difference: number; unpaid_sessions: number; }
export interface CloseResult { session_id: string; billed_minutes: number; amount: number; day_pass: boolean; covered_by_pack: number; real_minutes: number; }
export interface AlertRow { id: number; at: string; kind: string; severity: 'info' | 'warn' | 'critical'; detail: Record<string, unknown>; acked_at: string | null; }
export interface Dashboard {
  from: string; to: string; open_alerts: number;
  totals: { paid_total: number; cash_total: number; online_total: number; payments: number };
  revenue: { day: string; method: string; kind: string; total: number; n: number }[];
  shifts: { id: string; staff: string; opened_at: string; closed_at: string | null; opening_cash: number; expected_cash: number | null; counted_cash: number | null; difference: number | null }[];
  staff_risk: { staff_id: string; staff: string; cancellations: number; time_adjustments: number; deletions: number; cash_difference: number; stale_unpaid: number; score: number }[];
}
export type CashSaleReq =
  | { kind: 'session'; customer: string; session: string }
  | { kind: 'order'; customer: string; order: string }
  | { kind: 'hours'; customer: string; space: string; hours: number }
  | { kind: 'day_pass'; customer: string; space: string }
  | { kind: 'offer'; customer: string; offer: string };

export interface StaffApi {
  me(): Promise<Me | null>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  spaces(): Promise<Space[]>;
  rules(): Promise<PricingRule[]>;

  // shift
  startShift(openingCash: number): Promise<string>;
  shiftSummary(): Promise<ShiftSummary>;
  closeShift(counted: number): Promise<CloseShiftResult>;

  // sessions & customers
  findCustomers(query: string): Promise<CustomerLite[]>;
  liveSessions(): Promise<LiveSession[]>;
  unpaidSessions(): Promise<UnpaidSession[]>;
  openSession(customerId: string, space: string): Promise<string>;
  closeSession(sessionId: string): Promise<CloseResult>;
  cashSale(req: CashSaleReq): Promise<{ payment_id: string; amount: number }>;
  cashSessions(ids: string[]): Promise<{ count: number; total: number }>;
  customerProfile(id: string): Promise<CustomerProfile>;
  setWhatsapp(id: string, phone: string | null): Promise<void>;

  // orders
  menu(): Promise<{ categories: MenuCategory[]; items: MenuItemRow[] }>;
  orders(): Promise<OrderRow[]>;
  createOrder(customerId: string, sessionId: string | null, items: { item: string; qty: number }[]): Promise<{ order_id: string; total: number }>;
  setOrderStatus(orderId: string, status: 'preparing' | 'ready' | 'delivered'): Promise<void>;
  cancelOrder(orderId: string, reason: string): Promise<void>;

  // admin
  addCustomer(c: { name: string; phone: string; email: string; type: CustomerType }): Promise<void>;
  deleteCustomer(id: string, reason: string): Promise<void>;
  addMenuItem(i: { category_id: string; name: string; price: number; description?: string }): Promise<void>;
  setMenuItemActive(id: string, active: boolean): Promise<void>;
  classroomCalendar(fromIso: string, toIso: string): Promise<BookingAdminRow[]>;
  bookClassroomFor(customer: string, startIso: string, endIso: string, note?: string): Promise<string>;
  cancelBooking(id: string, reason: string): Promise<void>;
  staffList(): Promise<StaffRow[]>;
  createStaff(s: NewStaff): Promise<void>;
  setStaffActive(id: string, active: boolean): Promise<void>;
  offers(): Promise<OfferRow[]>;
  addOffer(o: { name: string; period: 'weekly' | 'monthly'; space_code: string; minutes: number; price: number; valid_days: number }): Promise<void>;
  setOfferActive(id: string, active: boolean): Promise<void>;
  ruleRows(): Promise<RuleRow[]>;
  updateRule(id: number, hourly: number | null, cap: number | null): Promise<void>;
  adjustSession(sessionId: string, newClosedAtIso: string, reason: string): Promise<void>;

  exportPayments(from: string, to: string): Promise<PaymentExportRow[]>;
  hours(): Promise<HoursRow[]>;
  customerByCode(code: string): Promise<ScannedCustomer>;
  setHours(dow: number, opens: string | null, closes: string | null): Promise<void>;
  occupancy(): Promise<OccupancyRow[]>;
  setCapacity(space: string, capacity: number | null): Promise<void>;
  firstVisits(): Promise<string[]>;
  closeDay(date: string | null): Promise<DayReport>;

  // manual wallet transfers (until the gateway is live)
  walletClaims(): Promise<WalletClaimRow[]>;
  reviewClaim(id: string, approve: boolean, received: number | null, note?: string): Promise<void>;
  receivers(): Promise<ReceiverRow[]>;
  setReceiver(wallet: string, number: string, label: string, active: boolean): Promise<void>;

  // owner (ghost)
  dashboard(from: string, to: string): Promise<Dashboard>;
  alerts(): Promise<AlertRow[]>;
  ackAlerts(ids: number[]): Promise<void>;
}

export function arabicError(e: unknown): string {
  const m = String((e as Error)?.message ?? e);
  const table: [RegExp, string][] = [
    [/no_open_shift/, 'لازم تفتح الشيفت الأول.'],
    [/shift_already_open/, 'عندك شيفت مفتوح بالفعل.'],
    [/invalid_code/, 'الكود ده مش صحيح أو مش بتاع النظام — اطلب من العميل يفتح الكود من تطبيقه.'],
    [/outside_hours/, 'المكان مقفول دلوقتي (خارج مواعيد العمل) — الأدمن بس يقدر يفتح.'],
    [/invalid_hours|invalid_day/, 'المواعيد غلط — لازم الفتح قبل القفل، أو سيب الاتنين فاضيين لو اليوم إجازة.'],
    [/nothing_selected/, 'اختار سيشن واحدة على الأقل.'],
    [/too_many_items/, 'كتير أوي مرة واحدة — اختار أقل من 50.'],
    [/session_not_closed/, 'فيه سيشن لسه شغالة — اقفلها الأول.'],
    [/space_full/, 'المكان ده مكتمل — مفيش مقاعد فاضية.'],
    [/invalid_capacity/, 'السعة لازم تكون رقم من 1 إلى 500.'],
    [/customer_already_has_active_session|sessions_one_active/, 'العميل عنده سيشن شغالة بالفعل.'],
    [/email_not_confirmed/, 'العميل لسه ماأكدش الإيميل.'],
    [/classroom_requires_offer/, 'الكلاس روم بالباقات فقط.'],
    [/session_not_payable|order_not_payable|order_already_paid/, 'ده اتدفع قبل كده.'],
    [/reason_required/, 'لازم تكتب السبب (٣ حروف على الأقل).'],
    [/customer_has_active_session/, 'مينفعش تحذف عميل عنده سيشن شغالة.'],
    [/invalid_transition/, 'حالة الطلب مش مسموحة.'],
    [/duplicate key.*phone/, 'رقم الموبايل ده مسجل قبل كده.'],
    [/duplicate key.*email/, 'الإيميل ده مسجل قبل كده.'],
    [/slot_taken/, 'الميعاد ده محجوز.'],
    [/insufficient_classroom_minutes/, 'رصيد الكلاس روم عند العميل مش كفاية (أو عرضه هينتهي قبل الميعاد).'],
    [/invalid_slot_alignment/, 'الميعاد لازم يبدأ وينتهي على ربع ساعة.'],
    [/invalid_duration/, 'مدة الحجز من نص ساعة لحد ٨ ساعات.'],
    [/slot_in_past/, 'مينفعش الحجز في وقت عدّى.'],
    [/slot_too_far/, 'الحجز متاح لحد ٦٠ يوم قدام.'],
    [/booking_not_found/, 'الحجز ده مش موجود.'],
    [/email_unavailable/, 'الإيميل ده مش متاح.'],
    [/weak_password/, 'كلمة السر ضعيفة: ١٠ حروف على الأقل، فيها حروف وأرقام ومتنوعة.'],
    [/invalid_email/, 'الإيميل غير صحيح.'],
    [/invalid_name/, 'الاسم غير صحيح.'],
    [/cannot_change_self/, 'مينفعش تغيّر حالة حسابك.'],
    [/shift_open/, 'الموظف عنده شيفت مفتوح — لازم يقفله الأول.'],
    [/staff_not_found/, 'الموظف مش موجود.'],
    [/Failed to fetch|NetworkError|Load failed|network/i, 'مفيش اتصال بالإنترنت — جرّب تاني.'],
    [/offer_not_found/, 'العرض ده مش متاح.'],
    [/invalid_range/, 'الفترة غير صحيحة (من أقل من أو يساوي إلى، وبحد أقصى سنة).'],
    [/amount_must_match/, 'اكتب المبلغ اللي وصل فعلًا في المحفظة — لازم يطابق المطلوب بالظبط.'],
    [/claim_already_decided/, 'التحويل ده اتراجع قبل كده.'],
    [/payment_not_pending/, 'الدفعة دي اتقفلت قبل كده.'],
    [/customer_has_unpaid_balance/, 'العميل عليه مبالغ لسه ماتدفعتش — حصّلها الأول.'],
    [/invalid_count/, 'المبلغ المعدود غير صحيح.'],
    [/forbidden|permission denied|row-level security|PGRST116|JSON object requested/, 'مش مسموحلك بالعملية دي.'],
    [/Invalid login credentials/, 'الإيميل أو كلمة السر غلط.'],
    [/not_authenticated|JWT/, 'انتهت الجلسة — ادخل تاني.'],
  ];
  return table.find(([re]) => re.test(m))?.[1] ?? 'حصل خطأ غير متوقع.';
}

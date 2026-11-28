// The UI talks ONLY to this interface. SupabaseApi = production, MockApi = automated browser tests.
import type { CustomerType, PricingRule } from '../../../packages/pricing-engine/src';

export interface Customer { id: string; name: string; phone: string; email: string; customer_type: CustomerType; email_confirmed: boolean; }
export interface Space { code: string; name: string; kind: 'floor' | 'room' | 'classroom'; }
export interface ActiveSession { id: string; space_code: string; opened_at: string; }
export interface MenuCategory { id: string; name: string; sort_order: number; }
export interface MenuItem { id: string; category_id: string; name: string; description: string | null; price: number; }
export interface PaymentRow { id: string; kind: string; method: string; status: string; amount: number; created_at: string; }
export interface PackRow { space_code: string; minutes_left: number; expires_at: string | null; }
export interface OfferRow { id: string; name: string; period: 'weekly' | 'monthly'; space_code: string; minutes: number; price: number; valid_days: number; }
export interface BookingRow { id: string; starts_at: string; ends_at: string; status: 'booked' | 'cancelled'; note: string | null; }
export interface BusySlot { id: string; starts_at: string; ends_at: string; mine: boolean; }
/** Exactly what SQL close_session() returns. */
export interface CloseResult { session_id: string; real_minutes: number; billed_minutes: number; covered_by_pack: number; day_pass: boolean; amount: number; }
export interface CheckoutRequest { kind: 'session' | 'order' | 'hours' | 'day_pass' | 'offer'; session?: string; order?: string; space?: string; hours?: number; offer?: string; }

export interface MyOrder { id: string; status: 'new' | 'preparing' | 'ready' | 'delivered' | 'cancelled'; payment_status: 'unpaid' | 'paid'; total: number; created_at: string; }
export interface ManualPay { payment_id: string; amount: number; receivers: { wallet: string; number: string; label: string | null }[]; }
export interface CheckoutResult { checkout_url?: string; manual?: ManualPay; }
export const WALLET_LABEL: Record<string, string> = { orange_cash: 'أورنج كاش', vodafone_cash: 'فودافون كاش', etisalat_cash: 'اتصالات كاش', we_pay: 'WE Pay', instapay: 'إنستا باي' };

/** Where the visitor stands after scanning the QR code. */
export type Boot =
  | { kind: 'anon' }
  | { kind: 'unconfirmed'; customer: Customer }
  | { kind: 'ready'; customer: Customer };

export interface RegisterInput { name: string; phone: string; email: string; type: CustomerType; }

import type { HoursRow } from '../../shared/hours';
export interface Api {
  bootstrap(): Promise<Boot>;
  register(p: RegisterInput): Promise<void>;           // creates the Auth user + emails the confirmation link
  requestLogin(phone: string): Promise<void>;          // new device: emails a one-time link (never reveals if the phone exists)
  resendConfirmation(): Promise<void>;
  signOut(): Promise<void>;

  spaces(): Promise<Space[]>;
  hours(): Promise<HoursRow[]>;
  checkinCode(): Promise<string>;
  rules(): Promise<PricingRule[]>;
  activeSession(): Promise<ActiveSession | null>;
  openSession(space: string): Promise<string>;
  closeSession(id: string): Promise<CloseResult>;
  chargedToday(space: string): Promise<number>;        // already billed in this space today (Cairo date) — feeds the live estimate's day cap
  packs(): Promise<PackRow[]>;
  hasDayPass(space: string): Promise<boolean>;

  offers(): Promise<OfferRow[]>;
  myBookings(): Promise<BookingRow[]>;
  calendar(fromIso: string, toIso: string): Promise<BusySlot[]>;
  bookClassroom(startIso: string, endIso: string): Promise<string>;
  cancelBooking(id: string): Promise<void>;
  registerDevice(mac: string): Promise<string>;       // captive portal passes ?mac=… ; links this device to the customer
  menu(): Promise<{ categories: MenuCategory[]; items: MenuItem[] }>;
  createOrder(sessionId: string, items: { item: string; qty: number }[], notes?: string): Promise<{ order_id: string; total: number }>;
  checkout(req: CheckoutRequest): Promise<CheckoutResult>;
  submitWalletClaim(paymentId: string, wallet: string, senderPhone: string, txnRef: string): Promise<void>;
  invoices(): Promise<PaymentRow[]>;
  myOrders(): Promise<MyOrder[]>;
}

/** Maps raw DB / function errors to Arabic messages for the customer. */
export function arabicError(e: unknown): string {
  const m = String((e as Error)?.message ?? e);
  const table: [RegExp, string][] = [
    [/outside_hours/, 'المكان مقفول دلوقتي — راجع مواعيد العمل.'],
    [/space_full/, 'المكان ده مكتمل دلوقتي — جرّب مكان تاني أو ارجع بعد شوية.'],
    [/email_not_confirmed/, 'لازم تأكد الإيميل الأول من الرابط اللي وصلك.'],
    [/duplicate key.*phone|customers_phone_key/, 'رقم الهاتف ده مسجل قبل كده — استخدم "دخول".'],
    [/duplicate key.*email|customers_email_key/, 'الإيميل ده مسجل قبل كده — استخدم "دخول".'],
    [/sessions_one_active_per_customer|already_active|active_session/, 'عندك سيشن شغالة بالفعل.'],
    [/no_active_session|session_required/, 'لازم يكون عندك سيشن شغالة الأول.'],
    [/too_many_requests/, 'محاولات كتير — جرّب بعد شوية.'],
    [/invalid_phone/, 'رقم الهاتف غير صحيح.'],
    [/nothing_to_pay/, 'مفيش مبلغ مطلوب دفعه.'],
    [/day_pass_already_bought/, 'معاك فل داي النهاردة بالفعل.'],
    [/no_day_pass|no_pricing_rule|no_hourly_rate/, 'الخدمة دي غير متاحة لنوع حسابك.'],
    [/session_not_payable|order_not_payable/, 'الفاتورة دي اتدفعت قبل كده.'],
    [/invalid_hours/, 'عدد الساعات غير صحيح.'],
    [/device_limit_reached/, 'وصلت للحد الأقصى من الأجهزة (٣).'],
    [/device_belongs_to_another_customer/, 'الجهاز ده مربوط بحساب تاني.'],
    [/slot_taken/, 'الميعاد ده محجوز — اختار وقت تاني.'],
    [/insufficient_classroom_minutes/, 'رصيد ساعات الكلاس روم مش كفاية (أو العرض هينتهي قبل الميعاد).'],
    [/invalid_slot_alignment/, 'الميعاد لازم يبدأ وينتهي على ربع ساعة.'],
    [/invalid_duration/, 'مدة الحجز من نص ساعة لحد ٨ ساعات.'],
    [/slot_in_past/, 'مينفعش تحجز في وقت عدّى.'],
    [/slot_too_far/, 'الحجز متاح لحد ٦٠ يوم قدام بس.'],
    [/cancel_window_passed/, 'مينفعش تلغي قبل الميعاد بأقل من ساعتين.'],
    [/booking_not_found/, 'الحجز ده مش موجود.'],
    [/wallet_not_accepted/, 'المحفظة دي مش مقبولة — اختار من المتاحة.'],
    [/claim_already_exists/, 'التحويل ده اتسجّل قبل كده (أو رقم العملية مستخدم).'],
    [/payment_not_found/, 'عملية الدفع مش موجودة.'],
    [/payment_not_pending/, 'عملية الدفع دي اتقفلت قبل كده.'],
    [/wallet_claims_.*check|check constraint/i, 'راجع رقم الموبايل ورقم العملية (٦ حروف/أرقام على الأقل).'],
    [/gateway_not_configured/, 'الدفع الإلكتروني مش مفعّل دلوقتي.'],
    [/offer_not_found/, 'العرض ده مش متاح دلوقتي.'],
    [/Failed to fetch|NetworkError|Load failed|network/i, 'مفيش اتصال بالإنترنت — جرّب تاني.'],
    [/not_authenticated|JWT/, 'انتهت الجلسة — ادخل تاني.'],
  ];
  return table.find(([re]) => re.test(m))?.[1] ?? 'حصل خطأ غير متوقع، حاول مرة تانية.';
}

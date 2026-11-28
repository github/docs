// Single shared UI state of the staff app (one object, mutated by app.ts, read by views.ts).
import type { PricingRule } from '../../../packages/pricing-engine/src';
import type { HoursRow } from '../../shared/hours';
import type { WalletClaimRow, ReceiverRow, Me, Space, CustomerLite, LiveSession, UnpaidSession, OrderRow, OfferRow, StaffRow, BookingAdminRow, MenuCategory, OccupancyRow, DayReport, CustomerProfile, MenuItemRow, RuleRow, ShiftSummary, Dashboard, AlertRow, CloseResult, CloseShiftResult } from './api';
import type { Tab } from './tabs';

export interface State {
  me: Me | null; tab: Tab; booted: boolean; busy: boolean; msg: { type: 'ok' | 'err'; text: string } | null;
  spaces: Space[]; rules: PricingRule[]; summary: ShiftSummary | null; lastShiftClose: CloseShiftResult | null;
  live: LiveSession[]; unpaid: UnpaidSession[]; found: CustomerLite[]; q: string; lastClose: (CloseResult & { name: string; customer_id: string }) | null;
  orders: OrderRow[]; cats: MenuCategory[]; items: MenuItemRow[]; cart: Record<string, number>; cartCustomer: string;
  team: StaffRow[]; slots: BookingAdminRow[]; offers: OfferRow[]; ruleRows: RuleRow[]; dash: Dashboard | null; alerts: AlertRow[]; from: string; to: string;
  scanning: boolean; sel: Set<string>; profile: CustomerProfile | null; hours: HoursRow[]; occ: OccupancyRow[]; firstVisit: Set<string>; day: DayReport | null; claims: WalletClaimRow[]; receivers: ReceiverRow[]; seenClaims: Set<string> | null; seenOrders: Set<string> | null; seenBookings: Set<string> | null; badge: Partial<Record<Tab, number>>; toast: string; more: boolean;
}

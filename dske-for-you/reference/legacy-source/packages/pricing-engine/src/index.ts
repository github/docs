/**
 * Pricing engine — client-side MIRROR of SQL `app.price_for` / `app.round_minutes`.
 * Used for live cost display only. The database is the single source of truth:
 * amounts that are charged are always recomputed server-side. Parity is enforced by tests/parity.test.ts.
 */
export type CustomerType = 'student' | 'non_student';

export interface PricingRule {
  spaceCode: string;
  customerType: CustomerType | null; // null = applies to everybody (rooms)
  hourlyRate: number | null;
  dayCap: number | null;
}

export const DEFAULT_RULES: PricingRule[] = [
  { spaceCode: 'floor1', customerType: 'student', hourlyRate: 15, dayCap: 60 },
  { spaceCode: 'floor1', customerType: 'non_student', hourlyRate: 20, dayCap: 80 },
  { spaceCode: 'floor2', customerType: 'student', hourlyRate: 20, dayCap: 100 },
  { spaceCode: 'floor2', customerType: 'non_student', hourlyRate: 25, dayCap: null },
  { spaceCode: 'room_small', customerType: null, hourlyRate: 100, dayCap: null },
  { spaceCode: 'room_medium', customerType: null, hourlyRate: 120, dayCap: null },
  { spaceCode: 'room_large', customerType: null, hourlyRate: 180, dayCap: null },
];

export function roundMinutes(minutes: number, increment = 15): number {
  if (!(minutes > 0)) return 0;
  return Math.ceil(minutes / increment) * increment;
}

export function findRule(rules: PricingRule[], space: string, type: CustomerType): PricingRule {
  const typed = rules.find((r) => r.spaceCode === space && r.customerType === type);
  const generic = rules.find((r) => r.spaceCode === space && r.customerType === null);
  const rule = typed ?? generic;
  if (!rule) throw new Error(`no_pricing_rule:${space}`);
  return rule;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** min(hours x rate, remaining day cap) — identical semantics to the SQL function. */
export function priceFor(
  rules: PricingRule[], space: string, type: CustomerType, minutes: number, alreadyChargedToday = 0,
): number {
  const rule = findRule(rules, space, type);
  if (rule.hourlyRate == null) throw new Error(`no_hourly_rate:${space}`);
  let raw = (rule.hourlyRate * minutes) / 60;
  if (rule.dayCap != null) raw = Math.min(raw, Math.max(rule.dayCap - alreadyChargedToday, 0));
  return round2(raw);
}

export function dayPassPrice(rules: PricingRule[], space: string, type: CustomerType): number | null {
  return findRule(rules, space, type).dayCap;
}

/** Live estimate shown on the customer's dashboard while a session is running. */
export function liveEstimate(
  rules: PricingRule[], space: string, type: CustomerType, openedAt: Date, now: Date,
  alreadyChargedToday = 0, prepaidMinutes = 0, hasDayPass = false, increment = 15,
): { billedMinutes: number; amount: number } {
  const real = (now.getTime() - openedAt.getTime()) / 60000;
  const billed = roundMinutes(real, increment);
  if (hasDayPass) return { billedMinutes: billed, amount: 0 };
  const remainder = Math.max(billed - prepaidMinutes, 0);
  return { billedMinutes: billed, amount: remainder === 0 ? 0 : priceFor(rules, space, type, remainder, alreadyChargedToday) };
}

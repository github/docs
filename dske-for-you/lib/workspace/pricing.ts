import type { CustomerType, PricingRule } from "./data";

export function roundMinutes(minutes: number, increment = 15): number {
  if (!(minutes > 0)) return 0;
  return Math.ceil(minutes / increment) * increment;
}

export function findRule(rules: PricingRule[], spaceCode: string, customerType: CustomerType): PricingRule {
  const typed = rules.find((rule) => rule.spaceCode === spaceCode && rule.customerType === customerType);
  const generic = rules.find((rule) => rule.spaceCode === spaceCode && rule.customerType === null);
  const rule = typed ?? generic;
  if (!rule) throw new Error(`no_pricing_rule:${spaceCode}`);
  return rule;
}

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function priceFor(
  rules: PricingRule[],
  spaceCode: string,
  customerType: CustomerType,
  minutes: number,
  alreadyChargedToday = 0,
): number {
  const rule = findRule(rules, spaceCode, customerType);
  if (rule.hourlyRate == null) throw new Error(`no_hourly_rate:${spaceCode}`);
  let amount = (rule.hourlyRate * minutes) / 60;
  if (rule.dayCap != null) amount = Math.min(amount, Math.max(rule.dayCap - alreadyChargedToday, 0));
  return round2(amount);
}

export function dayPassPrice(rules: PricingRule[], spaceCode: string, customerType: CustomerType): number | null {
  return findRule(rules, spaceCode, customerType).dayCap;
}

export function liveEstimate(
  rules: PricingRule[],
  spaceCode: string,
  customerType: CustomerType,
  openedAt: Date,
  now: Date,
  alreadyChargedToday = 0,
  prepaidMinutes = 0,
  hasDayPass = false,
  increment = 15,
): { billedMinutes: number; amount: number } {
  const realMinutes = (now.getTime() - openedAt.getTime()) / 60000;
  const billedMinutes = roundMinutes(realMinutes, increment);
  if (hasDayPass) return { billedMinutes, amount: 0 };
  const remainder = Math.max(billedMinutes - prepaidMinutes, 0);
  return {
    billedMinutes,
    amount: remainder === 0 ? 0 : priceFor(rules, spaceCode, customerType, remainder, alreadyChargedToday),
  };
}

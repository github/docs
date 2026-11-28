import { describe, expect, it } from "vitest";

import { PRICING_RULES } from "@/lib/workspace/data";
import { dayPassPrice, liveEstimate, priceFor, roundMinutes } from "@/lib/workspace/pricing";

describe("workspace pricing mirror", () => {
  it("rounds billable time up to the next quarter hour", () => {
    expect(roundMinutes(0)).toBe(0);
    expect(roundMinutes(1)).toBe(15);
    expect(roundMinutes(16)).toBe(30);
  });

  it("applies student hourly price and daily cap", () => {
    expect(priceFor(PRICING_RULES, "floor1", "student", 60)).toBe(15);
    expect(priceFor(PRICING_RULES, "floor1", "student", 600)).toBe(60);
    expect(dayPassPrice(PRICING_RULES, "floor1", "student")).toBe(60);
  });

  it("does not charge a live session covered by a day pass", () => {
    const result = liveEstimate(PRICING_RULES, "floor1", "student", new Date("2026-01-01T10:00:00Z"), new Date("2026-01-01T11:12:00Z"), 0, 0, true);
    expect(result.billedMinutes).toBe(75);
    expect(result.amount).toBe(0);
  });
});

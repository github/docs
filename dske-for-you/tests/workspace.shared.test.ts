import { describe, expect, it } from "vitest";

import { buildCashQr, normalizeEgyptPhone, normalizeReference, parseCashQr, roundCashUp, sameAmount, totalOf, transferRefKey } from "@/shared/workspace/checkout";
import { cairoDate, cairoInstant, closingInstant, openWindow } from "@/lib/workspace/time";
import { autoCloseAt } from "@/server/workspace/sessions";
import { makeCheckinCode, parseCheckinCode } from "@/server/workspace/core";

describe("cash QR payload", () => {
  const id = "3f1c2b8e-4d5a-4b6c-9d7e-8f9a0b1c2d3e";
  const token = "A".repeat(43);
  it("round-trips and lowercases the id", () => {
    expect(parseCashQr(buildCashQr(id.toUpperCase(), token))).toEqual({ checkoutId: id, token });
  });
  it("rejects anything else", () => {
    for (const bad of ["", "DSKE-CASH-123", `DSKE-CASH/2:${id}:${token}`, `DSKE-CASH/1:${id}:short`, `DSKE-CASH/1:not-a-uuid:${token}`]) expect(parseCashQr(bad)).toBeNull();
  });
});

describe("money and validation", () => {
  it("compares amounts to the piaster", () => {
    expect(sameAmount(31.25, 31.25)).toBe(true);
    expect(sameAmount(31.25, 31.24)).toBe(false);
    expect(sameAmount(Number.NaN, 0)).toBe(false);
    expect(totalOf([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
  });
  it("rounds cash bills up to the next 5 EGP (43 → 45) without float drift", () => {
    expect([43, 40, 40.01, 31.25, 111.25, 44.99, 0.01, 0].map((n) => roundCashUp(n))).toEqual([45, 40, 45, 35, 115, 45, 5, 0]);
    expect(roundCashUp(0.1 + 0.2 + 39.7)).toBe(40);
  });
  it("normalises Egyptian mobile numbers", () => {
    expect(normalizeEgyptPhone("+20 115 839 5709")).toBe("01158395709");
    expect(normalizeEgyptPhone("010-1234-5678")).toBe("01012345678");
    for (const bad of ["0131234567", "01312345678", "12345", "011583957090"]) expect(normalizeEgyptPhone(bad)).toBeNull();
  });
  it("accepts wallet references of 6-40 safe characters, case-insensitively unique", () => {
    expect(normalizeReference(" TX-123456 ")).toBe("TX-123456");
    expect(normalizeReference("abc")).toBeNull();
    expect(normalizeReference("TX 123456")).toBeNull();
    expect(transferRefKey("01158395709", "Tx-AbC123")).toBe(transferRefKey("01158395709", "tx-abc123"));
  });
});

describe("Cairo time (Egypt observes DST since 2023)", () => {
  it("converts wall clock to instants in winter (UTC+2) and summer (UTC+3)", () => {
    expect(cairoInstant("2026-11-26", "23:00").toISOString()).toBe("2026-11-26T21:00:00.000Z");
    expect(cairoInstant("2026-07-16", "23:00").toISOString()).toBe("2026-07-16T20:00:00.000Z");
  });
  it("knows the service date across midnight UTC", () => {
    expect(cairoDate(new Date("2026-11-26T22:30:00Z"))).toBe("2026-11-27");
  });
  it("has Friday hours 16:00-23:00 and daily 08:30-23:00", () => {
    expect(openWindow("2026-11-27")?.opens.toISOString()).toBe("2026-11-27T14:00:00.000Z");
    expect(openWindow("2026-11-26")?.opens.toISOString()).toBe("2026-11-26T06:30:00.000Z");
    expect(closingInstant("2026-11-26")?.toISOString()).toBe("2026-11-26T21:00:00.000Z");
  });
  it("auto-closes at closing time or after 12 hours, whichever comes first", () => {
    expect(autoCloseAt({ openedAt: new Date("2026-11-26T20:00:00Z"), serviceDate: "2026-11-26" })).toEqual({ at: new Date("2026-11-26T21:00:00Z"), reason: "closing_time" });
    expect(autoCloseAt({ openedAt: new Date("2026-11-26T06:30:00Z"), serviceDate: "2026-11-26" })).toEqual({ at: new Date("2026-11-26T18:30:00Z"), reason: "stale" });
    // Opened after closing by an admin override: closing time is ignored, the 12 h rule applies.
    expect(autoCloseAt({ openedAt: new Date("2026-11-26T21:30:00Z"), serviceDate: "2026-11-26" }).reason).toBe("stale");
  });
});

describe("WS1 check-in codes", () => {
  it("round-trips and rejects tampering", () => {
    const code = makeCheckinCode("3f1c2b8e-4d5a-4b6c-9d7e-8f9a0b1c2d3e");
    expect(parseCheckinCode(code)).toBe("3f1c2b8e-4d5a-4b6c-9d7e-8f9a0b1c2d3e");
    expect(parseCheckinCode(code.replace(/.$/, (c) => (c === "0" ? "1" : "0")))).toBeNull();
  });
});

describe("customer live alerts", () => {
  it("announces order ready, payment confirmed and a rejected transfer — nothing else", async () => {
    const { alertForTransition } = await import("@/lib/workspace/alert-rules");
    expect(alertForTransition("order:1", "preparing", "ready")?.copy).toBe("orderReady");
    expect(alertForTransition("checkout:x", "awaiting_cash", "paid")?.copy).toBe("paidSuccess");
    expect(alertForTransition("checkout:x", "transfer_submitted", "paid")?.copy).toBe("paidSuccess");
    expect(alertForTransition("checkout:x", "transfer_submitted", "awaiting_transfer")).toMatchObject({ copy: "transferRejected", tone: "error" });
    expect(alertForTransition("order:1", "new", "preparing")).toBeNull();
    expect(alertForTransition("checkout:x", "awaiting_cash", "expired")).toBeNull();
  });
});

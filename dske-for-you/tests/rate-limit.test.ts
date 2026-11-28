import { beforeEach, describe, expect, it } from "vitest";

import { createRateLimiter } from "@/server/workspace/rate-limit";
import { callerFor, describeDb, makeUser, outcome, resetDb } from "./helpers/integration";

describe("rate limiter", () => {
  it("allows max hits per window, then refuses until the window resets", () => {
    const limiter = createRateLimiter({ max: 3, windowMs: 1000 });
    expect([1, 2, 3, 4].map(() => limiter.hit("a", 0))).toEqual([true, true, true, false]);
    expect(limiter.hit("b", 0)).toBe(true); // keys are independent
    expect(limiter.hit("a", 1000)).toBe(true); // new window
  });

  it("keeps memory bounded", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000, maxKeys: 100 });
    for (let i = 0; i < 1000; i++) limiter.hit(`k${i}`, 0);
    expect(limiter.size()).toBeLessThanOrEqual(100);
  });
});

describeDb("rate limiting on the API (real MariaDB)", () => {
  beforeEach(resetDb);

  it("refuses the 31st mutation in a minute, does not count queries, and keeps users separate", async () => {
    const api = callerFor(await makeUser());
    for (let i = 0; i < 40; i++) await api.workspace.me(); // queries are free
    const results: string[] = [];
    for (let i = 0; i < 31; i++) results.push(await outcome(api.workspace.requestStudent()));
    expect(results.slice(0, 30).every((r) => r === "ok")).toBe(true);
    expect(results[30]).toBe("rate_limited");
    expect(await outcome(callerFor(await makeUser()).workspace.requestStudent())).toBe("ok");
  });
});

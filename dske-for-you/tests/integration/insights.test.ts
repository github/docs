import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";

import { workspaceAlerts } from "../../drizzle/schema";
import { forwardAlerts, formatAlert, setOwnerPush, summarizeClosedDays } from "../../server/workspace/automation";
import { requireDb } from "../../server/workspace/core";
import { advance, callerFor, describeDb, makeUser, outcome, resetDb, setNow } from "../helpers/integration";

type Api = ReturnType<typeof callerFor>;
async function visit(api: Api, space: string, minutes: number, order?: { code: string; quantity: number }) {
  await api.workspace.openSession({ spaceCode: space });
  if (order) await api.workspace.createOrder({ items: [order] });
  advance(minutes);
  await api.workspace.closeSession();
}
async function payCash(api: Api, desk: Api) {
  const { qrPayload, total } = await api.workspace.createCheckout({ method: "cash", includeDues: true });
  await desk.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: total });
  return total;
}

describeDb("owner reports, live floor, automation (real DB)", () => {
  beforeEach(resetDb);

  it("reports revenue by day and method, growth, new vs returning, peak hours and best sellers", async () => {
    const desk = callerFor(await makeUser("reception"));
    const regular = callerFor(await makeUser());
    setNow("2026-11-18T10:00:00Z"); // previous 7-day period
    await visit(regular, "floor1", 60);
    await payCash(regular, desk); // 20
    setNow("2026-11-25T10:00:00Z");
    await visit(regular, "floor1", 60);
    const wallet = await regular.workspace.createCheckout({ method: "wallet", includeDues: true });
    await regular.workspace.submitTransfer({ checkoutId: wallet.checkoutId, senderPhone: "01012345678", reference: "TX-REPORT-1" });
    await desk.workspace.staff.approveTransfer({ checkoutId: wallet.checkoutId, receivedAmount: 20 });
    setNow("2026-11-26T10:00:00Z");
    const newcomer = callerFor(await makeUser());
    await visit(newcomer, "floor2", 61, { code: "cold-2", quantity: 2 }); // 31.25 + 130 = 161.25
    expect(await payCash(newcomer, desk)).toBe(165); // cash rounds up to the next 5 EGP

    const owner = callerFor(await makeUser("owner"));
    const week = await owner.workspace.admin.reports({ days: 7 });
    expect(week.from).toBe("2026-11-20");
    expect(week.series).toHaveLength(7);
    expect(week.series.find((d) => d.date === "2026-11-25")).toMatchObject({ revenue: 20, wallet: 20, cash: 0, sessions: 1, orders: 0 });
    expect(week.series.find((d) => d.date === "2026-11-26")).toMatchObject({ revenue: 165, cash: 165, sessions: 1, orders: 1 });
    expect(week.totals).toMatchObject({ revenue: 185, previousRevenue: 20, growth: 825, sessions: 2, paidTickets: 2, avgTicket: 92.5, customers: 2, newCustomers: 1, returningCustomers: 1, orders: 1 });
    expect(week.peakHours[12]).toBe(0.29); // two hour-long visits at 12:00 Cairo over 7 days
    expect(week.topItems[0]).toMatchObject({ code: "cold-2", quantity: 2, revenue: 130 });
    expect(week.bySpace.map((s) => s.spaceCode).sort()).toEqual(["floor1", "floor2"]);
    // Same revenue rule as close-day.
    expect((await owner.workspace.admin.closeDay({ date: "2026-11-26" })).revenue).toBe(165);

    const month = await owner.workspace.admin.reports({ days: 30 });
    expect(month.totals).toMatchObject({ revenue: 205, sessions: 3, customers: 2, newCustomers: 2, growth: null });
    expect(await outcome(owner.workspace.admin.reports({ days: 14 } as never))).not.toBe("ok");
  });

  it("shows reception who is in the space with the live amount, and finds customers by name or mobile", async () => {
    const mona = callerFor(await makeUser("user", "Mona Floor"));
    await mona.workspace.updateProfile({ phone: "01012345678" });
    await mona.workspace.openSession({ spaceCode: "floor1" });
    advance(30);
    const desk = callerFor(await makeUser("reception"));
    const floor = await desk.workspace.staff.floor();
    expect(floor).toHaveLength(1);
    expect(floor[0]).toMatchObject({ name: "Mona Floor", spaceCode: "floor1", minutes: 30, amountNow: 10 });
    expect((await desk.workspace.staff.customer({ code: floor[0].code })).session).not.toBeNull();

    for (const q of ["mona", "+20 101 234 5678", "0101234"]) {
      const rows = await desk.workspace.staff.search({ q });
      expect(rows.map((r) => r.name), q).toEqual(["Mona Floor"]);
      expect(rows[0].inSpace).toBe(true);
    }
    expect(await desk.workspace.staff.search({ q: "m" })).toEqual([]);
    expect(await desk.workspace.staff.search({ q: "%%" })).toEqual([]); // LIKE wildcards are escaped
    expect(await outcome(mona.workspace.staff.floor())).toMatch(/permission/i);
  });

  it("writes one day summary per date after closing, including a missed yesterday", async () => {
    const api = callerFor(await makeUser());
    const desk = callerFor(await makeUser("reception"));
    await visit(api, "floor1", 60);
    await payCash(api, desk);
    setNow("2026-11-26T20:00:00Z"); // 22:00 Cairo: today still open, yesterday closed
    expect(await summarizeClosedDays()).toBe(1);
    setNow("2026-11-26T21:05:00Z"); // 23:05 Cairo
    expect(await summarizeClosedDays()).toBe(1);
    expect(await summarizeClosedDays()).toBe(0);
    const db = await requireDb();
    const rows = await db.select().from(workspaceAlerts).where(eq(workspaceAlerts.kind, "day_summary"));
    const payloads = rows.map((r) => JSON.parse(r.payloadJson) as Record<string, unknown>).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    expect(payloads).toEqual([
      { date: "2026-11-25", total: 0, cash: 0, wallet: 0, sessions: 0, orders: 0 },
      { date: "2026-11-26", total: 20, cash: 20, wallet: 0, sessions: 1, orders: 0 },
    ]);
  });

  it("forwards only warn/critical alerts and summaries, never history or personal data, and retries after a failure", async () => {
    const owner = await makeUser("owner");
    const admin = callerFor(owner);
    await admin.workspace.admin.setCapacity({ spaceCode: "floor1", capacity: 40 }); // history: never replayed
    expect(await outcome(admin.workspace.admin.setOwnerPush({ on: true }))).toBe("owner_push_unavailable"); // not configured in tests
    const sent: { title: string; content: string }[] = [];
    const ok = async (p: { title: string; content: string }) => { sent.push(p); return true; };
    expect(await forwardAlerts(ok, true)).toBe(0); // still off

    await setOwnerPush(owner, true, true);
    await admin.workspace.admin.setCapacity({ spaceCode: "floor2", capacity: 30 }); // info: not forwarded
    await admin.workspace.admin.setWalletReceiver({ phone: "01112223334" }); // critical
    expect(await forwardAlerts(async () => false, true)).toBe(0);
    expect(await forwardAlerts(ok, true)).toBe(2);
    expect(sent.map((s) => s.title)).toEqual(["Dske for you — تغيير إرسال التنبيهات للمالك / Owner alert forwarding changed", "Dske for you — تغيير رقم المحفظة / Wallet number changed"]);
    expect(await forwardAlerts(ok, true)).toBe(0);
    expect((await admin.workspace.admin.automation()).ownerPush).toEqual({ enabled: true, configured: false });

    const safe = formatAlert({ kind: "wallet_rejected", severity: "warn", createdAt: new Date("2026-11-26T10:00:00Z"), payloadJson: JSON.stringify({ total: 5, name: "Ali", senderPhone: "01012345678", reason: "free text" }) });
    expect(safe.content).toBe("2026-11-26 12:00 (Cairo) · warn\ntotal: 5");
  });
});

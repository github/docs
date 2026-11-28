import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";

import { workspaceAlerts, workspaceDayPasses, workspacePayments } from "../../drizzle/schema";
import { requireDb } from "../../server/workspace/core";
import { advance, callerFor, describeDb, makeUser, outcome, resetDb } from "../helpers/integration";

async function customerWithDues(minutes = 61, space = "floor2") {
  const user = await makeUser();
  const api = callerFor(user);
  await api.workspace.openSession({ spaceCode: space });
  advance(minutes);
  await api.workspace.closeSession();
  return { user, api };
}

describeDb("payments (real MariaDB)", () => {
  beforeEach(resetDb);

  it("rejects any client-supplied total and prices dues on the server", async () => {
    const { api } = await customerWithDues(); // 31.25 owed
    const tampered = { method: "cash", includeDues: true, total: 1 } as unknown as Parameters<typeof api.workspace.createCheckout>[0];
    expect(await outcome(api.workspace.createCheckout(tampered))).not.toBe("ok");
    const checkout = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    expect(checkout.total).toBe(35); // 31.25 dues + 3.75 cash rounding (owner rule: up to the next 5 EGP)
    expect(checkout.lines.map((l) => [l.kind, l.amount])).toEqual([["session", 31.25], ["rounding", 3.75]]);
    expect(checkout.qrPayload).toMatch(/^DSKE-CASH\/1:[0-9a-f-]{36}:[A-Za-z0-9_-]{43}$/);
  });

  it("refuses an empty checkout and unauthenticated or non-staff settlement", async () => {
    const api = callerFor(await makeUser());
    expect(await outcome(api.workspace.createCheckout({ method: "cash", includeDues: true }))).toBe("nothing_to_pay");
    expect(await outcome(callerFor(null).workspace.createCheckout({ method: "cash", includeDues: true }))).toMatch(/login/i);
    const { api: owner } = await customerWithDues();
    const { qrPayload } = await owner.workspace.createCheckout({ method: "cash", includeDues: true });
    expect(await outcome(api.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 35 }))).toMatch(/permission/i);
  });

  it("settles cash once, with the exact amount, and tells the owner", async () => {
    const { user, api } = await customerWithDues();
    const { qrPayload } = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    const reception = callerFor(await makeUser("reception"));
    expect((await reception.workspace.staff.inspectQr({ qrPayload: qrPayload! })).total).toBe(35);
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 31.25 }))).toBe("amount_must_match"); // the unrounded amount is not the cash invoice;
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 35 }))).toBe("ok");
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 35 }))).toBe("already_settled");
    const db = await requireDb();
    const [payment] = await db.select().from(workspacePayments).where(eq(workspacePayments.userId, user.id));
    expect(payment).toMatchObject({ status: "paid", method: "cash" });
    expect((await db.select().from(workspaceAlerts)).map((a) => a.kind)).toContain("cash_settled");
    expect((await api.workspace.me()).dues.total).toBe(0);
  });

  it("lets exactly one of two simultaneous scans settle", async () => {
    const { api } = await customerWithDues();
    const { qrPayload } = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    const [a, b] = [callerFor(await makeUser("reception")), callerFor(await makeUser("admin"))];
    const results = await Promise.all([a, b].map((s) => outcome(s.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 35 }))));
    expect(results.sort()).toEqual(["already_settled", "ok"]);
  });

  it("rejects a forged token and an expired QR, then releases the dues", async () => {
    const { api } = await customerWithDues();
    const { qrPayload, checkoutId } = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    const reception = callerFor(await makeUser("reception"));
    const forged = `${qrPayload!.slice(0, -4)}AAAA`;
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: forged, receivedAmount: 35 }))).toBe("invalid_qr");
    advance(11);
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 35 }))).toBe("checkout_expired");
    const me = await api.workspace.me(); // self-heals: expires the checkout, returns the dues
    expect(me.checkouts.find((c) => c.checkoutId === checkoutId)?.status).toBe("expired");
    expect(me.dues.total).toBe(31.25); // the voided rounding never becomes a due
    expect((await api.workspace.createCheckout({ method: "cash", includeDues: true })).total).toBe(35);
  });

  it("rotating the QR invalidates the old token", async () => {
    const { api } = await customerWithDues();
    const first = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    const second = await api.workspace.rotateCashQr({ checkoutId: first.checkoutId });
    const reception = callerFor(await makeUser("reception"));
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: first.qrPayload!, receivedAmount: 35 }))).toBe("invalid_qr");
    expect(await outcome(reception.workspace.staff.settleCash({ qrPayload: second.qrPayload, receivedAmount: 35 }))).toBe("ok");
  });

  it("wallet: day pass, single-use reference, exact approval, pass makes the day free", async () => {
    const buyer = await makeUser();
    const api = callerFor(buyer);
    const checkout = await api.workspace.createCheckout({ method: "wallet", dayPass: "floor1", includeDues: true });
    expect(checkout).toMatchObject({ total: 80, walletReceiver: "01158395709", status: "awaiting_transfer", qrPayload: null });
    expect(await outcome(api.workspace.submitTransfer({ checkoutId: checkout.checkoutId, senderPhone: "12345", reference: "TX123456" }))).toBe("invalid_phone");
    expect(await outcome(api.workspace.submitTransfer({ checkoutId: checkout.checkoutId, senderPhone: "010 1234 5678", reference: "TX123456" }))).toBe("ok");

    const other = callerFor(await makeUser());
    const second = await other.workspace.createCheckout({ method: "wallet", dayPass: "floor2", includeDues: true });
    expect(await outcome(other.workspace.submitTransfer({ checkoutId: second.checkoutId, senderPhone: "01112345678", reference: "tx123456" }))).toBe("reference_used");
    expect(await outcome(other.workspace.submitTransfer({ checkoutId: checkout.checkoutId, senderPhone: "01112345678", reference: "OTHER-999" }))).toBe("checkout_not_found");

    const reception = callerFor(await makeUser("reception"));
    expect(await outcome(reception.workspace.staff.approveTransfer({ checkoutId: checkout.checkoutId, receivedAmount: 79 }))).toBe("amount_must_match");
    expect(await outcome(reception.workspace.staff.approveTransfer({ checkoutId: checkout.checkoutId, receivedAmount: 80 }))).toBe("ok");
    const db = await requireDb();
    expect((await db.select().from(workspaceDayPasses).where(eq(workspaceDayPasses.userId, buyer.id)))[0]?.status).toBe("active");
    expect((await db.select().from(workspaceAlerts)).map((a) => a.kind)).toContain("wallet_approved");

    await api.workspace.openSession({ spaceCode: "floor1" });
    advance(300);
    expect((await api.workspace.closeSession()).amount).toBe(0);
    expect(await outcome(api.workspace.createCheckout({ method: "cash", dayPass: "floor1", includeDues: true }))).toBe("day_pass_already_bought");
  });

  it("a rejected transfer frees its reference and can be resubmitted", async () => {
    const api = callerFor(await makeUser());
    const { checkoutId } = await api.workspace.createCheckout({ method: "wallet", dayPass: "floor2", includeDues: true });
    await api.workspace.submitTransfer({ checkoutId, senderPhone: "01512345678", reference: "WRONG-1234" });
    expect(await outcome(api.workspace.createCheckout({ method: "cash", includeDues: true }))).toBe("transfer_under_review");
    const reception = callerFor(await makeUser("reception"));
    expect(await outcome(reception.workspace.staff.rejectTransfer({ checkoutId, reason: "no" }))).toBe("reason_required");
    await reception.workspace.staff.rejectTransfer({ checkoutId, reason: "not in wallet app" });
    expect(await outcome(api.workspace.submitTransfer({ checkoutId, senderPhone: "01512345678", reference: "WRONG-1234" }))).toBe("ok");
  });

  it("orders are priced from the database and move through the kitchen", async () => {
    const user = await makeUser("user", "Mona");
    const api = callerFor(user);
    expect(await outcome(api.workspace.createOrder({ items: [{ code: "hot-7", quantity: 1 }] }))).toBe("no_active_session");
    await api.workspace.openSession({ spaceCode: "floor1" });
    expect(await outcome(api.workspace.createOrder({ items: [{ code: "ghost-item", quantity: 1 }] }))).toBe("invalid_items");
    const owner = callerFor(await makeUser("owner"));
    await owner.workspace.admin.setMenuItem({ code: "hot-7", price: 65 });
    const order = await api.workspace.createOrder({ items: [{ code: "hot-7", quantity: 2 }, { code: "other-2", quantity: 1 }] });
    expect(order.total).toBe(135); // 2 × 65 (DB price) + 5
    const staff = callerFor(await makeUser("reception"));
    const board = await staff.workspace.staff.kitchen();
    expect(board[0]).toMatchObject({ id: order.orderId, status: "new", customerName: "Mona" });
    expect(await outcome(staff.workspace.staff.advanceOrder({ orderId: order.orderId, to: "ready" }))).toBe("invalid_transition");
    for (const to of ["preparing", "ready", "delivered"] as const) await staff.workspace.staff.advanceOrder({ orderId: order.orderId, to });
    expect(await staff.workspace.staff.kitchen()).toHaveLength(0);
  });

  it("rounds cash up to the next 5 EGP, keeps wallet exact, and voids the rounding when a cash invoice is cancelled", async () => {
    const exact = await customerWithDues(30, "floor1"); // 10.00: already a multiple of 5
    expect((await exact.api.workspace.createCheckout({ method: "cash", includeDues: true })).lines.map((l) => l.kind)).toEqual(["session"]);
    const { user, api } = await customerWithDues(); // 31.25
    const cash = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    expect(cash.total).toBe(35);
    await api.workspace.cancelCheckout({ checkoutId: cash.checkoutId });
    const db = await requireDb();
    const rounding = await db.select().from(workspacePayments).where(eq(workspacePayments.userId, user.id));
    expect(rounding.filter((p) => p.kind === "rounding").map((p) => p.status)).toEqual(["failed"]);
    const wallet = await api.workspace.createCheckout({ method: "wallet", includeDues: true });
    expect(wallet.total).toBe(31.25);
    expect(wallet.lines.map((l) => l.kind)).toEqual(["session"]);
  });

  it("close-day revenue equals the paid payments of that Cairo date", async () => {
    const { api } = await customerWithDues(61, "floor2"); // 31.25
    const { qrPayload } = await api.workspace.createCheckout({ method: "cash", dayPass: "floor1", includeDues: true }); // + 80
    await callerFor(await makeUser("reception")).workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 115 }); // 111.25 → 115
    const day = await callerFor(await makeUser("owner")).workspace.admin.closeDay({ date: "2026-11-26" });
    expect(day.revenue).toBe(115); // the drawer and the report agree
    expect(day.byKind.map((k) => [k.kind, k.total]).sort()).toEqual([["day_pass", 80], ["rounding", 3.75], ["session", 31.25]]);
  });
});

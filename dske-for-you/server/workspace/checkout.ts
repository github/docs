import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, desc, eq, inArray, isNull, lte } from "drizzle-orm";

import { workspaceCheckouts, workspaceDayPasses, workspaceOrders, workspacePayments, workspaceSessions, type WorkspaceCheckout } from "../../drizzle/schema";
import { DAY_PASS_SPACES, PRICING_RULES, WORKSPACE_SPACES, type DayPassSpace } from "../../lib/workspace/data";
import { dayPassPrice } from "../../lib/workspace/pricing";
import { cairoDate } from "../../lib/workspace/time";
import { buildCashQr, CASH_QR_TTL_MS, CASH_ROUND_STEP, round2, roundCashUp, totalOf, WALLET_SUBMIT_TTL_MS, type CheckoutLine } from "../../shared/workspace/checkout";
import { affected, clock, ensureCustomer, fail, lockActiveCustomer, money, num, priceType, requireDb, walletReceiver, type Exec, type Tx } from "./core";

export const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
export function tokenMatches(token: string, expectedHex: string | null) {
  if (!expectedHex) return false;
  const a = Buffer.from(sha256(token), "hex");
  const b = Buffer.from(expectedHex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
const newToken = () => randomBytes(32).toString("base64url");
const OPEN = ["awaiting_cash", "awaiting_transfer"] as const;

export function parseLines(json: string): CheckoutLine[] {
  try {
    const raw: unknown = JSON.parse(json);
    return Array.isArray(raw) ? (raw as CheckoutLine[]).filter((l) => typeof l?.amount === "number" && typeof l?.labelAr === "string") : [];
  } catch {
    return [];
  }
}

/** Returns reserved dues to the customer's balance and voids an unpaid day pass and cash rounding. Never deletes anything. */
async function release(tx: Tx, checkoutId: number) {
  await tx.update(workspacePayments).set({ checkoutId: null }).where(and(eq(workspacePayments.checkoutId, checkoutId), eq(workspacePayments.status, "pending"), inArray(workspacePayments.kind, ["session", "order"])));
  await tx.update(workspacePayments).set({ status: "failed" }).where(and(eq(workspacePayments.checkoutId, checkoutId), eq(workspacePayments.status, "pending"), inArray(workspacePayments.kind, ["day_pass", "rounding"])));
  await tx.update(workspaceDayPasses).set({ status: "cancelled" }).where(and(eq(workspaceDayPasses.checkoutId, checkoutId), eq(workspaceDayPasses.status, "awaiting_cash")));
}

async function closeOpenCheckout(tx: Tx, checkout: WorkspaceCheckout, to: "expired" | "cancelled") {
  const result = await tx.update(workspaceCheckouts).set({ status: to }).where(and(eq(workspaceCheckouts.id, checkout.id), eq(workspaceCheckouts.status, checkout.status)));
  if (affected(result) === 1) await release(tx, checkout.id);
}

export async function expireCheckouts(now = clock.now(), userId?: number) {
  const db = await requireDb();
  const due = await db.select().from(workspaceCheckouts).where(and(inArray(workspaceCheckouts.status, [...OPEN]), lte(workspaceCheckouts.expiresAt, now), userId ? eq(workspaceCheckouts.userId, userId) : undefined));
  for (const checkout of due) await db.transaction((tx) => closeOpenCheckout(tx, checkout, "expired"));
  return due.length;
}

async function duesFor(tx: Tx, userId: number): Promise<CheckoutLine[]> {
  const rows = await tx
    .select({ payment: workspacePayments, spaceCode: workspaceSessions.spaceCode, billedMinutes: workspaceSessions.billedMinutes, itemCount: workspaceOrders.itemCount })
    .from(workspacePayments)
    .leftJoin(workspaceSessions, eq(workspaceSessions.id, workspacePayments.sessionId))
    .leftJoin(workspaceOrders, eq(workspaceOrders.id, workspacePayments.orderId))
    .where(and(eq(workspacePayments.userId, userId), eq(workspacePayments.status, "pending"), isNull(workspacePayments.checkoutId), inArray(workspacePayments.kind, ["session", "order"])))
    .for("update");
  return rows.map(({ payment, spaceCode, billedMinutes, itemCount }) => {
    const space = WORKSPACE_SPACES.find((s) => s.code === spaceCode);
    const isSession = payment.kind === "session";
    return {
      kind: isSession ? "session" : "order",
      paymentId: payment.id,
      labelAr: isSession ? `سيشن — ${space?.nameAr ?? spaceCode} (${billedMinutes ?? 0} د)` : `طلب منيو — ${itemCount ?? 0} صنف`,
      labelEn: isSession ? `Session — ${space?.nameEn ?? spaceCode} (${billedMinutes ?? 0} min)` : `Menu order — ${itemCount ?? 0} item(s)`,
      amount: num(payment.amount),
    } satisfies CheckoutLine;
  });
}

export async function createCheckout(userId: number, input: { method: "cash" | "wallet"; dayPass?: DayPassSpace; includeDues: boolean }) {
  const now = clock.now();
  await expireCheckouts(now, userId);
  const db = await requireDb();
  await ensureCustomer(db, userId);
  return db.transaction(async (tx) => {
    const customer = await lockActiveCustomer(tx, userId);
    const open = await tx.select().from(workspaceCheckouts).where(and(eq(workspaceCheckouts.userId, userId), inArray(workspaceCheckouts.status, [...OPEN, "transfer_submitted"]))).for("update");
    if (open.some((c) => c.status === "transfer_submitted")) fail("transfer_under_review", "CONFLICT");
    for (const checkout of open) await closeOpenCheckout(tx, checkout, "cancelled");

    const receiver = input.method === "wallet" ? await walletReceiver(tx) : null;
    const lines = input.includeDues ? await duesFor(tx, userId) : [];
    const barcode = randomUUID();
    const token = input.method === "cash" ? newToken() : null;
    const expiresAt = new Date(now.getTime() + (input.method === "cash" ? CASH_QR_TTL_MS : WALLET_SUBMIT_TTL_MS));
    let passPlan: { space: DayPassSpace; amount: number; serviceDate: string } | null = null;
    if (input.dayPass) {
      if (!DAY_PASS_SPACES.includes(input.dayPass)) fail("day_pass_unavailable");
      const type = priceType(customer);
      const amount = dayPassPrice(PRICING_RULES, input.dayPass, type);
      if (amount == null) fail("day_pass_unavailable");
      const serviceDate = cairoDate(now);
      const existing = await tx.select().from(workspaceDayPasses).where(and(eq(workspaceDayPasses.userId, userId), eq(workspaceDayPasses.spaceCode, input.dayPass), eq(workspaceDayPasses.serviceDate, serviceDate), inArray(workspaceDayPasses.status, ["active", "awaiting_cash"])));
      if (existing.length) fail("day_pass_already_bought", "CONFLICT");
      passPlan = { space: input.dayPass, amount, serviceDate };
    }
    if (!lines.length && !passPlan) fail("nothing_to_pay");

    const [checkout] = await tx.insert(workspaceCheckouts).values({
      userId, barcode, total: "0.00", itemsJson: "[]", method: input.method,
      status: input.method === "cash" ? "awaiting_cash" : "awaiting_transfer",
      tokenHash: token ? sha256(token) : null, expiresAt, walletReceiver: receiver,
    }).$returningId();

    if (lines.length) {
      const reserved = await tx.update(workspacePayments).set({ checkoutId: checkout.id }).where(and(inArray(workspacePayments.id, lines.map((l) => l.paymentId)), eq(workspacePayments.status, "pending"), isNull(workspacePayments.checkoutId)));
      if (affected(reserved) !== lines.length) fail("checkout_not_payable", "CONFLICT");
    }
    if (passPlan) {
      const space = WORKSPACE_SPACES.find((s) => s.code === passPlan.space)!;
      await tx.insert(workspaceDayPasses).values({ userId, checkoutId: checkout.id, spaceCode: passPlan.space, customerType: priceType(customer), serviceDate: passPlan.serviceDate, amount: money(passPlan.amount), status: "awaiting_cash" });
      const [payment] = await tx.insert(workspacePayments).values({ userId, checkoutId: checkout.id, kind: "day_pass", method: "unassigned", status: "pending", amount: money(passPlan.amount) }).$returningId();
      lines.push({ kind: "day_pass", paymentId: payment.id, labelAr: `باقة يوم — ${space.nameAr}`, labelEn: `Day pass — ${space.nameEn}`, amount: passPlan.amount });
    }
    if (input.method === "cash") {
      const exact = totalOf(lines);
      const extra = round2(roundCashUp(exact) - exact);
      if (extra > 0) {
        const [payment] = await tx.insert(workspacePayments).values({ userId, checkoutId: checkout.id, kind: "rounding", method: "unassigned", status: "pending", amount: money(extra) }).$returningId();
        lines.push({ kind: "rounding", paymentId: payment.id, labelAr: `تقريب الكاش لأقرب ${CASH_ROUND_STEP} ج`, labelEn: `Cash rounding to the next ${CASH_ROUND_STEP} EGP`, amount: extra });
      }
    }
    const total = totalOf(lines);
    await tx.update(workspaceCheckouts).set({ total: money(total), itemsJson: JSON.stringify(lines) }).where(eq(workspaceCheckouts.id, checkout.id));
    return { checkoutId: barcode, method: input.method, status: input.method === "cash" ? "awaiting_cash" as const : "awaiting_transfer" as const, total, lines, expiresAt, walletReceiver: receiver, qrPayload: token ? buildCashQr(barcode, token) : null };
  });
}

/** Issues a fresh cash QR for the customer's own open cash checkout (the old token stops working). */
export async function rotateCashQr(userId: number, checkoutId: string) {
  const now = clock.now();
  const db = await requireDb();
  const token = newToken();
  const expiresAt = new Date(now.getTime() + CASH_QR_TTL_MS);
  const result = await db.update(workspaceCheckouts).set({ tokenHash: sha256(token), expiresAt }).where(and(eq(workspaceCheckouts.barcode, checkoutId), eq(workspaceCheckouts.userId, userId), eq(workspaceCheckouts.status, "awaiting_cash")));
  if (affected(result) !== 1) fail("checkout_not_payable", "CONFLICT");
  return { qrPayload: buildCashQr(checkoutId, token), expiresAt };
}

export async function cancelMyCheckout(userId: number, checkoutId: string) {
  const db = await requireDb();
  await db.transaction(async (tx) => {
    const [checkout] = await tx.select().from(workspaceCheckouts).where(and(eq(workspaceCheckouts.barcode, checkoutId), eq(workspaceCheckouts.userId, userId))).for("update");
    if (!checkout) fail("checkout_not_found", "NOT_FOUND");
    if (!OPEN.includes(checkout.status as (typeof OPEN)[number])) fail("checkout_not_payable", "CONFLICT");
    await closeOpenCheckout(tx, checkout, "cancelled");
  });
  return { checkoutId, status: "cancelled" as const };
}

export function checkoutView(c: WorkspaceCheckout) {
  return { checkoutId: c.barcode, method: c.method, status: c.status, total: num(c.total), lines: parseLines(c.itemsJson), createdAt: c.createdAt, expiresAt: c.expiresAt, paidAt: c.paidAt, walletReceiver: c.walletReceiver, senderPhone: c.senderPhone, transferRef: c.transferRef };
}

export async function myCheckouts(exec: Exec, userId: number) {
  const rows = await exec.select().from(workspaceCheckouts).where(eq(workspaceCheckouts.userId, userId)).orderBy(desc(workspaceCheckouts.createdAt)).limit(10);
  return rows.map(checkoutView);
}

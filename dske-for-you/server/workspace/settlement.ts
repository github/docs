import { and, asc, eq, gt, inArray, or } from "drizzle-orm";

import { users, workspaceCheckouts, workspaceCustomers, workspaceDayPasses, workspacePayments, type WorkspaceCheckout } from "../../drizzle/schema";
import { normalizeEgyptPhone, normalizeReference, parseCashQr, sameAmount, transferRefKey, WALLET_SUBMIT_TTL_MS } from "../../shared/workspace/checkout";
import { checkoutView, tokenMatches } from "./checkout";
import { affected, clock, fail, isDuplicateKey, money, num, raiseAlert, requireDb, type Tx } from "./core";

type Staff = { id: number; role: string };

async function lockByBarcode(tx: Tx, barcode: string) {
  const [checkout] = await tx.select().from(workspaceCheckouts).where(eq(workspaceCheckouts.barcode, barcode)).for("update");
  if (!checkout) fail("checkout_not_found", "NOT_FOUND");
  return checkout;
}

/** Marks the checkout, its payments and its day passes paid in the caller's transaction. */
async function settle(tx: Tx, checkout: WorkspaceCheckout, staff: Staff, method: "cash" | "wallet", received: number, from: WorkspaceCheckout["status"]) {
  const now = clock.now();
  const result = await tx
    .update(workspaceCheckouts)
    .set({ status: "paid", paidAt: now, paidById: staff.id, receivedAmount: money(received) })
    .where(and(eq(workspaceCheckouts.id, checkout.id), eq(workspaceCheckouts.status, from), eq(workspaceCheckouts.total, checkout.total)));
  if (affected(result) !== 1) fail("already_settled", "CONFLICT");
  await tx.update(workspacePayments).set({ status: "paid", method, paidAt: now }).where(and(eq(workspacePayments.checkoutId, checkout.id), eq(workspacePayments.status, "pending")));
  await tx.update(workspaceDayPasses).set({ status: "active" }).where(and(eq(workspaceDayPasses.checkoutId, checkout.id), eq(workspaceDayPasses.status, "awaiting_cash")));
}

function assertCashPayable(checkout: WorkspaceCheckout, received: number) {
  if (checkout.status === "paid") fail("already_settled", "CONFLICT");
  if (checkout.status !== "awaiting_cash") fail("checkout_not_payable", "CONFLICT");
  if (!checkout.expiresAt || checkout.expiresAt <= clock.now()) fail("checkout_expired", "CONFLICT");
  if (!sameAmount(received, num(checkout.total))) fail("amount_must_match");
}

export async function settleCashByQr(staff: Staff, qrPayload: string, receivedAmount: number) {
  const parsed = parseCashQr(qrPayload);
  if (!parsed) fail("invalid_qr");
  const db = await requireDb();
  return db.transaction(async (tx) => {
    const checkout = await lockByBarcode(tx, parsed.checkoutId);
    if (!tokenMatches(parsed.token, checkout.tokenHash)) fail("invalid_qr");
    assertCashPayable(checkout, receivedAmount);
    await settle(tx, checkout, staff, "cash", receivedAmount, "awaiting_cash");
    await raiseAlert(tx, "cash_settled", "info", { checkoutId: checkout.barcode, total: num(checkout.total), by: staff.id, via: "qr" });
    return { checkoutId: checkout.barcode, status: "paid" as const, total: num(checkout.total) };
  });
}

/** Fallback when the camera cannot read the QR: staff pick the checkout from the queue. Flagged for the owner. */
export async function settleCashManual(staff: Staff, checkoutId: string, receivedAmount: number) {
  const db = await requireDb();
  return db.transaction(async (tx) => {
    const checkout = await lockByBarcode(tx, checkoutId);
    assertCashPayable(checkout, receivedAmount);
    await settle(tx, checkout, staff, "cash", receivedAmount, "awaiting_cash");
    await raiseAlert(tx, "cash_settled_manual", "warn", { checkoutId: checkout.barcode, total: num(checkout.total), by: staff.id, via: "manual" });
    return { checkoutId: checkout.barcode, status: "paid" as const, total: num(checkout.total) };
  });
}

export async function submitTransfer(userId: number, input: { checkoutId: string; senderPhone: string; reference: string }) {
  const phone = normalizeEgyptPhone(input.senderPhone);
  if (!phone) fail("invalid_phone");
  const reference = normalizeReference(input.reference);
  if (!reference) fail("invalid_reference");
  const db = await requireDb();
  try {
    return await db.transaction(async (tx) => {
      const checkout = await lockByBarcode(tx, input.checkoutId);
      if (checkout.userId !== userId) fail("checkout_not_found", "NOT_FOUND");
      if (checkout.status !== "awaiting_transfer" || !checkout.walletReceiver) fail("checkout_not_payable", "CONFLICT");
      if (!checkout.expiresAt || checkout.expiresAt <= clock.now()) fail("checkout_expired", "CONFLICT");
      const result = await tx
        .update(workspaceCheckouts)
        .set({ status: "transfer_submitted", senderPhone: phone, transferRef: reference, transferRefKey: transferRefKey(checkout.walletReceiver, reference), submittedAt: clock.now() })
        .where(and(eq(workspaceCheckouts.id, checkout.id), eq(workspaceCheckouts.status, "awaiting_transfer")));
      if (affected(result) !== 1) fail("checkout_not_payable", "CONFLICT");
      await raiseAlert(tx, "wallet_claim_pending", "info", { checkoutId: checkout.barcode, total: num(checkout.total) });
      return { checkoutId: checkout.barcode, status: "transfer_submitted" as const };
    });
  } catch (error) {
    if (isDuplicateKey(error)) fail("reference_used", "CONFLICT");
    throw error;
  }
}

export async function approveTransfer(staff: Staff, checkoutId: string, receivedAmount: number) {
  const db = await requireDb();
  return db.transaction(async (tx) => {
    const checkout = await lockByBarcode(tx, checkoutId);
    if (checkout.status === "paid") fail("already_settled", "CONFLICT");
    if (checkout.status !== "transfer_submitted") fail("checkout_not_payable", "CONFLICT");
    if (!sameAmount(receivedAmount, num(checkout.total))) fail("amount_must_match");
    await settle(tx, checkout, staff, "wallet", receivedAmount, "transfer_submitted");
    await raiseAlert(tx, "wallet_approved", "warn", { checkoutId: checkout.barcode, total: num(checkout.total), reference: checkout.transferRef, by: staff.id });
    return { checkoutId: checkout.barcode, status: "paid" as const };
  });
}

export async function rejectTransfer(staff: Staff, checkoutId: string, reason: string) {
  if (reason.trim().length < 3) fail("reason_required");
  const db = await requireDb();
  return db.transaction(async (tx) => {
    const checkout = await lockByBarcode(tx, checkoutId);
    if (checkout.status !== "transfer_submitted") fail("checkout_not_payable", "CONFLICT");
    // Clearing transferRefKey frees the reference: a rejected claim does not burn a real transfer number.
    await tx.update(workspaceCheckouts).set({ status: "awaiting_transfer", senderPhone: null, transferRef: null, transferRefKey: null, submittedAt: null, expiresAt: new Date(clock.now().getTime() + WALLET_SUBMIT_TTL_MS) }).where(eq(workspaceCheckouts.id, checkout.id));
    await raiseAlert(tx, "wallet_rejected", "warn", { checkoutId: checkout.barcode, reason: reason.trim().slice(0, 200), by: staff.id });
    return { checkoutId: checkout.barcode, status: "awaiting_transfer" as const };
  });
}

/** Reception queue: live cash QRs and wallet claims waiting for review, oldest first. */
export async function receptionQueue() {
  const db = await requireDb();
  const now = clock.now();
  const rows = await db
    .select({ checkout: workspaceCheckouts, name: users.name, phone: workspaceCustomers.phone, checkinId: workspaceCustomers.checkinId })
    .from(workspaceCheckouts)
    .innerJoin(users, eq(users.id, workspaceCheckouts.userId))
    .leftJoin(workspaceCustomers, eq(workspaceCustomers.userId, workspaceCheckouts.userId))
    .where(or(and(eq(workspaceCheckouts.status, "awaiting_cash"), gt(workspaceCheckouts.expiresAt, now)), inArray(workspaceCheckouts.status, ["transfer_submitted"])))
    .orderBy(asc(workspaceCheckouts.createdAt))
    .limit(100);
  return rows.map(({ checkout, name, phone, checkinId }) => ({
    ...checkoutView(checkout),
    customer: { name: name ?? "—", phone, checkinId },
    ageMinutes: Math.max(0, Math.floor((now.getTime() - new Date(checkout.createdAt).getTime()) / 60000)),
  }));
}

/** What reception sees after scanning a QR (token checked, nothing changed). */
export async function inspectCashQr(qrPayload: string) {
  const parsed = parseCashQr(qrPayload);
  if (!parsed) fail("invalid_qr");
  const db = await requireDb();
  const [row] = await db
    .select({ checkout: workspaceCheckouts, name: users.name, phone: workspaceCustomers.phone, checkinId: workspaceCustomers.checkinId })
    .from(workspaceCheckouts)
    .innerJoin(users, eq(users.id, workspaceCheckouts.userId))
    .leftJoin(workspaceCustomers, eq(workspaceCustomers.userId, workspaceCheckouts.userId))
    .where(eq(workspaceCheckouts.barcode, parsed.checkoutId))
    .limit(1);
  if (!row || !tokenMatches(parsed.token, row.checkout.tokenHash)) fail("invalid_qr");
  const ageMinutes = Math.max(0, Math.floor((clock.now().getTime() - new Date(row.checkout.createdAt).getTime()) / 60000));
  return { ...checkoutView(row.checkout), customer: { name: row.name ?? "—", phone: row.phone, checkinId: row.checkinId }, ageMinutes };
}

import { and, count, eq, gt, inArray, isNull, sum } from "drizzle-orm";

import { users, workspaceBookings, workspaceCustomers, workspaceDayPasses, workspacePayments, workspaceSessions } from "../../drizzle/schema";
import { cairoDate } from "../../lib/workspace/time";
import { normalizeEgyptPhone } from "../../shared/workspace/checkout";
import { expireCheckouts, myCheckouts } from "./checkout";
import { activeCustomer, clock, customerByCheckinId, ensureCustomer, fail, getSetting, makeCheckinCode, num, parseCheckinCode, priceType, raiseAlert, requireDb, type Exec } from "./core";
import { myOrders } from "./orders";
import { activeSessionView, sweepSessions } from "./sessions";

async function openDues(exec: Exec, userId: number) {
  const [row] = await exec
    .select({ total: sum(workspacePayments.amount), n: count() })
    .from(workspacePayments)
    .where(and(eq(workspacePayments.userId, userId), eq(workspacePayments.status, "pending"), isNull(workspacePayments.checkoutId), inArray(workspacePayments.kind, ["session", "order"])));
  return { total: num(row?.total), count: Number(row?.n ?? 0) };
}

/** Everything the customer app needs in one round trip. Expired QRs and overdue sessions are settled first. */
export async function customerDashboard(user: { id: number; name: string | null; email: string | null; role: string }) {
  const db = await requireDb();
  const now = clock.now();
  await sweepSessions(db, now, user.id);
  await expireCheckouts(now, user.id);
  const customer = await ensureCustomer(db, user.id);
  const [session, dues, checkouts, orders, passes, receiver] = await Promise.all([
    activeSessionView(db, user.id),
    openDues(db, user.id),
    myCheckouts(db, user.id),
    myOrders(db, user.id, 10),
    db.select().from(workspaceDayPasses).where(and(eq(workspaceDayPasses.userId, user.id), eq(workspaceDayPasses.serviceDate, cairoDate(now)), inArray(workspaceDayPasses.status, ["active", "awaiting_cash"]))),
    getSetting(db, "wallet.receiver"),
  ]);
  return {
    user: { name: user.name, email: user.email, role: user.role },
    profile: { phone: customer.phone, whatsapp: customer.whatsapp, studentStatus: customer.studentStatus, deleted: customer.deletedAt != null },
    priceType: priceType(customer),
    checkinCode: makeCheckinCode(customer.checkinId),
    session,
    dues,
    checkouts,
    orders,
    dayPasses: passes.map((p) => ({ spaceCode: p.spaceCode, status: p.status, amount: num(p.amount), serviceDate: p.serviceDate })),
    walletReceiver: receiver,
  };
}

export async function updateProfile(userId: number, input: { phone?: string | null; whatsapp?: string | null }) {
  const db = await requireDb();
  await activeCustomer(db, userId);
  const patch: { phone?: string | null; whatsapp?: string | null } = {};
  for (const key of ["phone", "whatsapp"] as const) {
    const value = input[key];
    if (value === undefined) continue;
    if (value === null || value.trim() === "") patch[key] = null;
    else {
      const normalized = normalizeEgyptPhone(value);
      if (!normalized) fail("invalid_phone");
      patch[key] = normalized;
    }
  }
  if (Object.keys(patch).length) await db.update(workspaceCustomers).set(patch).where(eq(workspaceCustomers.userId, userId));
  return { ok: true as const };
}

export async function requestStudent(userId: number) {
  const db = await requireDb();
  await activeCustomer(db, userId);
  await db.update(workspaceCustomers).set({ studentStatus: "pending" }).where(and(eq(workspaceCustomers.userId, userId), eq(workspaceCustomers.studentStatus, "none")));
  return { studentStatus: "pending" as const };
}

/** Staff view of a customer from a scanned WS1 code. Internal ids are never returned. */
export async function customerByCode(code: string) {
  const checkinId = parseCheckinCode(code);
  if (!checkinId) fail("invalid_code");
  const db = await requireDb();
  await sweepSessions(db, clock.now());
  const { customer, user } = await customerByCheckinId(db, checkinId);
  const [session, dues, visits] = await Promise.all([
    activeSessionView(db, user.id),
    openDues(db, user.id),
    db.select({ n: count() }).from(workspaceSessions).where(and(eq(workspaceSessions.userId, user.id), eq(workspaceSessions.status, "closed"))),
  ]);
  return {
    checkinId,
    name: user.name ?? "—",
    phone: customer.phone,
    whatsapp: customer.whatsapp,
    studentStatus: customer.studentStatus,
    priceType: priceType(customer),
    deleted: customer.deletedAt != null,
    session: session ? { spaceCode: session.spaceCode, openedAt: session.openedAt, hasDayPass: session.hasDayPass } : null,
    dues,
    visits: Number(visits[0]?.n ?? 0),
  };
}

export async function userIdForCheckin(checkinId: string) {
  const db = await requireDb();
  return (await customerByCheckinId(db, checkinId)).user.id;
}

export async function setStudentStatus(staffId: number, checkinId: string, verified: boolean) {
  const db = await requireDb();
  const { customer } = await customerByCheckinId(db, checkinId);
  const studentStatus = verified ? "verified" : "none";
  await db.update(workspaceCustomers).set({ studentStatus }).where(eq(workspaceCustomers.userId, customer.userId));
  await raiseAlert(db, "student_status_changed", "info", { checkinId, studentStatus, by: staffId });
  return { checkinId, studentStatus };
}

export async function deleteCustomer(adminId: number, checkinId: string, reason: string) {
  if (reason.trim().length < 3) fail("reason_required");
  const db = await requireDb();
  return db.transaction(async (tx) => {
    const { customer } = await customerByCheckinId(tx, checkinId);
    const userId = customer.userId;
    const [active] = await tx.select({ n: count() }).from(workspaceSessions).where(and(eq(workspaceSessions.userId, userId), eq(workspaceSessions.status, "active")));
    if (Number(active?.n ?? 0) > 0) fail("customer_has_active_session", "CONFLICT");
    const [unpaid] = await tx.select({ n: count() }).from(workspacePayments).where(and(eq(workspacePayments.userId, userId), eq(workspacePayments.status, "pending"), inArray(workspacePayments.kind, ["session", "order"])));
    if (Number(unpaid?.n ?? 0) > 0) fail("customer_has_unpaid_balance", "CONFLICT");
    await tx.update(workspaceCustomers).set({ deletedAt: clock.now(), deletedReason: reason.trim().slice(0, 200) }).where(eq(workspaceCustomers.userId, userId));
    await tx.update(workspaceBookings).set({ status: "cancelled" }).where(and(eq(workspaceBookings.userId, userId), eq(workspaceBookings.status, "booked"), gt(workspaceBookings.startsAt, clock.now())));
    await raiseAlert(tx, "customer_deleted", "warn", { checkinId, by: adminId, reason: reason.trim().slice(0, 200) });
    return { checkinId, deleted: true as const };
  });
}

export async function customerNames(ids: number[]) {
  if (!ids.length) return new Map<number, string>();
  const db = await requireDb();
  const rows = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids));
  return new Map(rows.map((r) => [r.id, r.name ?? "—"]));
}

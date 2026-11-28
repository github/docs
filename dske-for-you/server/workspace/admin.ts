import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, like, lt, or, sum } from "drizzle-orm";

import { users, workspaceAlerts, workspaceCheckouts, workspaceMenuItems, workspaceOrders, workspacePayments, workspaceSessions, workspaceSettings, workspaceSpaces } from "../../drizzle/schema";
import { cairoDate, cairoInstant } from "../../lib/workspace/time";
import { normalizeEgyptPhone, round2 } from "../../shared/workspace/checkout";
import { spacesWithOccupancy } from "./catalog";
import { affected, clock, fail, num, raiseAlert, requireDb } from "./core";

type Actor = { id: number; role: string };

function dayBounds(date: string) {
  const start = cairoInstant(date, "00:00");
  return { start, end: new Date(start.getTime() + 86400_000) };
}

/** Revenue = payments marked paid during the Cairo date. Equals the sum of the payment rows by construction. */
export async function closeDay(date: string) {
  const db = await requireDb();
  const { start, end } = dayBounds(date);
  const paidInDay = and(eq(workspacePayments.status, "paid"), gte(workspacePayments.paidAt, start), lt(workspacePayments.paidAt, end));
  const [byMethod, byKind, bySpace, orders] = await Promise.all([
    db.select({ method: workspacePayments.method, total: sum(workspacePayments.amount), n: count() }).from(workspacePayments).where(paidInDay).groupBy(workspacePayments.method),
    db.select({ kind: workspacePayments.kind, total: sum(workspacePayments.amount), n: count() }).from(workspacePayments).where(paidInDay).groupBy(workspacePayments.kind),
    db.select({ spaceCode: workspaceSessions.spaceCode, sessions: count(), minutes: sum(workspaceSessions.billedMinutes), billed: sum(workspaceSessions.amount) }).from(workspaceSessions).where(and(eq(workspaceSessions.serviceDate, date), eq(workspaceSessions.status, "closed"))).groupBy(workspaceSessions.spaceCode),
    db.select({ n: count() }).from(workspaceOrders).where(and(gte(workspaceOrders.createdAt, start), lt(workspaceOrders.createdAt, end))),
  ]);
  const methods = byMethod.map((r) => ({ method: r.method, total: num(r.total), count: Number(r.n) }));
  return {
    date,
    revenue: round2(methods.reduce((s, m) => s + m.total, 0)),
    byMethod: methods,
    byKind: byKind.map((r) => ({ kind: r.kind, total: num(r.total), count: Number(r.n) })),
    bySpace: bySpace.map((r) => ({ spaceCode: r.spaceCode, sessions: Number(r.sessions), minutes: num(r.minutes), billed: num(r.billed) })),
    orders: Number(orders[0]?.n ?? 0),
  };
}

export async function ownerOverview(date = cairoDate(clock.now())) {
  const db = await requireDb();
  const [day, occupancy, openAlerts, recentAlerts, queue, kitchen] = await Promise.all([
    closeDay(date),
    spacesWithOccupancy(db),
    db.select().from(workspaceAlerts).where(isNull(workspaceAlerts.acknowledgedAt)).orderBy(desc(workspaceAlerts.createdAt)).limit(30),
    db.select().from(workspaceAlerts).where(isNotNull(workspaceAlerts.acknowledgedAt)).orderBy(desc(workspaceAlerts.createdAt)).limit(10),
    db.select({ n: count() }).from(workspaceCheckouts).where(or(and(eq(workspaceCheckouts.status, "awaiting_cash"), gte(workspaceCheckouts.expiresAt, clock.now())), eq(workspaceCheckouts.status, "transfer_submitted"))),
    db.select({ n: count() }).from(workspaceOrders).where(inArray(workspaceOrders.status, ["new", "preparing", "ready"])),
  ]);
  const alert = (a: typeof openAlerts[number]) => ({ id: a.id, kind: a.kind, severity: a.severity, payload: JSON.parse(a.payloadJson) as Record<string, unknown>, createdAt: a.createdAt, acknowledged: a.acknowledgedAt != null });
  return { day, occupancy, alerts: openAlerts.map(alert), recentAlerts: recentAlerts.map(alert), pendingPayments: Number(queue[0]?.n ?? 0), openOrders: Number(kitchen[0]?.n ?? 0) };
}

export async function acknowledgeAlert(actor: Actor, alertId: number) {
  const db = await requireDb();
  await db.update(workspaceAlerts).set({ acknowledgedAt: clock.now(), acknowledgedById: actor.id }).where(and(eq(workspaceAlerts.id, alertId), isNull(workspaceAlerts.acknowledgedAt)));
  return { id: alertId };
}

export async function setCapacity(actor: Actor, spaceCode: string, capacity: number | null) {
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 500)) fail("invalid_capacity");
  const db = await requireDb();
  const result = await db.update(workspaceSpaces).set({ capacity }).where(eq(workspaceSpaces.code, spaceCode));
  if (affected(result) !== 1) fail("space_not_found", "NOT_FOUND");
  await raiseAlert(db, "capacity_changed", "info", { spaceCode, capacity, by: actor.id });
  return { spaceCode, capacity };
}

export async function setMenuItem(actor: Actor, code: string, patch: { price?: number; active?: boolean }) {
  if (patch.price !== undefined && (!Number.isFinite(patch.price) || patch.price <= 0 || patch.price > 10000)) fail("invalid_price");
  const db = await requireDb();
  const set: { price?: string; active?: number } = {};
  if (patch.price !== undefined) set.price = round2(patch.price).toFixed(2);
  if (patch.active !== undefined) set.active = patch.active ? 1 : 0;
  if (!Object.keys(set).length) return { code };
  const result = await db.update(workspaceMenuItems).set(set).where(eq(workspaceMenuItems.code, code));
  if (affected(result) !== 1) fail("invalid_items", "NOT_FOUND");
  await raiseAlert(db, "menu_item_changed", "info", { code, ...patch, by: actor.id });
  return { code, ...patch };
}

export async function allMenuItems() {
  const db = await requireDb();
  const rows = await db.select().from(workspaceMenuItems).orderBy(asc(workspaceMenuItems.categoryCode), asc(workspaceMenuItems.id));
  return rows.map((r) => ({ code: r.code, categoryCode: r.categoryCode, nameAr: r.nameAr, nameEn: r.nameEn, price: num(r.price), active: r.active === 1 }));
}

export async function listUsers(search?: string) {
  const db = await requireDb();
  const term = search?.trim();
  const rows = await db.select({ id: users.id, name: users.name, email: users.email, role: users.role, lastSignedIn: users.lastSignedIn }).from(users)
    .where(term ? or(like(users.name, `%${term}%`), like(users.email, `%${term}%`)) : undefined)
    .orderBy(desc(users.lastSignedIn)).limit(50);
  return rows;
}

const ELEVATED = ["admin", "owner"];
/** Admins manage customer/reception roles; only the owner grants or removes admin/owner; nobody edits their own role. */
export async function setRole(actor: Actor, userId: number, role: "user" | "reception" | "admin" | "owner") {
  if (actor.id === userId) fail("role_change_forbidden", "FORBIDDEN");
  const db = await requireDb();
  const [target] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
  if (!target) fail("user_not_found", "NOT_FOUND");
  const touchesElevated = ELEVATED.includes(role) || ELEVATED.includes(target.role);
  if (touchesElevated && actor.role !== "owner") fail("role_change_forbidden", "FORBIDDEN");
  await db.update(users).set({ role }).where(eq(users.id, userId));
  await raiseAlert(db, "role_changed", touchesElevated ? "critical" : "warn", { userId, from: target.role, to: role, by: actor.id });
  return { userId, role };
}

export async function setWalletReceiver(actor: Actor, phone: string) {
  const normalized = normalizeEgyptPhone(phone);
  if (!normalized) fail("invalid_phone");
  const db = await requireDb();
  await db.insert(workspaceSettings).values({ key: "wallet.receiver", value: normalized, updatedById: actor.id }).onDuplicateKeyUpdate({ set: { value: normalized, updatedById: actor.id } });
  await raiseAlert(db, "wallet_receiver_changed", "critical", { receiver: normalized, by: actor.id });
  return { walletReceiver: normalized };
}

const csvCell = (value: unknown) => {
  const text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Paid payments between two Cairo dates (inclusive) as CSV. Formula-looking cells are prefixed to stay inert in spreadsheets. */
export async function exportPayments(from: string, to: string) {
  const db = await requireDb();
  const rows = await db
    .select({ id: workspacePayments.id, paidAt: workspacePayments.paidAt, kind: workspacePayments.kind, method: workspacePayments.method, amount: workspacePayments.amount, customer: users.name })
    .from(workspacePayments)
    .innerJoin(users, eq(users.id, workspacePayments.userId))
    .where(and(eq(workspacePayments.status, "paid"), gte(workspacePayments.paidAt, dayBounds(from).start), lt(workspacePayments.paidAt, dayBounds(to).end)))
    .orderBy(asc(workspacePayments.paidAt));
  const safe = (v: unknown) => { const s = v == null ? "" : String(v); return /^[=+\-@]/.test(s) ? `'${s}` : v; };
  const lines = [["id", "paid_at", "kind", "method", "amount_egp", "customer"].join(",")];
  for (const r of rows) lines.push([r.id, r.paidAt, r.kind, r.method, num(r.amount).toFixed(2), safe(r.customer)].map(csvCell).join(","));
  return { from, to, count: rows.length, csv: lines.join("\n") };
}

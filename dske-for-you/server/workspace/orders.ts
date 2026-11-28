import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { users, workspaceMenuItems, workspaceOrders, workspacePayments, workspaceSessions } from "../../drizzle/schema";
import { round2 } from "../../shared/workspace/checkout";
import { affected, clock, ensureCustomer, fail, lockActiveCustomer, money, num, requireDb, toSecond, type Exec } from "./core";

export type OrderLine = { code: string; nameAr: string; nameEn: string; quantity: number; unitPrice: number };
const NEXT: Record<string, "preparing" | "ready" | "delivered" | undefined> = { new: "preparing", preparing: "ready", ready: "delivered" };

export function parseOrderLines(json: string): OrderLine[] {
  try {
    const raw: unknown = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((r) => {
      const v = r as Partial<OrderLine> & { itemId?: string };
      // Legacy rows stored only { itemId, quantity }: keep them readable.
      const code = v.code ?? v.itemId;
      if (typeof code !== "string" || typeof v.quantity !== "number") return [];
      return [{ code, nameAr: v.nameAr ?? code, nameEn: v.nameEn ?? code, quantity: v.quantity, unitPrice: typeof v.unitPrice === "number" ? v.unitPrice : 0 }];
    });
  } catch {
    return [];
  }
}

export async function createOrder(userId: number, items: { code: string; quantity: number }[]) {
  const merged = new Map<string, number>();
  for (const item of items) merged.set(item.code, (merged.get(item.code) ?? 0) + item.quantity);
  if (!merged.size || [...merged.values()].some((q) => !Number.isInteger(q) || q < 1 || q > 50)) fail("invalid_items");
  const db = await requireDb();
  await ensureCustomer(db, userId);
  return db.transaction(async (tx) => {
    await lockActiveCustomer(tx, userId);
    const [session] = await tx.select().from(workspaceSessions).where(and(eq(workspaceSessions.userId, userId), eq(workspaceSessions.status, "active"))).limit(1);
    if (!session) fail("no_active_session");
    const codes = [...merged.keys()];
    const menu = await tx.select().from(workspaceMenuItems).where(and(inArray(workspaceMenuItems.code, codes), eq(workspaceMenuItems.active, 1)));
    if (menu.length !== codes.length || menu.some((m) => !(num(m.price) > 0))) fail("invalid_items");
    const lines: OrderLine[] = menu.map((m) => ({ code: m.code, nameAr: m.nameAr, nameEn: m.nameEn, quantity: merged.get(m.code)!, unitPrice: num(m.price) }));
    const total = round2(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
    const itemCount = lines.reduce((s, l) => s + l.quantity, 0);
    const [order] = await tx.insert(workspaceOrders).values({ userId, sessionId: session.id, itemCount, total: money(total), itemsJson: JSON.stringify(lines), status: "new", createdAt: toSecond(clock.now()) }).$returningId();
    await tx.insert(workspacePayments).values({ userId, orderId: order.id, kind: "order", method: "unassigned", status: "pending", amount: money(total) });
    return { orderId: order.id, total, itemCount, lines };
  });
}

export async function myOrders(exec: Exec, userId: number, limit = 20) {
  const rows = await exec.select().from(workspaceOrders).where(eq(workspaceOrders.userId, userId)).orderBy(desc(workspaceOrders.createdAt)).limit(limit);
  return rows.map((o) => ({ id: o.id, status: o.status, total: num(o.total), itemCount: o.itemCount, createdAt: o.createdAt, lines: parseOrderLines(o.itemsJson) }));
}

/** Staff kitchen board: open orders, oldest first, with minutes waiting. */
export async function kitchenBoard() {
  const db = await requireDb();
  const rows = await db
    .select({ order: workspaceOrders, customerName: users.name, spaceCode: workspaceSessions.spaceCode })
    .from(workspaceOrders)
    .innerJoin(users, eq(users.id, workspaceOrders.userId))
    .leftJoin(workspaceSessions, eq(workspaceSessions.id, workspaceOrders.sessionId))
    .where(inArray(workspaceOrders.status, ["new", "preparing", "ready"]))
    .orderBy(asc(workspaceOrders.createdAt))
    .limit(100);
  const now = clock.now().getTime();
  return rows.map(({ order, customerName, spaceCode }) => ({
    id: order.id,
    status: order.status,
    customerName: customerName ?? "—",
    spaceCode,
    total: num(order.total),
    lines: parseOrderLines(order.itemsJson),
    createdAt: order.createdAt,
    minutesWaiting: Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 60000)),
  }));
}

export async function advanceOrder(orderId: number, to: "preparing" | "ready" | "delivered" | "cancelled") {
  const db = await requireDb();
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(workspaceOrders).where(eq(workspaceOrders.id, orderId)).for("update");
    if (!order) fail("order_not_found", "NOT_FOUND");
    const allowed = to === "cancelled" ? order.status === "new" : NEXT[order.status] === to;
    if (!allowed) fail("invalid_transition", "CONFLICT");
    if (to === "cancelled") {
      const [payment] = await tx.select().from(workspacePayments).where(eq(workspacePayments.orderId, orderId)).limit(1);
      // A payment already inside an open checkout would leave that checkout's total stale.
      if (payment && (payment.status !== "pending" || payment.checkoutId != null)) fail("invalid_transition", "CONFLICT");
    }
    const result = await tx.update(workspaceOrders).set({ status: to }).where(and(eq(workspaceOrders.id, orderId), eq(workspaceOrders.status, order.status)));
    if (affected(result) !== 1) fail("invalid_transition", "CONFLICT");
    if (to === "cancelled") {
      // An unpaid order that is cancelled is no longer owed. Paid ones stay paid (refunds are handled at the desk).
      await tx.update(workspacePayments).set({ status: "failed" }).where(and(eq(workspacePayments.orderId, orderId), eq(workspacePayments.status, "pending")));
    }
    return { orderId, status: to };
  });
}

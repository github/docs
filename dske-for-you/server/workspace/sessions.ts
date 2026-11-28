import { and, count, eq, ne, sum } from "drizzle-orm";

import { workspaceDayPasses, workspacePayments, workspaceSessions, type WorkspaceSession } from "../../drizzle/schema";
import { PRICING_RULES } from "../../lib/workspace/data";
import { liveEstimate } from "../../lib/workspace/pricing";
import { cairoDate, closingInstant } from "../../lib/workspace/time";
import { DEFAULT_HOURS, isOpen } from "../../lib/workspace/utils";
import { roomBookedByOther } from "./bookings";
import { spaceForUpdate } from "./catalog";
import { affected, clock, ensureCustomer, fail, isDuplicateKey, lockActiveCustomer, money, num, priceType, raiseAlert, requireDb, toSecond, type Exec } from "./core";

export const STALE_SESSION_HOURS = 12;
type CloseReason = "customer" | "staff" | "closing_time" | "stale";

/** When an active session must end on its own: closing time of its service date, or 12 h after opening. */
export function autoCloseAt(session: Pick<WorkspaceSession, "openedAt" | "serviceDate">): { at: Date; reason: "closing_time" | "stale" } {
  const opened = new Date(session.openedAt);
  const stale = new Date(opened.getTime() + STALE_SESSION_HOURS * 3600_000);
  const closing = closingInstant(session.serviceDate ?? cairoDate(opened));
  if (closing && closing > opened && closing <= stale) return { at: closing, reason: "closing_time" };
  return { at: stale, reason: "stale" };
}

async function pricingContext(exec: Exec, session: WorkspaceSession) {
  const serviceDate = session.serviceDate ?? cairoDate(new Date(session.openedAt));
  const [pass] = await exec
    .select({ n: count() })
    .from(workspaceDayPasses)
    .where(and(eq(workspaceDayPasses.userId, session.userId), eq(workspaceDayPasses.spaceCode, session.spaceCode), eq(workspaceDayPasses.serviceDate, serviceDate), eq(workspaceDayPasses.status, "active")));
  const [charged] = await exec
    .select({ total: sum(workspaceSessions.amount) })
    .from(workspaceSessions)
    .where(and(eq(workspaceSessions.userId, session.userId), eq(workspaceSessions.spaceCode, session.spaceCode), eq(workspaceSessions.serviceDate, serviceDate), eq(workspaceSessions.status, "closed"), ne(workspaceSessions.id, session.id)));
  return { serviceDate, hasDayPass: Number(pass?.n ?? 0) > 0, alreadyChargedToday: num(charged?.total) };
}

export async function priceSession(exec: Exec, session: WorkspaceSession, closedAt: Date) {
  const ctx = await pricingContext(exec, session);
  const type = session.customerType ?? "non_student";
  return { ...ctx, ...liveEstimate(PRICING_RULES, session.spaceCode, type, new Date(session.openedAt), closedAt, ctx.alreadyChargedToday, 0, ctx.hasDayPass) };
}

export async function openSession(userId: number, spaceCode: string, opts: { openedById?: number; overrideHours?: boolean } = {}) {
  const db = await requireDb();
  const now = toSecond(clock.now());
  if (!opts.overrideHours && !isOpen(DEFAULT_HOURS, now)) fail("outside_hours");
  await sweepSessions(db, now, userId);
  await ensureCustomer(db, userId);
  return db.transaction(async (tx) => {
    const customer = await lockActiveCustomer(tx, userId);
    const space = await spaceForUpdate(tx, spaceCode);
    if (!space) fail("space_not_found", "NOT_FOUND");
    if (space.kind === "classroom") fail("classroom_requires_offer");
    // A booked classroom belongs to its booker for the booked time; walk-ins are refused.
    if (space.kind === "room" && (await roomBookedByOther(tx, spaceCode, userId, now))) fail("room_booked", "CONFLICT");
    if (space.capacity != null) {
      // Locking read: counts the latest committed sessions, never a stale snapshot.
      const [row] = await tx.select({ n: count() }).from(workspaceSessions).where(and(eq(workspaceSessions.spaceCode, spaceCode), eq(workspaceSessions.status, "active"))).for("update");
      if (Number(row?.n ?? 0) >= space.capacity) fail("space_full", "CONFLICT");
    }
    try {
      const [created] = await tx
        .insert(workspaceSessions)
        .values({ userId, spaceCode, status: "active", openedAt: now, customerType: priceType(customer), serviceDate: cairoDate(now), openedById: opts.openedById ?? null })
        .$returningId();
      return { id: created.id, spaceCode, openedAt: now };
    } catch (error) {
      if (isDuplicateKey(error)) fail("already_active", "CONFLICT");
      throw error;
    }
  });
}

async function closeLocked(exec: Exec, session: WorkspaceSession, at: Date, reason: CloseReason) {
  const priced = await priceSession(exec, session, at);
  const result = await exec
    .update(workspaceSessions)
    .set({ status: "closed", closedAt: at, billedMinutes: priced.billedMinutes, amount: money(priced.amount), closeReason: reason })
    .where(and(eq(workspaceSessions.id, session.id), eq(workspaceSessions.status, "active")));
  if (affected(result) !== 1) return null;
  if (priced.amount > 0) {
    await exec.insert(workspacePayments).values({ userId: session.userId, sessionId: session.id, kind: "session", method: "unassigned", status: "pending", amount: money(priced.amount) });
  }
  return { sessionId: session.id, spaceCode: session.spaceCode, billedMinutes: priced.billedMinutes, amount: priced.amount, hasDayPass: priced.hasDayPass };
}

export async function closeSession(userId: number, reason: "customer" | "staff" = "customer") {
  const db = await requireDb();
  const outcome = await db.transaction(async (tx) => {
    const [session] = await tx.select().from(workspaceSessions).where(and(eq(workspaceSessions.userId, userId), eq(workspaceSessions.status, "active"))).for("update");
    if (!session) return null;
    const auto = autoCloseAt(session);
    const now = toSecond(clock.now());
    const at = now < auto.at ? now : auto.at;
    return closeLocked(tx, session, at, now < auto.at ? reason : auto.reason);
  });
  if (!outcome) fail("no_active_session", "NOT_FOUND");
  return outcome;
}

/** Closes sessions past closing time or older than 12 h. Safe to run concurrently (conditional update). */
export async function sweepSessions(exec: Exec, now = clock.now(), userId?: number) {
  const active = await exec
    .select()
    .from(workspaceSessions)
    .where(userId ? and(eq(workspaceSessions.status, "active"), eq(workspaceSessions.userId, userId)) : eq(workspaceSessions.status, "active"));
  let closed = 0;
  for (const session of active) {
    const auto = autoCloseAt(session);
    if (now < auto.at) continue;
    const db = await requireDb();
    const done = await db.transaction(async (tx) => {
      const [locked] = await tx.select().from(workspaceSessions).where(and(eq(workspaceSessions.id, session.id), eq(workspaceSessions.status, "active"))).for("update");
      if (!locked) return null;
      const result = await closeLocked(tx, locked, auto.at, auto.reason);
      if (result && auto.reason === "stale") await raiseAlert(tx, "stale_session_closed", "warn", { sessionId: locked.id, spaceCode: locked.spaceCode, hours: STALE_SESSION_HOURS, amount: result.amount });
      return result;
    });
    if (done) closed++;
  }
  return closed;
}

export async function activeSessionView(exec: Exec, userId: number) {
  const [session] = await exec.select().from(workspaceSessions).where(and(eq(workspaceSessions.userId, userId), eq(workspaceSessions.status, "active"))).limit(1);
  if (!session) return null;
  const ctx = await pricingContext(exec, session);
  return {
    id: session.id,
    spaceCode: session.spaceCode,
    openedAt: session.openedAt,
    customerType: session.customerType ?? "non_student",
    alreadyChargedToday: ctx.alreadyChargedToday,
    hasDayPass: ctx.hasDayPass,
    autoCloseAt: autoCloseAt(session).at,
  };
}

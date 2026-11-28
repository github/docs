import { and, asc, eq, isNull, like, or } from "drizzle-orm";

import { users, workspaceCustomers, workspaceSessions } from "../../drizzle/schema";
import { normalizeEgyptPhone } from "../../shared/workspace/checkout";
import { autoCloseAt, priceSession, sweepSessions } from "./sessions";
import { clock, makeCheckinCode, requireDb, toSecond } from "./core";

/** Everyone in the space right now, longest-seated first, with the amount their session would cost if closed now. */
export async function liveFloor() {
  const db = await requireDb();
  const now = toSecond(clock.now());
  await sweepSessions(db, now);
  const rows = await db
    .select({ session: workspaceSessions, name: users.name, checkinId: workspaceCustomers.checkinId })
    .from(workspaceSessions)
    .innerJoin(users, eq(users.id, workspaceSessions.userId))
    .innerJoin(workspaceCustomers, eq(workspaceCustomers.userId, workspaceSessions.userId))
    .where(eq(workspaceSessions.status, "active"))
    .orderBy(asc(workspaceSessions.openedAt));
  return Promise.all(rows.map(async ({ session, name, checkinId }) => {
    const price = await priceSession(db, session, now);
    return {
      checkinId,
      code: makeCheckinCode(checkinId),
      name: name ?? "—",
      spaceCode: session.spaceCode,
      customerType: session.customerType ?? "non_student",
      openedAt: session.openedAt,
      minutes: Math.max(0, Math.floor((now.getTime() - new Date(session.openedAt).getTime()) / 60_000)),
      amountNow: price.amount,
      hasDayPass: price.hasDayPass,
      autoCloseAt: autoCloseAt(session).at,
    };
  }));
}

/** Reception search by name or Egyptian mobile (any common format). Deleted customers are excluded. At most 10 rows. */
export async function searchCustomers(query: string) {
  const term = query.trim();
  if (term.length < 2) return [];
  const db = await requireDb();
  const digits = term.replace(/\D/g, "");
  const phone = normalizeEgyptPhone(term) ?? (digits.length >= 4 ? digits : null);
  const escaped = term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const rows = await db
    .select({ checkinId: workspaceCustomers.checkinId, name: users.name, phone: workspaceCustomers.phone, whatsapp: workspaceCustomers.whatsapp, studentStatus: workspaceCustomers.studentStatus, active: workspaceSessions.id })
    .from(workspaceCustomers)
    .innerJoin(users, eq(users.id, workspaceCustomers.userId))
    .leftJoin(workspaceSessions, and(eq(workspaceSessions.userId, workspaceCustomers.userId), eq(workspaceSessions.status, "active")))
    .where(and(isNull(workspaceCustomers.deletedAt), or(
      like(users.name, `%${escaped}%`),
      ...(phone ? [like(workspaceCustomers.phone, `%${phone}%`), like(workspaceCustomers.whatsapp, `%${phone}%`)] : []),
    )))
    .orderBy(asc(users.name))
    .limit(10);
  return rows.map((r) => ({ code: makeCheckinCode(r.checkinId), name: r.name ?? "—", phone: r.phone, whatsapp: r.whatsapp, studentStatus: r.studentStatus, inSpace: r.active != null }));
}

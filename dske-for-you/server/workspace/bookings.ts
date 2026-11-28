import { and, asc, eq, gt, gte, lt } from "drizzle-orm";

import { users, workspaceBookings } from "../../drizzle/schema";
import { cairoDate, cairoInstant, openWindow } from "../../lib/workspace/time";
import { spaceForUpdate } from "./catalog";
import { affected, clock, ensureCustomer, fail, lockActiveCustomer, requireDb, type Exec } from "./core";

export const BOOKING_STEP_MIN = 15;
export const BOOKING_MIN_MIN = 30;
export const BOOKING_MAX_MIN = 480;
export const BOOKING_HORIZON_DAYS = 60;
const CLASSROOM = "classroom";

export function validateSlot(start: Date, minutes: number, now: Date) {
  if (Number.isNaN(start.getTime())) fail("invalid_slot");
  if (start.getUTCSeconds() !== 0 || start.getUTCMilliseconds() !== 0 || start.getUTCMinutes() % BOOKING_STEP_MIN !== 0 || minutes % BOOKING_STEP_MIN !== 0) fail("invalid_slot_alignment");
  if (minutes < BOOKING_MIN_MIN || minutes > BOOKING_MAX_MIN) fail("invalid_duration");
  if (start < now) fail("slot_in_past");
  if (start.getTime() > now.getTime() + BOOKING_HORIZON_DAYS * 86400_000) fail("slot_too_far");
  const end = new Date(start.getTime() + minutes * 60_000);
  const window = openWindow(cairoDate(start));
  if (!window || start < window.opens || end > window.closes) fail("slot_outside_hours");
  return end;
}

export async function createBooking(userId: number, input: { startsAt: string; minutes: number; note?: string }) {
  const now = clock.now();
  const start = new Date(input.startsAt);
  const end = validateSlot(start, input.minutes, now);
  const db = await requireDb();
  await ensureCustomer(db, userId);
  return db.transaction(async (tx) => {
    await lockActiveCustomer(tx, userId);
    if (!(await spaceForUpdate(tx, CLASSROOM))) fail("space_not_found", "NOT_FOUND"); // serialises bookings
    const clash = await tx.select({ id: workspaceBookings.id }).from(workspaceBookings).where(and(eq(workspaceBookings.spaceCode, CLASSROOM), eq(workspaceBookings.status, "booked"), lt(workspaceBookings.startsAt, end), gt(workspaceBookings.endsAt, start))).limit(1).for("update");
    if (clash.length) fail("slot_taken", "CONFLICT");
    const note = input.note?.trim().slice(0, 300) || null;
    const [created] = await tx.insert(workspaceBookings).values({ userId, spaceCode: CLASSROOM, startsAt: start, endsAt: end, status: "booked", note }).$returningId();
    return { id: created.id, startsAt: start, endsAt: end, status: "booked" as const };
  });
}

export async function myBookings(exec: Exec, userId: number) {
  const since = new Date(clock.now().getTime() - 7 * 86400_000);
  const rows = await exec.select().from(workspaceBookings).where(and(eq(workspaceBookings.userId, userId), gte(workspaceBookings.startsAt, since))).orderBy(asc(workspaceBookings.startsAt)).limit(50);
  return rows.map((b) => ({ id: b.id, startsAt: b.startsAt, endsAt: b.endsAt, status: b.status, note: b.note }));
}

/** Busy ranges for one Cairo date (no customer details). */
export async function classroomDay(date: string) {
  const dayStart = cairoInstant(date, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 86400_000);
  const db = await requireDb();
  const rows = await db
    .select({ id: workspaceBookings.id, startsAt: workspaceBookings.startsAt, endsAt: workspaceBookings.endsAt, userId: workspaceBookings.userId, note: workspaceBookings.note, name: users.name })
    .from(workspaceBookings)
    .innerJoin(users, eq(users.id, workspaceBookings.userId))
    .where(and(eq(workspaceBookings.spaceCode, CLASSROOM), eq(workspaceBookings.status, "booked"), lt(workspaceBookings.startsAt, dayEnd), gt(workspaceBookings.endsAt, dayStart)))
    .orderBy(asc(workspaceBookings.startsAt));
  return { date, window: openWindow(date), rows };
}

export async function cancelBooking(actor: { id: number; staff: boolean }, bookingId: number) {
  const db = await requireDb();
  const [booking] = await db.select().from(workspaceBookings).where(eq(workspaceBookings.id, bookingId)).limit(1);
  if (!booking || (!actor.staff && booking.userId !== actor.id)) fail("booking_not_found", "NOT_FOUND");
  if (!actor.staff && booking.startsAt <= clock.now()) fail("invalid_transition", "CONFLICT");
  const result = await db.update(workspaceBookings).set({ status: "cancelled" }).where(and(eq(workspaceBookings.id, bookingId), eq(workspaceBookings.status, "booked")));
  if (affected(result) !== 1) fail("invalid_transition", "CONFLICT");
  return { id: bookingId, status: "cancelled" as const };
}

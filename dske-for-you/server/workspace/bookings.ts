import { and, asc, eq, gt, gte, inArray, lt, lte, ne } from "drizzle-orm";

import { users, workspaceBookings } from "../../drizzle/schema";
import { BOOKABLE_ROOMS, PRICING_RULES, type BookableRoom } from "../../lib/workspace/data";
import { cairoDate, cairoInstant, openWindow } from "../../lib/workspace/time";
import { round2 } from "../../shared/workspace/checkout";
import { spaceForUpdate } from "./catalog";
import { affected, clock, ensureCustomer, fail, lockActiveCustomer, requireDb, type Exec } from "./core";

export const BOOKING_STEP_MIN = 15;
export const BOOKING_MIN_MIN = 30;
export const BOOKING_MAX_MIN = 480;
export const BOOKING_HORIZON_DAYS = 60;
/** Rooms whose bookings reception still sees: the three classrooms plus the retired generic "classroom". */
const DAY_VIEW_CODES = [...BOOKABLE_ROOMS, "classroom"];
/** Estimate shown before booking; the customer pays the real time through the normal room session. */
export function bookingEstimate(room: string, minutes: number): number | null {
  // Classroom rules are per room (customerType null): the same price for every customer type.
  const rule = BOOKABLE_ROOMS.includes(room as BookableRoom) ? PRICING_RULES.find((r) => r.spaceCode === room && r.customerType === null) : undefined;
  return rule?.hourlyRate != null ? round2((rule.hourlyRate * minutes) / 60) : null;
}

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

export async function createBooking(userId: number, input: { spaceCode: BookableRoom; startsAt: string; minutes: number; note?: string }) {
  if (!BOOKABLE_ROOMS.includes(input.spaceCode)) fail("space_not_found", "NOT_FOUND");
  const now = clock.now();
  const start = new Date(input.startsAt);
  const end = validateSlot(start, input.minutes, now);
  const db = await requireDb();
  await ensureCustomer(db, userId);
  return db.transaction(async (tx) => {
    await lockActiveCustomer(tx, userId);
    if (!(await spaceForUpdate(tx, input.spaceCode))) fail("space_not_found", "NOT_FOUND"); // serialises bookings per room
    const clash = await tx.select({ id: workspaceBookings.id }).from(workspaceBookings).where(and(eq(workspaceBookings.spaceCode, input.spaceCode), eq(workspaceBookings.status, "booked"), lt(workspaceBookings.startsAt, end), gt(workspaceBookings.endsAt, start))).limit(1).for("update");
    if (clash.length) fail("slot_taken", "CONFLICT");
    const note = input.note?.trim().slice(0, 300) || null;
    const [created] = await tx.insert(workspaceBookings).values({ userId, spaceCode: input.spaceCode, startsAt: start, endsAt: end, status: "booked", note }).$returningId();
    return { id: created.id, spaceCode: input.spaceCode, startsAt: start, endsAt: end, status: "booked" as const, estimate: bookingEstimate(input.spaceCode, input.minutes) };
  });
}

export async function myBookings(exec: Exec, userId: number) {
  const since = new Date(clock.now().getTime() - 7 * 86400_000);
  const rows = await exec.select().from(workspaceBookings).where(and(eq(workspaceBookings.userId, userId), gte(workspaceBookings.startsAt, since))).orderBy(asc(workspaceBookings.startsAt)).limit(50);
  return rows.map((b) => ({ id: b.id, spaceCode: b.spaceCode, startsAt: b.startsAt, endsAt: b.endsAt, status: b.status, note: b.note, estimate: bookingEstimate(b.spaceCode, Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60_000)) }));
}

/** Bookings on one Cairo date: one room for customers (busy ranges only, filtered by the router), all rooms for staff. */
export async function roomsDay(date: string, room?: BookableRoom) {
  const dayStart = cairoInstant(date, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 86400_000);
  const db = await requireDb();
  const rows = await db
    .select({ id: workspaceBookings.id, spaceCode: workspaceBookings.spaceCode, startsAt: workspaceBookings.startsAt, endsAt: workspaceBookings.endsAt, userId: workspaceBookings.userId, note: workspaceBookings.note, name: users.name })
    .from(workspaceBookings)
    .innerJoin(users, eq(users.id, workspaceBookings.userId))
    .where(and(room ? eq(workspaceBookings.spaceCode, room) : inArray(workspaceBookings.spaceCode, DAY_VIEW_CODES), eq(workspaceBookings.status, "booked"), lt(workspaceBookings.startsAt, dayEnd), gt(workspaceBookings.endsAt, dayStart)))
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

/** Another customer's booking covering `at` in this room, if any (used to stop walk-ins taking a booked room). */
export async function roomBookedByOther(exec: Exec, room: string, userId: number, at: Date) {
  const rows = await exec.select({ id: workspaceBookings.id }).from(workspaceBookings)
    .where(and(eq(workspaceBookings.spaceCode, room), eq(workspaceBookings.status, "booked"), ne(workspaceBookings.userId, userId), lte(workspaceBookings.startsAt, at), gt(workspaceBookings.endsAt, at)))
    .limit(1)
    .for("update"); // locking read: sees bookings committed before the room row lock was taken
  return rows.length > 0;
}

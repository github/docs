import { z } from "zod";

import { adminProcedure, protectedProcedure, publicProcedure, router, staffProcedure } from "../_core/trpc";
import { acknowledgeAlert, allMenuItems, closeDay, exportPayments, listUsers, ownerOverview, setCapacity, setMenuItem, setRole, setWalletReceiver } from "./admin";
import { cancelBooking, classroomDay, createBooking, myBookings } from "./bookings";
import { publicCatalog } from "./catalog";
import { cancelMyCheckout, createCheckout, rotateCashQr } from "./checkout";
import { fail, requireDb } from "./core";
import { customerByCode, customerDashboard, deleteCustomer, requestStudent, setStudentStatus, updateProfile, userIdForCheckin } from "./customers";
import { advanceOrder, createOrder, kitchenBoard } from "./orders";
import { closeSession, openSession } from "./sessions";
import { approveTransfer, inspectCashQr, receptionQueue, rejectTransfer, settleCashByQr, settleCashManual, submitTransfer } from "./settlement";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const checkoutId = z.string().uuid();
const checkinId = z.string().uuid();
const amount = z.number().nonnegative().max(1_000_000);
const spaceCode = z.string().min(1).max(64);
const reason = z.string().max(200);

const bookingsRouter = router({
  mine: protectedProcedure.query(async ({ ctx }) => myBookings(await requireDb(), ctx.user.id)),
  create: protectedProcedure.input(z.object({ startsAt: z.string().datetime({ offset: true }), minutes: z.number().int(), note: z.string().max(300).optional() })).mutation(({ ctx, input }) => createBooking(ctx.user.id, input)),
  cancel: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ ctx, input }) => cancelBooking({ id: ctx.user.id, staff: false }, input.id)),
  /** Busy ranges only — customers never see who booked. */
  day: protectedProcedure.input(z.object({ date })).query(async ({ input }) => {
    const day = await classroomDay(input.date);
    return { date: day.date, window: day.window, busy: day.rows.map((r) => ({ startsAt: r.startsAt, endsAt: r.endsAt })) };
  }),
});

const staffRouter = router({
  queue: staffProcedure.query(() => receptionQueue()),
  inspectQr: staffProcedure.input(z.object({ qrPayload: z.string().min(1).max(256) })).query(({ input }) => inspectCashQr(input.qrPayload)),
  settleCash: staffProcedure.input(z.object({ qrPayload: z.string().min(1).max(256), receivedAmount: amount })).mutation(({ ctx, input }) => settleCashByQr(ctx.user, input.qrPayload, input.receivedAmount)),
  settleCashManual: staffProcedure.input(z.object({ checkoutId, receivedAmount: amount })).mutation(({ ctx, input }) => settleCashManual(ctx.user, input.checkoutId, input.receivedAmount)),
  approveTransfer: staffProcedure.input(z.object({ checkoutId, receivedAmount: amount })).mutation(({ ctx, input }) => approveTransfer(ctx.user, input.checkoutId, input.receivedAmount)),
  rejectTransfer: staffProcedure.input(z.object({ checkoutId, reason })).mutation(({ ctx, input }) => rejectTransfer(ctx.user, input.checkoutId, input.reason)),
  kitchen: staffProcedure.query(() => kitchenBoard()),
  advanceOrder: staffProcedure.input(z.object({ orderId: z.number().int().positive(), to: z.enum(["preparing", "ready", "delivered", "cancelled"]) })).mutation(({ input }) => advanceOrder(input.orderId, input.to)),
  customer: staffProcedure.input(z.object({ code: z.string().min(1).max(120) })).query(({ input }) => customerByCode(input.code)),
  setStudent: staffProcedure.input(z.object({ checkinId, verified: z.boolean() })).mutation(({ ctx, input }) => setStudentStatus(ctx.user.id, input.checkinId, input.verified)),
  openSessionFor: staffProcedure.input(z.object({ checkinId, spaceCode, overrideHours: z.boolean().default(false) })).mutation(async ({ ctx, input }) => {
    // Only admin/owner may open outside business hours.
    if (input.overrideHours && !["admin", "owner"].includes(ctx.user.role)) fail("outside_hours", "FORBIDDEN");
    return openSession(await userIdForCheckin(input.checkinId), input.spaceCode, { openedById: ctx.user.id, overrideHours: input.overrideHours });
  }),
  closeSessionFor: staffProcedure.input(z.object({ checkinId })).mutation(async ({ input }) => closeSession(await userIdForCheckin(input.checkinId), "staff")),
  bookingsDay: staffProcedure.input(z.object({ date })).query(async ({ input }) => {
    const day = await classroomDay(input.date);
    return { date: day.date, window: day.window, bookings: day.rows.map((r) => ({ id: r.id, startsAt: r.startsAt, endsAt: r.endsAt, name: r.name ?? "—", note: r.note })) };
  }),
  cancelBooking: staffProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ ctx, input }) => cancelBooking({ id: ctx.user.id, staff: true }, input.id)),
});

const adminRouter = router({
  overview: adminProcedure.input(z.object({ date: date.optional() }).optional()).query(({ input }) => ownerOverview(input?.date)),
  closeDay: adminProcedure.input(z.object({ date })).query(({ input }) => closeDay(input.date)),
  ackAlert: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ ctx, input }) => acknowledgeAlert(ctx.user, input.id)),
  setCapacity: adminProcedure.input(z.object({ spaceCode, capacity: z.number().int().nullable() })).mutation(({ ctx, input }) => setCapacity(ctx.user, input.spaceCode, input.capacity)),
  menu: adminProcedure.query(() => allMenuItems()),
  setMenuItem: adminProcedure.input(z.object({ code: z.string().min(1).max(64), price: z.number().optional(), active: z.boolean().optional() })).mutation(({ ctx, input }) => setMenuItem(ctx.user, input.code, { price: input.price, active: input.active })),
  users: adminProcedure.input(z.object({ search: z.string().max(80).optional() }).optional()).query(({ input }) => listUsers(input?.search)),
  setRole: adminProcedure.input(z.object({ userId: z.number().int().positive(), role: z.enum(["user", "reception", "admin", "owner"]) })).mutation(({ ctx, input }) => setRole(ctx.user, input.userId, input.role)),
  setWalletReceiver: adminProcedure.input(z.object({ phone: z.string().max(20) })).mutation(({ ctx, input }) => setWalletReceiver(ctx.user, input.phone)),
  deleteCustomer: adminProcedure.input(z.object({ checkinId, reason })).mutation(({ ctx, input }) => deleteCustomer(ctx.user.id, input.checkinId, input.reason)),
  exportPayments: adminProcedure.input(z.object({ from: date, to: date })).query(({ input }) => exportPayments(input.from, input.to)),
});

export const workspaceRouter = router({
  catalog: publicProcedure.query(async () => publicCatalog(await requireDb())),
  me: protectedProcedure.query(({ ctx }) => customerDashboard(ctx.user)),
  updateProfile: protectedProcedure.input(z.object({ phone: z.string().max(20).nullable().optional(), whatsapp: z.string().max(20).nullable().optional() })).mutation(({ ctx, input }) => updateProfile(ctx.user.id, input)),
  requestStudent: protectedProcedure.mutation(({ ctx }) => requestStudent(ctx.user.id)),
  openSession: protectedProcedure.input(z.object({ spaceCode })).mutation(({ ctx, input }) => openSession(ctx.user.id, input.spaceCode)),
  closeSession: protectedProcedure.mutation(({ ctx }) => closeSession(ctx.user.id, "customer")),
  createOrder: protectedProcedure.input(z.object({ items: z.array(z.object({ code: z.string().min(1).max(64), quantity: z.number().int().min(1).max(50) })).min(1).max(30) })).mutation(({ ctx, input }) => createOrder(ctx.user.id, input.items)),
  createCheckout: protectedProcedure.input(z.object({ method: z.enum(["cash", "wallet"]), dayPass: z.enum(["floor1", "floor2"]).optional(), includeDues: z.boolean().default(true) }).strict()).mutation(({ ctx, input }) => createCheckout(ctx.user.id, input)),
  rotateCashQr: protectedProcedure.input(z.object({ checkoutId })).mutation(({ ctx, input }) => rotateCashQr(ctx.user.id, input.checkoutId)),
  cancelCheckout: protectedProcedure.input(z.object({ checkoutId })).mutation(({ ctx, input }) => cancelMyCheckout(ctx.user.id, input.checkoutId)),
  submitTransfer: protectedProcedure.input(z.object({ checkoutId, senderPhone: z.string().max(20), reference: z.string().max(64) })).mutation(({ ctx, input }) => submitTransfer(ctx.user.id, input)),
  bookings: bookingsRouter,
  staff: staffRouter,
  admin: adminRouter,
});

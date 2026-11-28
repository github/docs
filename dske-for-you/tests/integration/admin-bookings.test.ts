import { beforeEach, expect, it } from "vitest";

import { advance, callerFor, describeDb, makeUser, outcome, resetDb, setNow } from "../helpers/integration";

describeDb("roles, admin and bookings (real MariaDB)", () => {
  beforeEach(resetDb);

  it("only the owner grants admin/owner; nobody changes their own role", async () => {
    const owner = await makeUser("owner");
    const admin = await makeUser("admin");
    const target = await makeUser();
    expect(await outcome(callerFor(admin).workspace.admin.setRole({ userId: target.id, role: "reception" }))).toBe("ok");
    expect(await outcome(callerFor(admin).workspace.admin.setRole({ userId: target.id, role: "admin" }))).toBe("role_change_forbidden");
    expect(await outcome(callerFor(admin).workspace.admin.setRole({ userId: owner.id, role: "user" }))).toBe("role_change_forbidden");
    expect(await outcome(callerFor(owner).workspace.admin.setRole({ userId: owner.id, role: "user" }))).toBe("role_change_forbidden");
    expect(await outcome(callerFor(owner).workspace.admin.setRole({ userId: target.id, role: "admin" }))).toBe("ok");
    const overview = await callerFor(owner).workspace.admin.overview();
    expect(overview.alerts.filter((a) => a.kind === "role_changed").map((a) => a.severity)).toContain("critical");
  });

  it("validates the wallet receiver and menu prices", async () => {
    const owner = callerFor(await makeUser("owner"));
    expect(await outcome(owner.workspace.admin.setWalletReceiver({ phone: "0115" }))).toBe("invalid_phone");
    expect((await owner.workspace.admin.setWalletReceiver({ phone: "+20 115 839 5709" })).walletReceiver).toBe("01158395709");
    expect(await outcome(owner.workspace.admin.setMenuItem({ code: "hot-1", price: -3 }))).toBe("invalid_price");
    await owner.workspace.admin.setMenuItem({ code: "hot-1", active: false });
    expect((await callerFor(null).workspace.catalog()).menu.map((m) => m.code)).not.toContain("hot-1");
  });

  it("deletes a customer only without an active session or unpaid balance, and frees their bookings", async () => {
    const customer = await makeUser();
    const api = callerFor(customer);
    const owner = callerFor(await makeUser("owner"));
    const { checkinCode } = await api.workspace.me();
    const { checkinId } = await callerFor(await makeUser("reception")).workspace.staff.customer({ code: checkinCode });
    await api.workspace.bookings.create({ spaceCode: "room_small", startsAt: "2026-11-28T08:00:00.000Z", minutes: 60 }); // Sat 10:00 Cairo
    await api.workspace.openSession({ spaceCode: "floor1" });
    expect(await outcome(owner.workspace.admin.deleteCustomer({ checkinId, reason: "left" }))).toBe("customer_has_active_session");
    advance(30);
    await api.workspace.closeSession();
    expect(await outcome(owner.workspace.admin.deleteCustomer({ checkinId, reason: "left" }))).toBe("customer_has_unpaid_balance");
    const { qrPayload } = await api.workspace.createCheckout({ method: "cash", includeDues: true });
    await callerFor(await makeUser("reception")).workspace.staff.settleCash({ qrPayload: qrPayload!, receivedAmount: 10 });
    expect(await outcome(owner.workspace.admin.deleteCustomer({ checkinId, reason: "x" }))).toBe("reason_required");
    expect(await outcome(owner.workspace.admin.deleteCustomer({ checkinId, reason: "asked to leave" }))).toBe("ok");
    expect(await outcome(api.workspace.openSession({ spaceCode: "floor1" }))).toBe("customer_deleted");
    const day = await callerFor(await makeUser()).workspace.bookings.day({ date: "2026-11-28", spaceCode: "room_small" });
    expect(day.busy).toHaveLength(0);
  });

  it("enforces classroom slot rules and prevents double booking under concurrency", async () => {
    const a = callerFor(await makeUser());
    const b = callerFor(await makeUser());
    const slot = { spaceCode: "room_small" as const, startsAt: "2026-11-28T08:00:00.000Z", minutes: 90 }; // Sat 10:00–11:30 Cairo
    expect(await outcome(a.workspace.bookings.create({ ...slot, startsAt: "2026-11-28T08:05:00.000Z" }))).toBe("invalid_slot_alignment");
    expect(await outcome(a.workspace.bookings.create({ ...slot, minutes: 15 }))).toBe("invalid_duration");
    expect(await outcome(a.workspace.bookings.create({ ...slot, startsAt: "2026-11-26T06:00:00.000Z" }))).toBe("slot_in_past");
    expect(await outcome(a.workspace.bookings.create({ ...slot, startsAt: "2027-03-01T08:00:00.000Z" }))).toBe("slot_too_far");
    expect(await outcome(a.workspace.bookings.create({ spaceCode: "room_small", startsAt: "2026-11-27T12:00:00.000Z", minutes: 60 }))).toBe("slot_outside_hours"); // Fri 14:00
    const results = await Promise.all([a, b].map((api) => outcome(api.workspace.bookings.create(slot))));
    expect(results.sort()).toEqual(["ok", "slot_taken"]);
    const busy = await b.workspace.bookings.day({ date: "2026-11-28", spaceCode: "room_small" });
    expect(busy.busy).toHaveLength(1);
    expect(Object.keys(busy.busy[0]!)).toEqual(["startsAt", "endsAt"]); // no names for customers
  });

  it("books the three classrooms separately, estimates the price, and keeps a booked room for its booker", async () => {
    const a = callerFor(await makeUser());
    const b = callerFor(await makeUser());
    const slot = { startsAt: "2026-11-28T08:00:00.000Z", minutes: 90 }; // Sat 10:00–11:30 Cairo
    expect((await a.workspace.bookings.create({ ...slot, spaceCode: "room_small" })).estimate).toBe(150); // 1.5 h × 100
    expect((await b.workspace.bookings.create({ ...slot, spaceCode: "room_large" })).estimate).toBe(270); // 1.5 h × 180
    expect(await outcome(b.workspace.bookings.create({ ...slot, spaceCode: "room_small" }))).toBe("slot_taken");
    expect(await outcome(b.workspace.bookings.create({ ...slot, spaceCode: "classroom" as never }))).not.toBe("ok");
    expect((await a.workspace.bookings.mine())[0]).toMatchObject({ spaceCode: "room_small", estimate: 150 });
    const desk = await callerFor(await makeUser("reception")).workspace.staff.bookingsDay({ date: "2026-11-28" });
    expect(desk.bookings.map((x) => x.spaceCode).sort()).toEqual(["room_large", "room_small"]);

    setNow("2026-11-28T08:15:00Z"); // inside both bookings
    const walkIn = callerFor(await makeUser());
    expect(await outcome(walkIn.workspace.openSession({ spaceCode: "room_small" }))).toBe("room_booked");
    expect(await outcome(walkIn.workspace.openSession({ spaceCode: "room_medium" }))).toBe("ok");
    expect(await outcome(a.workspace.openSession({ spaceCode: "room_small" }))).toBe("ok"); // the booker
    // The old generic classroom is retired: not listed, not openable.
    expect((await a.workspace.catalog()).spaces.map((s) => s.code)).not.toContain("classroom");
    expect(await outcome(b.workspace.openSession({ spaceCode: "classroom" }))).toBe("space_not_found");
  });

  it("a customer can cancel only their own future booking", async () => {
    const a = callerFor(await makeUser());
    const b = callerFor(await makeUser());
    const booking = await a.workspace.bookings.create({ spaceCode: "room_small", startsAt: "2026-11-28T08:00:00.000Z", minutes: 60 });
    expect(await outcome(b.workspace.bookings.cancel({ id: booking.id }))).toBe("booking_not_found");
    setNow("2026-11-28T09:00:00Z");
    expect(await outcome(a.workspace.bookings.cancel({ id: booking.id }))).toBe("invalid_transition");
    expect(await outcome(callerFor(await makeUser("reception")).workspace.staff.cancelBooking({ id: booking.id }))).toBe("ok");
  });
});

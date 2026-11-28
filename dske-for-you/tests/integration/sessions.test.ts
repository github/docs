import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";

import { workspaceAlerts, workspacePayments, workspaceSessions } from "../../drizzle/schema";
import { requireDb } from "../../server/workspace/core";
import { sweepSessions } from "../../server/workspace/sessions";
import { advance, callerFor, describeDb, makeUser, outcome, resetDb, setNow } from "../helpers/integration";

describeDb("session engine (real MariaDB)", () => {
  beforeEach(resetDb);

  it("opens one session per customer, even under concurrent requests", async () => {
    const api = callerFor(await makeUser());
    const results = await Promise.all([1, 2, 3].map(() => outcome(api.workspace.openSession({ spaceCode: "floor1" }))));
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect(results.filter((r) => r === "already_active")).toHaveLength(2);
  });

  it("refuses outside business hours; only admin/owner may override", async () => {
    setNow("2026-11-27T10:00:00Z"); // Friday 12:00 Cairo — opens 16:00
    const customer = await makeUser();
    expect(await outcome(callerFor(customer).workspace.openSession({ spaceCode: "floor1" }))).toBe("outside_hours");
    const { checkinCode } = await callerFor(customer).workspace.me();
    const reception = callerFor(await makeUser("reception"));
    const profile = await reception.workspace.staff.customer({ code: checkinCode });
    expect(await outcome(reception.workspace.staff.openSessionFor({ checkinId: profile.checkinId, spaceCode: "floor1", overrideHours: true }))).toBe("outside_hours");
    const admin = callerFor(await makeUser("admin"));
    expect(await outcome(admin.workspace.staff.openSessionFor({ checkinId: profile.checkinId, spaceCode: "floor1", overrideHours: true }))).toBe("ok");
  });

  it("opens exactly at 08:30 and at Friday 16:00, closed at 23:00", async () => {
    const api = callerFor(await makeUser());
    setNow("2026-11-26T06:29:00Z"); // 08:29 Cairo
    expect(await outcome(api.workspace.openSession({ spaceCode: "floor1" }))).toBe("outside_hours");
    setNow("2026-11-26T06:30:00Z"); // 08:30
    expect(await outcome(api.workspace.openSession({ spaceCode: "floor1" }))).toBe("ok");
    const other = callerFor(await makeUser());
    setNow("2026-11-26T21:00:00Z"); // 23:00
    expect(await outcome(other.workspace.openSession({ spaceCode: "floor1" }))).toBe("outside_hours");
    setNow("2026-11-27T14:00:00Z"); // Friday 16:00
    expect(await outcome(other.workspace.openSession({ spaceCode: "floor2" }))).toBe("ok");
  });

  it("enforces capacity race-safely: two customers, one last seat", async () => {
    const admin = callerFor(await makeUser("owner"));
    await admin.workspace.admin.setCapacity({ spaceCode: "floor2", capacity: 1 });
    const [a, b] = [callerFor(await makeUser()), callerFor(await makeUser())];
    const results = await Promise.all([outcome(a.workspace.openSession({ spaceCode: "floor2" })), outcome(b.workspace.openSession({ spaceCode: "floor2" }))]);
    expect(results.sort()).toEqual(["ok", "space_full"]);
    const catalog = await callerFor(null).workspace.catalog();
    expect(catalog.spaces.find((s) => s.code === "floor2")).toMatchObject({ capacity: 1, occupied: 1 });
  });

  it("prices on close with 15-minute rounding and records an unassigned pending payment", async () => {
    const user = await makeUser();
    const api = callerFor(user);
    await api.workspace.openSession({ spaceCode: "floor2" });
    advance(61);
    const closed = await api.workspace.closeSession();
    expect(closed).toMatchObject({ billedMinutes: 75, amount: 31.25 }); // non-student 25/h
    const db = await requireDb();
    const [payment] = await db.select().from(workspacePayments).where(eq(workspacePayments.userId, user.id));
    expect(payment).toMatchObject({ kind: "session", method: "unassigned", status: "pending", amount: "31.25" });
  });

  it("bills an exact hour as one hour even when the clock has milliseconds", async () => {
    setNow("2026-11-26T10:00:00.640Z");
    const api = callerFor(await makeUser());
    await api.workspace.openSession({ spaceCode: "floor1" });
    setNow("2026-11-26T11:00:00.420Z"); // 60 min later; the DB keeps whole seconds
    expect(await api.workspace.closeSession()).toMatchObject({ billedMinutes: 60, amount: 20 });
  });

  it("applies the day cap across sessions of the same space and Cairo date", async () => {
    const api = callerFor(await makeUser());
    await api.workspace.openSession({ spaceCode: "floor1" });
    advance(180);
    expect((await api.workspace.closeSession()).amount).toBe(60); // 3 h × 20
    await api.workspace.openSession({ spaceCode: "floor1" });
    advance(180);
    expect((await api.workspace.closeSession()).amount).toBe(20); // capped at 80 − 60
  });

  it("charges student prices only after staff verification", async () => {
    const customer = await makeUser();
    const api = callerFor(customer);
    await api.workspace.requestStudent();
    await api.workspace.openSession({ spaceCode: "floor1" });
    advance(60);
    expect((await api.workspace.closeSession()).amount).toBe(20); // pending → still non-student
    const { checkinCode } = await api.workspace.me();
    const reception = callerFor(await makeUser("reception"));
    const profile = await reception.workspace.staff.customer({ code: checkinCode });
    await reception.workspace.staff.setStudent({ checkinId: profile.checkinId, verified: true });
    await api.workspace.openSession({ spaceCode: "floor2" });
    advance(60);
    expect((await api.workspace.closeSession()).amount).toBe(20); // floor2 student 20/h
  });

  it("auto-closes at closing time and prices up to 23:00, not beyond", async () => {
    setNow("2026-11-26T20:00:00Z"); // 22:00 Cairo
    const user = await makeUser();
    await callerFor(user).workspace.openSession({ spaceCode: "floor1" });
    setNow("2026-11-26T22:30:00Z"); // 00:30 next day
    expect(await sweepSessions(await requireDb())).toBe(1);
    const db = await requireDb();
    const [session] = await db.select().from(workspaceSessions).where(eq(workspaceSessions.userId, user.id));
    expect(session).toMatchObject({ status: "closed", closeReason: "closing_time", billedMinutes: 60, amount: "20.00" });
  });

  it("closes stale sessions at 12 h and alerts staff", async () => {
    setNow("2026-11-26T06:30:00Z"); // 08:30 Cairo → stale at 20:30, before 23:00
    const user = await makeUser();
    await callerFor(user).workspace.openSession({ spaceCode: "room_small" });
    setNow("2026-11-26T19:00:00Z");
    await sweepSessions(await requireDb());
    const db = await requireDb();
    const [session] = await db.select().from(workspaceSessions).where(eq(workspaceSessions.userId, user.id));
    expect(session).toMatchObject({ closeReason: "stale", billedMinutes: 720, amount: "1200.00" }); // 12 h × 100
    expect((await db.select().from(workspaceAlerts)).map((a) => a.kind)).toContain("stale_session_closed");
  });

  it("refuses the retired generic classroom and unknown spaces", async () => {
    const api = callerFor(await makeUser());
    // Owner decision 2026-11-28: the classrooms are the three bookable rooms; the generic "classroom" space is retired.
    expect(await outcome(api.workspace.openSession({ spaceCode: "classroom" }))).toBe("space_not_found");
    expect(await outcome(api.workspace.openSession({ spaceCode: "rooftop" }))).toBe("space_not_found");
  });
});

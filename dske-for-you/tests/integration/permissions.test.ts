import { beforeAll, expect, it } from "vitest";

import { appRouter } from "../../server/routers";
import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "../../shared/const";
import type { User } from "../../drizzle/schema";
import { callerFor, describeDb, makeUser, outcome, resetDb } from "../helpers/integration";

type Level = "public" | "customer" | "staff" | "admin";
const MATRIX: Record<string, Level> = {
  "system.health": "public", "system.notifyOwner": "admin",
  "auth.me": "public", "auth.logout": "public",
  "workspace.catalog": "public",
  "workspace.me": "customer", "workspace.updateProfile": "customer", "workspace.requestStudent": "customer",
  "workspace.openSession": "customer", "workspace.closeSession": "customer", "workspace.createOrder": "customer",
  "workspace.createCheckout": "customer", "workspace.rotateCashQr": "customer", "workspace.cancelCheckout": "customer",
  "workspace.submitTransfer": "customer",
  "workspace.bookings.mine": "customer", "workspace.bookings.create": "customer", "workspace.bookings.cancel": "customer", "workspace.bookings.day": "customer",
  "workspace.staff.queue": "staff", "workspace.staff.inspectQr": "staff", "workspace.staff.settleCash": "staff",
  "workspace.staff.settleCashManual": "staff", "workspace.staff.approveTransfer": "staff", "workspace.staff.rejectTransfer": "staff",
  "workspace.staff.kitchen": "staff", "workspace.staff.advanceOrder": "staff", "workspace.staff.customer": "staff", "workspace.staff.floor": "staff", "workspace.staff.search": "staff",
  "workspace.staff.setStudent": "staff", "workspace.staff.openSessionFor": "staff", "workspace.staff.closeSessionFor": "staff",
  "workspace.staff.bookingsDay": "staff", "workspace.staff.cancelBooking": "staff",
  "workspace.admin.overview": "admin", "workspace.admin.closeDay": "admin", "workspace.admin.ackAlert": "admin",
  "workspace.admin.setCapacity": "admin", "workspace.admin.menu": "admin", "workspace.admin.setMenuItem": "admin",
  "workspace.admin.users": "admin", "workspace.admin.setRole": "admin", "workspace.admin.setWalletReceiver": "admin",
  "workspace.admin.deleteCustomer": "admin", "workspace.admin.exportPayments": "admin",
  "workspace.admin.reports": "admin", "workspace.admin.automation": "admin", "workspace.admin.setOwnerPush": "admin",
};
const LEVEL_RANK: Record<Level, number> = { public: 0, customer: 1, staff: 2, admin: 3 };
const ROLE_RANK = { anonymous: 0, user: 1, reception: 2, admin: 3, owner: 3 } as const;

it("every procedure is classified in the permission matrix", () => {
  const procedures = Object.keys((appRouter as unknown as { _def: { procedures: Record<string, unknown> } })._def.procedures).sort();
  expect(procedures).toEqual(Object.keys(MATRIX).sort());
});

describeDb("permission matrix (procedure × role)", () => {
  const actors: Record<keyof typeof ROLE_RANK, User | null> = { anonymous: null, user: null, reception: null, admin: null, owner: null };
  beforeAll(async () => {
    await resetDb();
    for (const role of ["user", "reception", "admin", "owner"] as const) actors[role] = await makeUser(role);
  });

  it("allows exactly the roles at or above each procedure's level", async () => {
    const wrong: string[] = [];
    for (const [path, level] of Object.entries(MATRIX)) {
      for (const [role, user] of Object.entries(actors) as [keyof typeof ROLE_RANK, User | null][]) {
        const fn = path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], callerFor(user)) as (input?: unknown) => Promise<unknown>;
        const result = await outcome(fn(undefined));
        const denied = result === UNAUTHED_ERR_MSG || result === NOT_ADMIN_ERR_MSG;
        const shouldDeny = ROLE_RANK[role] < LEVEL_RANK[level];
        if (denied !== shouldDeny) wrong.push(`${path} as ${role}: ${denied ? "denied" : "allowed"} (${result.slice(0, 60)})`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

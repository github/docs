import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { describe } from "vitest";

import type { TrpcContext } from "../../server/_core/context";
import { appRouter } from "../../server/routers";
import { users, type User } from "../../drizzle/schema";
import { seedWorkspace } from "../../server/workspace/catalog";
import { clock, requireDb } from "../../server/workspace/core";
import { customerLimiter, staffLimiter } from "../../server/workspace/rate-limit";

export const hasDb = Boolean(process.env.TEST_DATABASE_URL);
export const describeDb = hasDb ? describe : describe.skip;

const TABLES = ["workspace_alerts", "workspace_payments", "workspace_day_passes", "workspace_orders", "workspace_checkouts", "workspace_bookings", "workspace_sessions", "workspace_customers", "workspace_settings", "workspace_menu_items", "workspace_spaces", "users"];
let migrated = false;

export async function resetDb() {
  const db = await requireDb();
  if (!migrated) {
    await migrate(db, { migrationsFolder: "./drizzle" });
    migrated = true;
  }
  for (const table of TABLES) await db.execute(sql.raw(`DELETE FROM \`${table}\``));
  await seedWorkspace(db);
  customerLimiter.reset();
  staffLimiter.reset();
  setNow("2026-11-26T10:00:00Z"); // Thursday 12:00 Cairo — open
}

/** Pins the server clock (UTC ISO). */
export function setNow(iso: string) {
  const fixed = new Date(iso);
  clock.now = () => new Date(fixed);
}
export const advance = (minutes: number) => {
  const next = new Date(clock.now().getTime() + minutes * 60_000);
  clock.now = () => new Date(next);
};

let seq = 0;
export async function makeUser(role: User["role"] = "user", name = `User ${++seq}`): Promise<User> {
  const db = await requireDb();
  const openId = `test-${Date.now()}-${++seq}`;
  await db.insert(users).values({ openId, name, email: `${openId}@example.invalid`, role });
  const [row] = await db.select().from(users).where(sql`${users.openId} = ${openId}`);
  return row!;
}

export function callerFor(user: User | null) {
  const ctx: TrpcContext = {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as unknown as TrpcContext["res"],
  };
  return appRouter.createCaller(ctx);
}

/** Resolves to the tRPC error message (our stable error code) or "ok". */
export async function outcome(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "ok";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

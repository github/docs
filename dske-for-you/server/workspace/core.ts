import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";

import { getDb } from "../db";
import { users, workspaceAlerts, workspaceCustomers, workspaceSettings } from "../../drizzle/schema";
import type { WorkspaceErrorCode } from "../../shared/workspace/errors";
import type { CustomerType } from "../../lib/workspace/data";

export type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Exec = Db | Tx;

/** Injectable clock so tests can pin Cairo business hours. */
export const clock = { now: () => new Date() };

/** DB timestamps keep whole seconds; billing must use the same precision on both ends of a session. */
export const toSecond = (date: Date) => new Date(Math.floor(date.getTime() / 1000) * 1000);

type TrpcCode = ConstructorParameters<typeof TRPCError>[0]["code"];

export function fail(code: WorkspaceErrorCode, trpcCode: TrpcCode = "BAD_REQUEST"): never {
  throw new TRPCError({ code: trpcCode, message: code });
}

export async function requireDb(): Promise<Db> {
  const db = await getDb();
  if (!db) fail("database_unavailable", "INTERNAL_SERVER_ERROR");
  return db;
}

export const num = (value: unknown) => Number(value ?? 0);
export const money = (value: number) => value.toFixed(2);

/** mysql2 duplicate-key error (ER_DUP_ENTRY = 1062), including when wrapped by drizzle. */
export function isDuplicateKey(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 4; depth++) {
    const e = current as { code?: string; errno?: number; cause?: unknown };
    if (e.code === "ER_DUP_ENTRY" || e.errno === 1062) return true;
    current = e.cause;
  }
  return false;
}

export function affected(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  return Number((header as { affectedRows?: number } | undefined)?.affectedRows ?? 0);
}

export async function raiseAlert(exec: Exec, kind: string, severity: "info" | "warn" | "critical", payload: Record<string, unknown>) {
  await exec.insert(workspaceAlerts).values({ kind, severity, payloadJson: JSON.stringify(payload) });
}

// ---------- WS1 check-in codes (same algorithm as legacy SQL app.checkin_checksum) ----------
export const checkinChecksum = (id: string) => createHash("sha256").update(`ws1:${id}`, "utf8").digest("hex").slice(0, 6);
export const makeCheckinCode = (id: string) => `WS1.${id}.${checkinChecksum(id)}`;
export function parseCheckinCode(code: string): string | null {
  const m = /^WS1\.([0-9a-zA-Z-]{1,64})\.([0-9a-f]{6})$/.exec(code.trim());
  return m && checkinChecksum(m[1]) === m[2] ? m[1] : null;
}

// ---------- customers ----------
export async function ensureCustomer(exec: Exec, userId: number) {
  const existing = await exec.select().from(workspaceCustomers).where(eq(workspaceCustomers.userId, userId)).limit(1);
  if (existing[0]) return existing[0];
  try {
    await exec.insert(workspaceCustomers).values({ userId, checkinId: randomUUID() });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error; // a parallel request created it first
  }
  const created = await exec.select().from(workspaceCustomers).where(eq(workspaceCustomers.userId, userId)).limit(1);
  return created[0]!;
}

/** Customer profile that is allowed to transact (not soft-deleted). Use outside transactions only. */
export async function activeCustomer(exec: Exec, userId: number) {
  const customer = await ensureCustomer(exec, userId);
  if (customer.deletedAt) fail("customer_deleted", "FORBIDDEN");
  return customer;
}

/**
 * First statement of every customer transaction. InnoDB (REPEATABLE READ) pins a snapshot at the first plain
 * read, so the profile must already exist (call ensureCustomer on the root db first) and this read must lock:
 * it serialises one customer's concurrent operations and always sees the latest committed rows.
 */
export async function lockActiveCustomer(tx: Tx, userId: number) {
  const [customer] = await tx.select().from(workspaceCustomers).where(eq(workspaceCustomers.userId, userId)).for("update");
  if (!customer) fail("customer_not_found", "NOT_FOUND");
  if (customer.deletedAt) fail("customer_deleted", "FORBIDDEN");
  return customer;
}

/** Students pay student prices only after staff verification. */
export const priceType = (customer: { studentStatus: string }): CustomerType =>
  customer.studentStatus === "verified" ? "student" : "non_student";

export async function customerByCheckinId(exec: Exec, checkinId: string) {
  const rows = await exec
    .select({ customer: workspaceCustomers, user: { id: users.id, name: users.name, email: users.email } })
    .from(workspaceCustomers)
    .innerJoin(users, eq(users.id, workspaceCustomers.userId))
    .where(eq(workspaceCustomers.checkinId, checkinId))
    .limit(1);
  if (!rows[0]) fail("customer_not_found", "NOT_FOUND");
  return rows[0];
}

// ---------- settings ----------
export async function getSetting(exec: Exec, key: string): Promise<string | null> {
  const rows = await exec.select().from(workspaceSettings).where(eq(workspaceSettings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

export async function walletReceiver(exec: Exec): Promise<string> {
  const value = await getSetting(exec, "wallet.receiver");
  if (!value) fail("wallet_not_configured", "PRECONDITION_FAILED");
  return value;
}

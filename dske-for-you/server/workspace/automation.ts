import { and, asc, eq, gt, inArray, max, or } from "drizzle-orm";

import { workspaceAlerts, workspaceSettings } from "../../drizzle/schema";
import { copy, type CopyKey } from "../../lib/workspace/i18n";
import { cairoDate, cairoParts, closingInstant } from "../../lib/workspace/time";
import { ENV } from "../_core/env";
import { notifyOwner } from "../_core/notification";
import { closeDay } from "./admin";
import { affected, clock, fail, getSetting, raiseAlert, requireDb, type Exec } from "./core";
import { cairoDates } from "./reports";

const SUMMARY_PREFIX = "auto.summary.";
const PUSH_KEY = "notify.owner_push";
const CURSOR_KEY = "notify.last_alert_id";

const putSetting = (exec: Exec, key: string, value: string, by?: number) =>
  exec.insert(workspaceSettings).values({ key, value, updatedById: by ?? null }).onDuplicateKeyUpdate({ set: { value, updatedById: by ?? null } });

/**
 * After closing time, raises exactly one `day_summary` alert per Cairo date (yesterday is caught up after downtime).
 * The settings row is the idempotency key: two API instances racing still produce one alert.
 */
export async function summarizeClosedDays(now = clock.now()) {
  const db = await requireDb();
  const today = cairoDate(now);
  let raised = 0;
  for (const date of cairoDates(today, 2)) {
    const closes = closingInstant(date);
    if (!closes || now < closes || (await getSetting(db, `${SUMMARY_PREFIX}${date}`))) continue;
    const day = await closeDay(date);
    const total = (method: string) => day.byMethod.find((m) => m.method === method)?.total ?? 0;
    const sessions = day.bySpace.reduce((s, r) => s + r.sessions, 0);
    await db.transaction(async (tx) => {
      const marker = await tx.insert(workspaceSettings).ignore().values({ key: `${SUMMARY_PREFIX}${date}`, value: "done" });
      if (affected(marker) !== 1) return;
      await raiseAlert(tx, "day_summary", "info", { date, total: day.revenue, cash: total("cash"), wallet: total("wallet"), sessions, orders: day.orders });
      raised++;
    });
  }
  return raised;
}

// ---------- Owner push: the template's built-in owner notification, opt-in from Admin ----------
export const ownerPushConfigured = () => Boolean(ENV.forgeApiUrl && ENV.forgeApiKey);
export type OwnerSender = (payload: { title: string; content: string }) => Promise<boolean>;
const templateSender: OwnerSender = async (payload) => {
  try { return await notifyOwner(payload); } catch { return false; }
};

/** Only these payload fields leave the app: aggregates, codes and staff ids — never names, phones or free text. */
const SAFE_KEYS = ["date", "total", "amount", "cash", "wallet", "sessions", "orders", "hours", "spaceCode", "capacity", "code", "price", "active", "from", "to", "on", "receiver", "via", "by"];

export function formatAlert(alert: { kind: string; severity: string; payloadJson: string; createdAt: Date }) {
  const key = `alert_${alert.kind}` as CopyKey;
  const label = key in copy ? copy[key] : { ar: alert.kind, en: alert.kind };
  let payload: Record<string, unknown> = {};
  try { payload = JSON.parse(alert.payloadJson) as Record<string, unknown>; } catch { /* keep empty */ }
  const at = cairoParts(new Date(alert.createdAt));
  const lines = [`${cairoDate(new Date(alert.createdAt))} ${String(at.hour).padStart(2, "0")}:${String(at.minute).padStart(2, "0")} (Cairo) · ${alert.severity}`];
  for (const k of SAFE_KEYS) if (payload[k] !== undefined && payload[k] !== null && typeof payload[k] !== "object") lines.push(`${k}: ${String(payload[k])}`);
  return { title: `Dske for you — ${label.ar} / ${label.en}`, content: lines.join("\n") };
}

export async function automationStatus() {
  const db = await requireDb();
  const enabled = (await getSetting(db, PUSH_KEY)) === "on";
  return { ownerPush: { enabled, configured: ownerPushConfigured() }, summaryAfterClosing: true };
}

/** Turning it on starts after the newest existing alert, so history is never replayed. */
export async function setOwnerPush(actor: { id: number }, on: boolean, configured = ownerPushConfigured()) {
  if (on && !configured) fail("owner_push_unavailable", "PRECONDITION_FAILED");
  const db = await requireDb();
  await db.transaction(async (tx) => {
    if (on) {
      const [top] = await tx.select({ id: max(workspaceAlerts.id) }).from(workspaceAlerts);
      await putSetting(tx, CURSOR_KEY, String(top?.id ?? 0), actor.id);
    }
    await putSetting(tx, PUSH_KEY, on ? "on" : "off", actor.id);
    await raiseAlert(tx, "owner_push_changed", "warn", { on, by: actor.id });
  });
  return { enabled: on };
}

/** Forwards new warn/critical alerts and day summaries in id order. Stops at the first failure and retries next tick. */
export async function forwardAlerts(send: OwnerSender = templateSender, configured = ownerPushConfigured()) {
  if (!configured) return 0;
  const db = await requireDb();
  if ((await getSetting(db, PUSH_KEY)) !== "on") return 0;
  const cursor = Number((await getSetting(db, CURSOR_KEY)) ?? 0);
  const rows = await db.select().from(workspaceAlerts)
    .where(and(gt(workspaceAlerts.id, cursor), or(inArray(workspaceAlerts.severity, ["warn", "critical"]), eq(workspaceAlerts.kind, "day_summary"))))
    .orderBy(asc(workspaceAlerts.id)).limit(20);
  let sent = 0;
  for (const alert of rows) {
    if (!(await send(formatAlert(alert)))) break;
    await putSetting(db, CURSOR_KEY, String(alert.id));
    sent++;
  }
  return sent;
}

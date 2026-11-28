import { and, count, eq } from "drizzle-orm";

import { workspaceMenuItems, workspaceSessions, workspaceSettings, workspaceSpaces } from "../../drizzle/schema";
import { MENU_CATEGORIES, MENU_ITEMS, PRICING_RULES, WALLET_RECEIVER_PHONE, WORKSPACE_SPACES } from "../../lib/workspace/data";
import { DEFAULT_HOURS, isOpen } from "../../lib/workspace/utils";
import { clock, num, type Exec } from "./core";

/** Idempotent seed: inserts missing spaces, menu items and settings; never overwrites a price or setting. */
export async function seedWorkspace(exec: Exec) {
  await exec.insert(workspaceSpaces).ignore().values(WORKSPACE_SPACES.map((s) => ({ code: s.code, nameAr: s.nameAr, nameEn: s.nameEn, kind: s.kind })));
  await exec.insert(workspaceMenuItems).ignore().values(MENU_ITEMS.map((m) => ({ code: m.id, categoryCode: m.categoryId, nameAr: m.nameAr, nameEn: m.nameEn, price: m.price.toFixed(2) })));
  await exec.insert(workspaceSettings).ignore().values({ key: "wallet.receiver", value: WALLET_RECEIVER_PHONE });
}

const categoryRank = (code: string) => { const i = MENU_CATEGORIES.findIndex((cat) => cat.id === code); return i < 0 ? 99 : i; };

export async function activeMenu(exec: Exec) {
  const rows = await exec.select().from(workspaceMenuItems).where(eq(workspaceMenuItems.active, 1));
  return rows
    .map((r) => ({ code: r.code, categoryCode: r.categoryCode, nameAr: r.nameAr, nameEn: r.nameEn, price: num(r.price) }))
    .filter((r) => r.price > 0)
    .sort((a, b) => categoryRank(a.categoryCode) - categoryRank(b.categoryCode) || a.code.localeCompare(b.code, undefined, { numeric: true }));
}

export async function spacesWithOccupancy(exec: Exec) {
  const spaces = await exec.select().from(workspaceSpaces).where(eq(workspaceSpaces.active, 1));
  const active = await exec
    .select({ spaceCode: workspaceSessions.spaceCode, n: count() })
    .from(workspaceSessions)
    .where(eq(workspaceSessions.status, "active"))
    .groupBy(workspaceSessions.spaceCode);
  const order = WORKSPACE_SPACES.map((s) => s.code);
  return spaces
    .map((s) => ({ code: s.code, nameAr: s.nameAr, nameEn: s.nameEn, kind: s.kind, capacity: s.capacity, occupied: Number(active.find((a) => a.spaceCode === s.code)?.n ?? 0) }))
    .sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
}

export async function publicCatalog(exec: Exec) {
  const [spaces, menu] = await Promise.all([spacesWithOccupancy(exec), activeMenu(exec)]);
  return {
    spaces,
    menu,
    categories: MENU_CATEGORIES,
    pricingRules: PRICING_RULES,
    hours: DEFAULT_HOURS,
    openNow: isOpen(DEFAULT_HOURS, clock.now()),
    menuReady: menu.length > 0,
  };
}

export async function spaceForUpdate(exec: Exec, code: string) {
  const rows = await exec.select().from(workspaceSpaces).where(and(eq(workspaceSpaces.code, code), eq(workspaceSpaces.active, 1))).for("update");
  return rows[0] ?? null;
}

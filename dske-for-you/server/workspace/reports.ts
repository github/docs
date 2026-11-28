import { and, count, eq, gte, inArray, lt, min, ne, sum } from "drizzle-orm";

import { workspaceCheckouts, workspaceOrders, workspacePayments, workspaceSessions } from "../../drizzle/schema";
import { cairoDate, cairoInstant, cairoParts } from "../../lib/workspace/time";
import { round2 } from "../../shared/workspace/checkout";
import { clock, num, requireDb } from "./core";
import { parseOrderLines } from "./orders";

export const REPORT_PERIODS = [7, 30] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];
type Span = { openedAt: Date; closedAt: Date | null };

/** The `days` Cairo dates ending at `today`, oldest first. Noon anchors keep DST changes from skipping a date. */
export function cairoDates(today: string, days: number): string[] {
  const noon = cairoInstant(today, "12:00").getTime();
  return Array.from({ length: days }, (_, i) => cairoDate(new Date(noon - (days - 1 - i) * 86400_000)));
}

/** Percentage change, or null when there is no previous value to compare with. */
export const growth = (current: number, previous: number) => (previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null);

/**
 * Average number of people in the space for each Cairo hour (0-23) over `days` days.
 * Cairo offsets are whole hours, so UTC hour boundaries are Cairo hour boundaries too.
 */
export function peakHours(sessions: Span[], days: number, now: Date): number[] {
  const minutes = Array.from({ length: 24 }, () => 0);
  for (const s of sessions) {
    let at = new Date(s.openedAt).getTime();
    const end = Math.min((s.closedAt ? new Date(s.closedAt) : now).getTime(), now.getTime());
    while (at < end) {
      const nextHour = (Math.floor(at / 3600_000) + 1) * 3600_000;
      const pieceEnd = Math.min(nextHour, end);
      minutes[cairoParts(new Date(at)).hour] += (pieceEnd - at) / 60_000;
      at = pieceEnd;
    }
  }
  return minutes.map((m) => Math.round((m / (60 * days)) * 100) / 100);
}

/** Owner report for the last 7 or 30 Cairo days. Revenue = paid payment rows by paid date (same rule as close-day). */
export async function ownerReport(days: ReportPeriod, today = cairoDate(clock.now())) {
  const db = await requireDb();
  const now = clock.now();
  const dates = cairoDates(today, days);
  const start = cairoInstant(dates[0], "00:00");
  const end = new Date(cairoInstant(today, "00:00").getTime() + 86400_000);
  const prevStart = cairoInstant(cairoDates(dates[0], days + 1)[0], "00:00");
  const paidBetween = (from: Date, to: Date) => and(eq(workspacePayments.status, "paid"), gte(workspacePayments.paidAt, from), lt(workspacePayments.paidAt, to));

  const [payments, previous, sessions, orders, tickets] = await Promise.all([
    db.select({ paidAt: workspacePayments.paidAt, method: workspacePayments.method, amount: workspacePayments.amount }).from(workspacePayments).where(paidBetween(start, end)),
    db.select({ total: sum(workspacePayments.amount) }).from(workspacePayments).where(paidBetween(prevStart, start)),
    db.select({ userId: workspaceSessions.userId, spaceCode: workspaceSessions.spaceCode, serviceDate: workspaceSessions.serviceDate, openedAt: workspaceSessions.openedAt, closedAt: workspaceSessions.closedAt, minutes: workspaceSessions.billedMinutes, status: workspaceSessions.status, amount: workspaceSessions.amount })
      .from(workspaceSessions).where(and(inArray(workspaceSessions.serviceDate, dates), ne(workspaceSessions.status, "cancelled"))),
    db.select({ createdAt: workspaceOrders.createdAt, itemsJson: workspaceOrders.itemsJson }).from(workspaceOrders).where(and(gte(workspaceOrders.createdAt, start), lt(workspaceOrders.createdAt, end), ne(workspaceOrders.status, "cancelled"))),
    db.select({ n: count() }).from(workspaceCheckouts).where(and(eq(workspaceCheckouts.status, "paid"), gte(workspaceCheckouts.paidAt, start), lt(workspaceCheckouts.paidAt, end))),
  ]);

  const series = new Map(dates.map((d) => [d, { date: d, revenue: 0, cash: 0, wallet: 0, sessions: 0, orders: 0 }]));
  for (const p of payments) {
    const row = p.paidAt ? series.get(cairoDate(p.paidAt)) : undefined;
    if (!row) continue;
    const value = num(p.amount);
    row.revenue += value;
    if (p.method === "cash") row.cash += value;
    if (p.method === "wallet") row.wallet += value;
  }
  const closed = sessions.filter((s) => s.status === "closed");
  for (const s of closed) { const row = s.serviceDate ? series.get(s.serviceDate) : undefined; if (row) row.sessions += 1; }

  const items = new Map<string, { code: string; nameAr: string; nameEn: string; quantity: number; revenue: number }>();
  for (const o of orders) {
    const row = series.get(cairoDate(o.createdAt));
    if (row) row.orders += 1;
    for (const line of parseOrderLines(o.itemsJson)) {
      const item = items.get(line.code) ?? { code: line.code, nameAr: line.nameAr, nameEn: line.nameEn, quantity: 0, revenue: 0 };
      item.quantity += line.quantity;
      item.revenue += line.quantity * line.unitPrice;
      items.set(line.code, item);
    }
  }

  const spaces = new Map<string, { spaceCode: string; sessions: number; minutes: number; billed: number }>();
  for (const s of closed) {
    const row = spaces.get(s.spaceCode) ?? { spaceCode: s.spaceCode, sessions: 0, minutes: 0, billed: 0 };
    row.sessions += 1; row.minutes += num(s.minutes); row.billed = round2(row.billed + num(s.amount));
    spaces.set(s.spaceCode, row);
  }

  const visitorIds = [...new Set(sessions.map((s) => s.userId))];
  const firstVisits = visitorIds.length
    ? await db.select({ userId: workspaceSessions.userId, first: min(workspaceSessions.openedAt) }).from(workspaceSessions).where(and(inArray(workspaceSessions.userId, visitorIds), ne(workspaceSessions.status, "cancelled"))).groupBy(workspaceSessions.userId)
    : [];
  const newCustomers = firstVisits.filter((f) => f.first && new Date(f.first) >= start).length;

  const rows = [...series.values()].map((r) => ({ ...r, revenue: round2(r.revenue), cash: round2(r.cash), wallet: round2(r.wallet) }));
  const revenue = round2(rows.reduce((s, r) => s + r.revenue, 0));
  const previousRevenue = num(previous[0]?.total);
  const totalMinutes = closed.reduce((s, r) => s + num(r.minutes), 0);
  const paidTickets = Number(tickets[0]?.n ?? 0);
  return {
    days, from: dates[0], to: today,
    series: rows,
    totals: {
      revenue, previousRevenue: round2(previousRevenue), growth: growth(revenue, previousRevenue),
      cash: round2(rows.reduce((s, r) => s + r.cash, 0)), wallet: round2(rows.reduce((s, r) => s + r.wallet, 0)),
      sessions: closed.length, avgMinutes: closed.length ? Math.round(totalMinutes / closed.length) : 0,
      orders: orders.length, paidTickets, avgTicket: paidTickets ? round2(revenue / paidTickets) : 0,
      customers: visitorIds.length, newCustomers, returningCustomers: visitorIds.length - newCustomers,
    },
    peakHours: peakHours(sessions, days, now),
    topItems: [...items.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 5).map((i) => ({ ...i, revenue: round2(i.revenue) })),
    bySpace: [...spaces.values()].sort((a, b) => b.billed - a.billed),
  };
}

import { sql } from "drizzle-orm";
import { char, decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

// Expand-only history: every change after 0003 adds nullable/defaulted columns, new enum values, or new tables.
// Columns kept for compatibility but no longer written: workspace_payments.senderPhone / reference (claims now live on checkouts).

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "reception", "admin", "owner"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/** Customer profile, separate from the OAuth-owned users row. checkinId is the only id shown in QR codes. */
export const workspaceCustomers = mysqlTable("workspace_customers", {
  userId: int("userId").primaryKey().references(() => users.id),
  checkinId: varchar("checkinId", { length: 36 }).notNull().unique(),
  phone: varchar("phone", { length: 20 }),
  whatsapp: varchar("whatsapp", { length: 20 }),
  studentStatus: mysqlEnum("studentStatus", ["none", "pending", "verified"]).notNull().default("none"),
  deletedAt: timestamp("deletedAt"),
  deletedReason: varchar("deletedReason", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const workspaceSpaces = mysqlTable("workspace_spaces", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameAr: varchar("nameAr", { length: 160 }).notNull(),
  nameEn: varchar("nameEn", { length: 160 }).notNull(),
  kind: mysqlEnum("kind", ["floor", "room", "classroom"]).notNull(),
  active: int("active").notNull().default(1),
  /** NULL = unlimited seats. */
  capacity: int("capacity"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const workspaceMenuItems = mysqlTable("workspace_menu_items", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  categoryCode: varchar("categoryCode", { length: 64 }).notNull(),
  nameAr: varchar("nameAr", { length: 180 }).notNull(),
  nameEn: varchar("nameEn", { length: 180 }).notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  active: int("active").notNull().default(1),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const workspaceSessions = mysqlTable("workspace_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  spaceCode: varchar("spaceCode", { length: 64 }).notNull(),
  openedAt: timestamp("openedAt").defaultNow().notNull(),
  closedAt: timestamp("closedAt"),
  billedMinutes: int("billedMinutes"),
  amount: decimal("amount", { precision: 10, scale: 2 }),
  status: mysqlEnum("status", ["active", "closed", "cancelled"]).notNull().default("active"),
  /** Price type frozen when the session opens (verified student or non_student). */
  customerType: mysqlEnum("customerType", ["student", "non_student"]),
  /** Cairo calendar date (YYYY-MM-DD) the session belongs to; used for the day cap and close-day. */
  serviceDate: varchar("serviceDate", { length: 10 }),
  closeReason: mysqlEnum("closeReason", ["customer", "staff", "closing_time", "stale"]),
  openedById: int("openedById"),
  /** DB-enforced "one active session per customer": NULL unless active, unique when set. */
  activeUserId: int("activeUserId").generatedAlwaysAs(sql`(case when \`status\` = 'active' then \`userId\` else null end)`, { mode: "stored" }),
}, (t) => [
  uniqueIndex("workspace_sessions_one_active").on(t.activeUserId),
  index("workspace_sessions_space_status").on(t.spaceCode, t.status),
  index("workspace_sessions_user_date").on(t.userId, t.serviceDate),
]);

export const workspaceOrders = mysqlTable("workspace_orders", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  sessionId: int("sessionId").references(() => workspaceSessions.id),
  status: mysqlEnum("status", ["new", "preparing", "ready", "delivered", "cancelled"]).notNull().default("new"),
  itemCount: int("itemCount").notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  itemsJson: text("itemsJson").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [index("workspace_orders_status_created").on(t.status, t.createdAt)]);

export const workspaceCheckouts = mysqlTable("workspace_checkouts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  /** Public checkout id (UUID). Not a secret: the QR also carries a one-time token whose hash is tokenHash. */
  barcode: varchar("barcode", { length: 96 }).notNull().unique(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  itemsJson: text("itemsJson").notNull(),
  status: mysqlEnum("status", ["awaiting_cash", "paid", "cancelled", "awaiting_transfer", "transfer_submitted", "expired"]).notNull().default("awaiting_cash"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  paidAt: timestamp("paidAt"),
  method: mysqlEnum("method", ["cash", "wallet"]).notNull().default("cash"),
  tokenHash: char("tokenHash", { length: 64 }),
  expiresAt: timestamp("expiresAt"),
  paidById: int("paidById"),
  receivedAmount: decimal("receivedAmount", { precision: 10, scale: 2 }),
  walletReceiver: varchar("walletReceiver", { length: 20 }),
  senderPhone: varchar("senderPhone", { length: 20 }),
  transferRef: varchar("transferRef", { length: 64 }),
  /** `<receiver>:<lowercased reference>` — unique, so one wallet reference can be used once. */
  transferRefKey: varchar("transferRefKey", { length: 100 }).unique(),
  submittedAt: timestamp("submittedAt"),
}, (t) => [index("workspace_checkouts_status_expires").on(t.status, t.expiresAt)]);

export const workspaceDayPasses = mysqlTable("workspace_day_passes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  checkoutId: int("checkoutId").references(() => workspaceCheckouts.id),
  spaceCode: varchar("spaceCode", { length: 64 }).notNull(),
  customerType: mysqlEnum("customerType", ["student", "non_student"]).notNull(),
  serviceDate: varchar("serviceDate", { length: 10 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["awaiting_cash", "active", "cancelled", "expired"]).notNull().default("awaiting_cash"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const workspacePayments = mysqlTable("workspace_payments", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  sessionId: int("sessionId").references(() => workspaceSessions.id),
  orderId: int("orderId").references(() => workspaceOrders.id),
  checkoutId: int("checkoutId").references(() => workspaceCheckouts.id),
  kind: mysqlEnum("kind", ["session", "order", "day_pass", "offer", "rounding"]).notNull(),
  /** "unassigned" until the customer pays through a cash or wallet checkout. */
  method: mysqlEnum("method", ["cash", "wallet", "gateway", "unassigned"]).notNull().default("unassigned"),
  status: mysqlEnum("status", ["pending", "paid", "failed", "refunded"]).notNull().default("pending"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  senderPhone: varchar("senderPhone", { length: 32 }),
  reference: varchar("reference", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  paidAt: timestamp("paidAt"),
}, (t) => [index("workspace_payments_user_status").on(t.userId, t.status), index("workspace_payments_paid_at").on(t.status, t.paidAt)]);

export const workspaceBookings = mysqlTable("workspace_bookings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  spaceCode: varchar("spaceCode", { length: 64 }).notNull().default("classroom"),
  startsAt: timestamp("startsAt").notNull(),
  endsAt: timestamp("endsAt").notNull(),
  status: mysqlEnum("status", ["booked", "cancelled"]).notNull().default("booked"),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [index("workspace_bookings_space_start").on(t.spaceCode, t.startsAt)]);

/** Owner-visible alerts (approvals, settlements, auto-closed sessions, setting changes). */
export const workspaceAlerts = mysqlTable("workspace_alerts", {
  id: int("id").autoincrement().primaryKey(),
  kind: varchar("kind", { length: 64 }).notNull(),
  severity: mysqlEnum("severity", ["info", "warn", "critical"]).notNull().default("info"),
  payloadJson: text("payloadJson").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  acknowledgedAt: timestamp("acknowledgedAt"),
  acknowledgedById: int("acknowledgedById"),
}, (t) => [index("workspace_alerts_ack_created").on(t.acknowledgedAt, t.createdAt)]);

/** Small admin-editable settings (e.g. wallet.receiver). Readable only through authenticated procedures. */
export const workspaceSettings = mysqlTable("workspace_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: varchar("value", { length: 255 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  updatedById: int("updatedById"),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type WorkspaceCustomer = typeof workspaceCustomers.$inferSelect;
export type WorkspaceSpace = typeof workspaceSpaces.$inferSelect;
export type WorkspaceSession = typeof workspaceSessions.$inferSelect;
export type WorkspaceOrder = typeof workspaceOrders.$inferSelect;
export type WorkspaceCheckout = typeof workspaceCheckouts.$inferSelect;
export type WorkspaceDayPass = typeof workspaceDayPasses.$inferSelect;
export type WorkspacePayment = typeof workspacePayments.$inferSelect;
export type WorkspaceBooking = typeof workspaceBookings.$inferSelect;
export type WorkspaceAlert = typeof workspaceAlerts.$inferSelect;

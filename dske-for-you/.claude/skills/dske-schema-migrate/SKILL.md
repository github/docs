---
name: dske-schema-migrate
description: >-
  Safe database and permission changes for Dske for you — Drizzle (MySQL) schema edits, migrations, db:push,
  indexes and constraints that enforce business rules, role-guarded tRPC procedures, and the permission matrix that
  replaces the legacy Supabase RLS. Use it before editing drizzle/schema.ts, anything in drizzle/, a procedure's
  role guard, or seed data, and whenever someone says "add a column/table", "change the role", or "run db:push".
---

# Schema and permissions

The managed MySQL database may be shared with a running preview. A careless migration loses customers' money
records, and nothing in this project can restore them. Move in small, reversible steps.

## Expand → migrate → contract
1. **Expand** — add the new column/table/index in a backward-compatible way (nullable or with a default). Old code
   must keep working.
2. **Migrate** — backfill, dual-write if needed, switch readers. Verify nothing reads the old shape.
3. **Contract** — drop the old shape in a later change, after evidence nobody reads it.
Never drop and stop writing in the same change. Never edit a migration file that was already applied; fix forward.

## Commands
- `pnpm db:push` runs `drizzle-kit generate && drizzle-kit migrate`. It writes to the real database: run it only
  after the user approves (settings ask for it), and before the first real OAuth/API flow, as TODO §11 says.
- Read the generated SQL in `drizzle/NNNN_*.sql` before migrating. If it drops or retypes a column with data, stop
  and redesign as expand/contract.
- No blind write/delete test runs against the shared database. Tests use their own data or a test database.

## Rules that belong in the database (not only in code)
- One active session per user: generated column `activeUserId = IF(status = 'active', userId, NULL)` + UNIQUE.
- One open wallet claim per payment; transfer reference unique per receiving wallet (store `lower(reference)`).
- Checkout `id` is a UUID, token stored as `sha256` hex (`char(64)`), `expiresAt` indexed with `status`.
- Money columns: integers in EGP for new tables (the owner's prices are whole pounds); existing `decimal(10,2)`
  columns stay until a planned migration, and amounts are compared with an explicit tolerance there.
- Keep the `users` table's OAuth columns (`openId`, `loginMethod`, `lastSignedIn`) untouched; add profile data
  (phone, WhatsApp, customer type, verification) in a separate `workspace_customers` table keyed by `userId`.

## Roles and the permission matrix
- Roles: `user` (customer), `reception`, `admin`, `owner` (the `complete` line used `staff` + `isActive` +
  `assignedSiteId`; pick one model when consolidating and migrate the enum with expand/contract).
- Procedures: `publicProcedure` (catalog only), `protectedProcedure` (customer's own rows, filter by `ctx.user.id`),
  `staffProcedure` (`reception`/`admin`/`owner`), `adminProcedure` (`admin`/`owner` — the current code rejects the
  owner; that is defect DEF-10).
- Keep a permission-matrix test: for every procedure × role (anonymous, user, other user, reception, admin, owner)
  assert allowed/forbidden. Adding a procedure without adding it to the matrix must fail the test — the same idea as
  the legacy `tests/rls-matrix.test.ts`.

## Checklist for a schema change
- [ ] Locks checked (`dske_decisions`), slice named, expand/contract plan written in 3-5 bullets
- [ ] `drizzle/schema.ts` edited; generated SQL read; no destructive statement on data
- [ ] Types updated in `shared/`; procedures updated; permission matrix updated
- [ ] `pnpm check` + `pnpm test` pass; `dske_audit` has no new findings
- [ ] User approved `pnpm db:push`, and its output was read and reported

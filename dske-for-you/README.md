# Dske for you

Coworking app for an Egyptian workspace: customers start sessions, order from the menu, book the classroom and pay
by wallet transfer or cash at reception; staff run the desk, the kitchen and customer check-in; the owner reviews
alerts, revenue, occupancy, prices and roles. Arabic first, full English, RTL/LTR.

Expo + expo-router + React Native · Express + tRPC 11 · Drizzle (MySQL) · NativeWind · pnpm 9.

## Run locally

```bash
pnpm install                      # then set the variables in the table below
pnpm db:push                      # applies drizzle/0000…0004 (0004 is additive only)
pnpm db:seed                      # spaces, 20-item menu, wallet receiver — idempotent, never overwrites prices
pnpm dev:server                   # API on :3000 (sweeper closes overdue sessions and expires QR codes every minute)
pnpm dev:metro                    # app on :8081 (web) — run as a separate process
```

| Variable | Used for |
|---|---|
| `DATABASE_URL` | MySQL connection (required for every API call) |
| `JWT_SECRET` / `MANUS_JWT_SECRET` | session cookie signing |
| `MANUS_PROJECT_ID`, `OAUTH_SERVER_URL`, `OWNER_OPEN_ID` | Manus sign-in; the owner's openId signs in with the `owner` role |
| `EXPO_PUBLIC_API_BASE_URL` | API origin for the app when it is not derived from the host name |

## Checks

```bash
pnpm check        # TypeScript
pnpm lint
pnpm test         # unit tests; add TEST_DATABASE_URL=mysql://…/<name>_test for the integration suites
pnpm gate         # all of the above + MCP self-test + dske_audit, with a PASS/FAIL table
```

Integration tests run against a real MySQL/MariaDB and refuse any database whose name does not end in `_test`.

## Where things are

- `server/workspace/` — business rules: sessions, checkout + settlement, orders, bookings, customers, admin, sweeper.
- `shared/workspace/` — pure rules shared with the app (QR payload, money, phone/reference validation, error codes).
- `app/(tabs)/` customer app · `app/staff/` operations console · `components/dske/` design kit · `lib/workspace/copy/` all strings.
- `.claude/` + `CLAUDE.md` + `DSKE_MASTER.md` — the engineering kit (locked decisions, skills, `dske-ops` MCP server, hooks).
- `TODO.md` — status per area and the decisions still needed from the owner.

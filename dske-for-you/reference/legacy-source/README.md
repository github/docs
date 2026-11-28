# Workspace App

Coworking-space platform (Egypt): customer PWA (QR → register once → session, day pass, menu, online payment),
cashier/admin app, and a hidden **ghost-owner** oversight panel. Backend = Supabase (Postgres + RLS + Edge Functions).

```
supabase/migrations   001 schema · 002 core fns · 003 business fns · 004 RLS/ghost owner/audit · 005 seed (your prices)
                      006 cron · 007 throttle + alert queue · 008 email-confirmation sync · 009 staff/owner API · 010 Wi-Fi + RADIUS
                      011 classroom bookings · 012 owner shield · 013 single owner · 014 staff management · 015 captive-portal status
                      016 unpaid-balance delete guard · 017 stale-session auto-close · 018 cancel bookings on customer deletion
                      019 manual wallet transfers · 020 payments export · 021 capacity/occupancy/close day · 022 business hours
                      023 group checkout/profile · 024 QR check-in
supabase/functions    paymob-webhook · create-checkout · phone-login · alerts-dispatch (email) · radius · radius-sweep · staff-admin
infra                 freeradius + mikrotik configs + on-site captive gateway (lab-validate on real hardware)
packages/pricing-engine   TS mirror of SQL pricing (parity-tested)
apps/customer-pwa     customer app        apps/staff-app   shift / admin / owner app
tests                 SQL (PGlite), contract, edge logic, real-browser UI (Playwright)
```

## Before going live
```
npm run preflight     # typecheck + bundle SQL + Deno-check all edge functions + all tests (security audit, opening-day journey, volume)
```

## Commands
```
npm test                 # everything (SQL + contract + edge logic + browser UI)
npm run typecheck
SUPABASE_URL=… SUPABASE_ANON_KEY=… npm run build:pwa                          # customer app -> apps/customer-pwa/dist
SUPABASE_URL=… SUPABASE_ANON_KEY=… node scripts/build-pwa.mjs --app=staff-app # staff app    -> apps/staff-app/dist
```

## Day-one helpers
```
node scripts/make-qr.mjs --url=https://YOUR-APP-URL --name="اسم المكان"        # printable QR poster -> out/qr-poster.svg (one QR for everything)
node scripts/bootstrap-people.mjs --owner=<uid> --admin=<uid>:"Name" --shift=<uid>:"Name"   # SQL for the first owner (hidden) / staff
```

## Wi-Fi: how the venue computer, router and cloud fit together (2026 standards)
- Router (MikroTik) asks FreeRADIUS -> `radius` function -> database: internet only for a device with an ACTIVE session (cut when it closes).
- `infra/gateway` (run on the venue computer, behind HTTPS): answers **RFC 8908 Captive Portal API** so Android 11+/iOS 14+ open the app by themselves and
  know when internet is live (DHCP option 114 is in `infra/mikrotik/hotspot.rsc`). Env: `PORTAL_URL MIKROTIK_URL MIKROTIK_USER MIKROTIK_PASS FUNCTION_URL RADIUS_SECRET`.
- Venue hardware: WE fiber ONT -> MikroTik (hotspot + RADIUS client) -> TP-Link EAP225 v4 ceiling AP (standalone AP mode, open SSID). WE Wi-Fi must be OFF.
- Optional **WPA3-OWE** (encrypted, no shared password) lines are in the .rsc — verify on your RouterOS version. No Wi-Fi password is stored in any app.

## Venue network setup (generated, not hand-written)
```
node scripts/make-router-config.mjs --app-host=YOUR-APP-DOMAIN [--gateway-host=GW-DOMAIN] [--computer-mac=AA:BB:..]   # -> out/router/
```
- `router-setup.rsc` (paste in WinBox terminal **in Safe Mode**), `login.html` (upload to the router's `hotspot/` folder), `freeradius-clients.conf`, `gateway.env`.
- Ports default to: `ether1` = WE ONT (WAN), `ether2` = TP-Link EAP225, `ether3-5` = LAN. Not sure of your model's port names? Paste `infra/mikrotik/inspect.rsc` first.
- The **gateway** (venue computer) also kicks devices whose session ended: the cloud cannot reach a router on your LAN, so the old `radius-sweep` cloud function is only for routers reachable from the internet.
- `RADIUS_SECRET` in `gateway.env` must also be set as a Supabase function secret; the router's own RADIUS secret is a different value and stays on the venue computer / router only.

## Native packaging (Android · iOS · Windows)
```
node scripts/sync-native.mjs --app=customer|staff        # builds the app + `cap sync` into packaging/<app>/{android,ios}
node scripts/package-desktop.mjs --app=customer|staff    # copies the build into packaging/windows/app
cd packaging/windows && npm i && npm run dist            # -> Windows installer (NSIS), run on Windows or CI
```
- Android debug APKs: push the repository to GitHub, add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as Actions secrets, then run Actions → `native-android`; download `customer-debug-apk` and `staff-debug-apk` artifacts. For a local build, install JDK 21 and the Android SDK, run `sync-native.mjs`, then `./gradlew assembleDebug` in `packaging/<app>/android`.
- Builds refuse placeholder `SUPABASE_URL`/`SUPABASE_ANON_KEY` (e.g. `example.supabase.co`, `http://`, dummy keys) and the Android/iOS workflows stop early with a clear error when the secrets are missing; a debug APK built without real values installs but can never sign anyone in.
- A signed Google Play bundle needs your own keystore and credentials; debug APKs are for direct installation/testing.
- iOS: open `packaging/<app>/ios/App/App.xcworkspace` on a Mac (Apple Developer account required).
- This project archive contains source and build workflows, not a prebuilt APK; release binaries are produced only after the relevant build completes.

## Go-live checklist (needs your accounts)
1. Supabase project → run migrations 001…024 in order. Create Auth users for staff (email + password) and insert them in `staff`;
   insert the owner's auth uid in `owner_identity` (never in `staff`).
2. Auth settings: enable email confirmations; set Site URL to the customer app URL.
3. Edge functions: deploy `phone-login`, `radius`, and `radius-sweep` with `--no-verify-jwt` (the latter two require their shared secrets); deploy `create-checkout` and `staff-admin` with JWT verification (`staff-admin` also needs `SUPABASE_ANON_KEY`, injected by Supabase). Deploy `alerts-dispatch` only if email alerts are enabled. `paymob-webhook` is optional and only needed if the Paymob gateway is deliberately configured.
   Secrets: `SITE_URL, CRON_SECRET, RESEND_API_KEY, OWNER_EMAIL, ALERT_FROM, RADIUS_SECRET, MIKROTIK_URL, MIKROTIK_USER, MIKROTIK_PASS`; add `PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_INTEGRATION_IDS` only when enabling the optional wallet gateway.
   Alerts are email + in-app owner panel only (no Telegram).
4. Schedule `radius-sweep` every minute; schedule `alerts-dispatch` every minute only when email alerts are enabled (pg_cron + pg_net with the required secret header).
5. The current default online-payment flow is a staff-verified Etisalat Cash transfer. Configure the receiving wallet in the staff app. Paymob remains optional; validate its wallet-only integration and webhook in a sandbox before enabling it.
6. Host both apps on Netlify or Cloudflare Pages (they read the generated `_headers`: strict CSP, no framing, no referrer). On other hosts, copy those headers into the host's config.

## Staff app: kitchen, live alerts, offline (added after reviewing the previous system, dsk4u.com)
- **المطبخ** tab (all staff roles): 3-column board (new / preparing / ready), oldest first, minutes waiting, late orders in red, one big button per order.
- **Live alerts**: the staff app polls every 10 s; a new customer order or classroom booking beeps, vibrates, shows a toast + red badge on the tab, and (after "🔔 فعّل الإشعارات") a system notification. The visible board refreshes itself unless a form is being typed in.
- **Offline**: red bar when the connection drops; `offline.html` fallback in both apps' service workers (cache versions bumped).

## Manual wallet transfers (fallback until Paymob keys exist)
- When `PAYMOB_SECRET_KEY` is not set, `create-checkout` answers `gateway_not_configured` and the customer app shows the exact amount + receiving numbers; the customer enters his wallet, sender phone and transfer reference.
- Staff (tab «التحويلات») check the transfer inside the real wallet app, type the amount received (must equal the bill) and approve; every approval raises an owner alert; a reference can be used once.
- Admin/owner add the receiving numbers in the same tab (never hard-coded; not readable through the API except to signed-in users).
- Once Paymob keys are set, the app uses the gateway automatically.

## Quality gates (`npm run preflight`)
- Strict TypeScript (incl. `tests/`): `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals` … — 0 errors required.
- Full suite: SQL business rules, RLS **permission matrix** (every table × anon/customer/shift/admin/owner), 4000-case **TS↔SQL pricing parity** + invariants, seeded **fuzzing** (phone/CSV/e-mail), operating simulator, customer/staff browser journeys, Windows-shell checks, PWA/CSP/accessibility/design-token checks, and native packaging.
- Adding a table without classifying it in `tests/rls-matrix.test.ts` fails the build.
- Shared PWA assets (`apps/shared/base.css`, `sw.template.js`, `offline.*`) live once; `tests/shared-assets.test.ts` fails if an app copies them back.
- CI (`.github/workflows/ci.yml`): `static` (types, SQL bundle, Deno check) and `tests` (full suite + browser) run in parallel, plus a weekly `npm audit` (fails on high/critical). Least-privilege token, one run per ref, hard timeouts. Dependabot opens weekly grouped update PRs.
- Migrations are append-only: never edit an applied one; fix forward with a new numbered file (e.g. 016 -> 018 both replace `delete_customer`).

## Demo customers
`npx tsx scripts/demo-customers.ts` → `out/demo-customers.sql` (100 fake, confirmed customers, `@demo.invalid`) and `out/demo-customers-remove.sql` (deletes only those). The `--mock` staff demo already contains them.

## Capacity, occupancy, close-day (migration 021)
- `set_space_capacity(space, n)` (admin) — `open_session` refuses with `space_full` when every seat is taken (advisory-locked, race-safe). `NULL` = unlimited; real seat counts are set from the staff app (Prices tab).
- `occupancy()`, `first_visit_customers()`, `set_customer_whatsapp()`, `close_day(date)` (admin/owner, Cairo service date).
- The operating simulator now runs with capacities and checks: never above capacity, `occupancy()` == sessions table, `close_day().revenue` == payments.

## Working hours, group checkout, profile, landing (migrations 022–023)
- Hours: daily 08:30–23:00, Friday 16:00–23:00 (Cairo) in table `business_hours`; `open_session` refuses with `outside_hours` (admin/owner may override); the sweeper ends sessions at closing time.
- `record_cash_sales(uuid[])` pays several closed sessions atomically; `customer_profile()`; `close_day()` now returns `by_space`.
- Landing page: `npm run build:landing` (no JavaScript, strict CSP, data from the same price list and hours).
- QR check-in and Arabic/English switching are implemented below; camera access requires a real device/browser permission and is not proven by simulated-camera tests alone.

## QR check-in (migration 024)
Customer app shows a signed code (`WS1.<uuid>.<checksum>`) as an inline-SVG QR; the staff app scans it with the camera (`jsQR`, `getUserMedia`, Permissions-Policy `camera=(self)` on the staff app only) and `customer_by_code` (staff only) resolves it. Tested with a simulated camera (`tests/qr-ui.test.ts`). On a real phone the browser asks for camera permission once.

## English / Arabic (customer app)
`apps/shared/i18n.ts` is a runtime layer: Arabic stays the source text; in English every text node and `placeholder/aria-label/title` is translated after render (MutationObserver), `dir=ltr lang=en`, choice stored in localStorage. Words live in `apps/customer-pwa/src/i18n-en.ts` (numbers, EGP/h/min, AM/PM, dates are rules). Switching back to Arabic reloads. Names an admin types (menu items, offers) show as typed. `tests/i18n.test.ts` crawls every screen and fails on any leftover Arabic.

## Engineering harness (`.claude/`)
Installed from `install-claude-harness.sh` (PromptMaster edition): red-line hooks, protected paths, 300-line gate for new files, hash-chained audit (`.claude/hooks/verify-audit.sh`), verify-after-edit (typecheck + `npm test`), `code-reviewer` / `adversarial-qa` agents, `/promptmaster`, `/safe-migrate`, `/formal-check`. `npm test` = fast subset (~30 s, used by the hook); `npm run test:full` = everything (used by `preflight`). The hooks load when Claude Code (re)starts in this folder.

## Ease-of-use pass (staff / owner / customer)
- Staff and owner: thumb-reach bottom bar with the 4 everyday tabs (owner: الرقابة · السيشنات · الطلبات · المطبخ; shift staff: السيشنات · الطلبات · المطبخ · الشيفت) and a «المزيد» sheet for the rest; a dot on «المزيد» when a hidden tab has news.
- Owner overview opens on what needs action: unacknowledged alerts first (in Arabic, internal ids hidden), then revenue; the period picker is a secondary card.
- Customer home: «ابدأ سيشن» first; the quick check-in QR is one tap away (stays open across refreshes).
- Header never runs under the floating theme/language buttons.

## Kitchen alert sound
New orders/bookings play a three-note chime (`apps/staff-app/src/sound.ts`) plus vibration; the 🔊 button in the staff header mutes it (stored per device). Toast and tab badges still appear when muted. Browsers only allow audio after the first tap on the page, so a screen left untouched since load can stay silent until someone taps it once.

## Real menu
`npm run menu:seed` writes `out/menu-seed.sql` (20 items from the printed counter card, 4 categories; Turkish coffee and espresso split into single/double). Paste it in the Supabase SQL editor after the migrations. Safe to run twice: existing items are never duplicated and prices you changed later are kept. After that, edit prices/items any time in the staff app → المنيو. Data lives in `apps/shared/menu-data.ts`.

## Payments (current decision)
Online payment = manual transfer to one Etisalat Cash wallet, checked by staff against the real wallet app (no gateway, no extra accounts). With a single receiving wallet the customer sees the number + a copy button and only types their phone and the transaction number. Paymob stays optional: set `PAYMOB_SECRET_KEY` later and checkout switches automatically.

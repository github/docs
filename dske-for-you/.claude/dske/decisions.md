# Dske for you — locked decisions (single source of truth)

<!-- Read by: .claude/hooks/promptmaster.mjs (injected into every prompt) and the dske-ops MCP server (prices, hours). -->
<!-- Lock from a prompt (first line):   lock: some.key = value      Unlock:   unlock some.key -->
<!-- Line format the tools parse:        - key = value               Keep one decision per line. -->

## product
- product.name = Dske for you
- product.source_language = ar (Arabic is the source text; English is a translation layer)
- product.direction = rtl for ar, ltr for en; the choice is stored locally per device
- product.brand = midnight navy / ivory / copper, geometric R4 mark (TODO §9)
- product.build_mode = incremental on the existing Expo template; never recreate the project or change Expo/iOS/Android identifiers
- product.reference = reference/legacy-source is read-only audit material; never imported at runtime, never deleted

## stack
- stack.app = Expo + expo-router + React Native + NativeWind + TypeScript (versions: whatever package.json pins; upgrade only on request)
- stack.api = Express + tRPC 11 + superjson on port 3000
- stack.metro = port 8081
- stack.db = MySQL via Drizzle ORM (managed); Supabase is NOT connected in this project
- stack.pm = pnpm with node-linker=hoisted
- stack.dev_processes = run api and metro as two separate managed entries; never leave `pnpm dev` running as a resident process

## prices (EGP; format hourly/day-cap; "-" means none)
- price.floor1.student = 15/60
- price.floor1.non_student = 20/80
- price.floor2.student = 20/80
- price.floor2.non_student = 25/120
- price.room_small.any = 100/-
- price.room_medium.any = 120/-
- price.room_large.any = 180/-
- billing.round_minutes = 15
- billing.day_pass = the day cap of the space and customer type; floor1 and floor2 only
- billing.authority = the server recomputes every charged amount; client prices are display-only

## hours (dow 0=Sun … 5=Fri, 6=Sat)
- hours.timezone = Africa/Cairo
- hours.default = 08:30-23:00
- hours.fri = 16:00-23:00
- hours.outside = open_session is refused with outside_hours; override allowed for admin/owner only
- hours.closing = active sessions are closed at closing time

## capacity
- capacity.null_means = unlimited
- capacity.full = open_session is refused with space_full; the seat check and insert are race-safe (one lock per space)

## payments
- payments.gateway = none (owner's final decision; Paymob stays off)
- payments.methods = wallet_manual + cash_at_reception
- payments.wallet_receiver = 01158395709 (display only; a phone number is not a payment API)
- payments.fail_closed = no barcode, QR, or paid status without an authenticated server user and a persisted server record
- payments.staff_amount = staff type the received amount; it must equal the invoice exactly
- payments.reference_once = a wallet transfer reference can be used once
- payments.owner_alert = every approval raises an owner-visible alert
- payments.cash_rounding = cash invoices round UP to the next multiple of 5 EGP (43 → 45) as a recorded "rounding" line paid with the invoice; wallet transfers stay exact (owner, 2026-11-28)

## customers
- students.verification = human judgement by reception/admin on site (the verify button); no document workflow; closed topic — do not raise it again (owner, 2026-11-28)

## rooms
- rooms.classrooms = the classrooms are room_small (100/h), room_medium (120/h), room_large (180/h) in Business, floor 2; customers book a specific one; they pay the real time through the normal room session; a walk-in is refused while another customer's booking covers now (room_booked) (owner, 2026-11-28)
- rooms.generic_classroom = retired (inactive); old bookings stay visible to staff

## tables
- tables.numbering = pending owner input: number of tables per floor (tables only, chairs are not tracked), used for table numbering

## roles
- roles.set = customer (user), reception, admin, owner
- roles.reception = may view and confirm checkouts; admin and owner keep supervision rights
- roles.customer = may never view or confirm another customer's checkout

## integrations
- integrations.telegram = off until the owner sets secrets, a route, and a verification path
- integrations.email = off until the owner sets secrets, a route, and a verification path
- integrations.wifi_radius = off until real hardware validation
- integrations.owner_push = off by default; the owner turns it on in Admin; uses only the template's built-in owner notification (BUILT_IN_FORGE_*); sends aggregates, alert kinds and staff ids — never customer names, phones, references or free text

## release
- release.claims = never say APK/AAB/iOS/TestFlight is ready before a real build succeeds
- release.auto_publish = off
- release.icons = six icons in assets/images, no baked rounded corners; logoUrl only as a valid HTTPS URL

## safety
- safety.secrets = never in code, logs, commits, or prompts; never plant fake keys
- safety.pii = never log customer phone numbers or names in plain server logs
- safety.alerts = never use Alert.alert as the only confirmation (it does nothing on web)

## locked

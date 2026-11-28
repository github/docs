---
name: dske-business-rules
description: >-
  The coworking business rules of Dske for you — pricing (hourly rate, 15-minute rounding, day cap, day pass,
  student vs non-student), sessions (one active per customer, open/close, stale auto-close), Cairo business hours,
  seat capacity, classroom bookings, customer deletion guards, and close-day revenue. Use it whenever code, tests,
  seed data, or UI copy touches money amounts, session state, hours, capacity, or bookings — even for "small" changes
  like a label that shows a price — and before porting anything from reference/legacy-source.
---

# Business rules

These rules were proven in the legacy Supabase system (`reference/legacy-source/supabase/migrations`, tests in
`reference/legacy-source/tests`). This project re-implements them on MySQL + tRPC. The **numbers** come from
`.claude/dske/decisions.md`; the **semantics** below are what must stay true. Where the current code breaks them,
`DSKE_MASTER.md` §9 lists the defect.

## Pricing
- `amount = min(hourlyRate × billedMinutes / 60, max(dayCap − alreadyChargedToday, 0))`, rounded to 2 decimals.
- `billedMinutes = ceil(realMinutes / 15) × 15`; 0 real minutes bills 0.
- `alreadyChargedToday` = sum of the same customer's **closed** sessions in the **same space** on the **same Cairo
  service date**. Without it a customer could split a day into sessions and pay above the cap.
- Day pass = the day cap of that space and customer type (floor1/floor2 only). An active day pass makes sessions in
  that space free for that service date. A second day pass on the same date is `day_pass_already_bought`.
- Rooms have one price for everybody (`customerType: null` rule) and no cap.
- A customer counts as `student` only after verification; until then charge `non_student`. Never hardcode a type
  on the server.
- The server is the only authority. `lib/workspace/pricing.ts` is a display mirror; `dske_quote` mirrors it too
  (4000-case parity verified). Any change to the formula changes all three plus their tests together.

## Sessions
- One active session per customer. Enforce it in the database, not only with a read-then-insert:
  a generated column `activeUserId = IF(status = 'active', userId, NULL)` with a UNIQUE index does it in MySQL.
- Open order: authenticated → space exists and is not `classroom` (`classroom_requires_offer`) → hours
  (`outside_hours`, admin/owner may override) → capacity (`space_full`) → insert. Do it in one transaction.
- Close: compute real/billed minutes and the amount with the rules above; write the session and its payment in one
  transaction. The payment method is chosen when the customer pays, not when the session closes.
- Stale sessions: active longer than 12 hours are closed at `openedAt + 12h`, priced normally, and raise a staff alert.
- At closing time every active session is closed (scheduled sweep or check on read — either way, tested).

## Hours (Africa/Cairo wall clock)
- Daily 08:30–23:00, Friday 16:00–23:00 (dow 5). Open interval is `[opens, closes)`.
- Compute with `Intl.DateTimeFormat(..., { timeZone: 'Africa/Cairo' })`, never with the server's local time
  (Egypt has observed DST since 2023, so a fixed +2 offset is wrong half the year).
- Use `dske_hours` to get expected values for tests (e.g. Friday 12:00 → closed, next opening 16:00).

## Capacity
- `capacity NULL` = unlimited. Otherwise refuse with `space_full` when active sessions ≥ capacity.
- Race-safe: inside the transaction lock the space row (`SELECT … FROM workspace_spaces WHERE code = ? FOR UPDATE`),
  then count, then insert. Test it with two concurrent opens for the last seat: exactly one succeeds.
- `occupancy()` must equal a count over the sessions table; `close_day(date).revenue` must equal the sum of payments
  marked paid on that Cairo date.

## Classroom bookings
- Start aligned to 15 minutes, duration 30–480 minutes, not in the past, at most 60 days ahead, no overlap
  (`slot_taken`), and only with enough prepaid classroom minutes (`insufficient_classroom_minutes`).

## Customer deletion (admin/owner)
- Reason of at least 3 characters (`reason_required`).
- Refuse while the customer has an active session (`customer_has_active_session`) or any unpaid session/order
  (`customer_has_unpaid_balance`).
- Deleting cancels the customer's future bookings so the slots free up.

## Error codes
Return these exact codes as the tRPC error message so the UI can translate them: `outside_hours`, `space_full`,
`already_active`, `no_active_session`, `classroom_requires_offer`, `day_pass_already_bought`, `invalid_items`,
`slot_taken`, `invalid_duration`, `slot_in_past`, `slot_too_far`, `customer_has_unpaid_balance`, `reason_required`.

## Tests every rule change needs
Boundary (exactly at 08:30 / 23:00 / Friday 16:00; 14/15/16 minutes; cap reached exactly), wrong role, concurrency
for capacity and single-active-session, and a parity check against `dske_quote` for any pricing change. Do not port
legacy tests that assert the old Floor 2 caps (100 / none); the owner's prices are 80 / 120.

---
name: dske-payments
description: >-
  Payment rules for Dske for you — manual wallet transfer to 01158395709 reviewed by staff, cash at reception with a
  single-use QR/barcode, server-side totals, fail-closed behaviour, reception confirmation, and owner alerts. Use it
  for ANY change to checkout, barcode/QR generation, wallet claims, payment status, reception screens, receipts, or
  revenue — and whenever someone asks for "online payment", Paymob, a gateway, or "mark it paid".
---

# Payments

The owner's decision (`payment-decision.md`): wallet transfer + cash at reception only, no online gateway.
A phone number is not a payment API — nothing in the app can prove a transfer happened; a human at reception checks
the real wallet app or counts the cash. The software's job is to make that check exact, single-use, and auditable.

## Non-negotiables
1. **Fail closed.** No barcode, QR, or `paid` status unless an authenticated server user exists and the record was
   persisted. If the server call fails, the UI shows the failure — never a locally generated barcode.
2. **Server-side totals.** The client sends what it wants (item codes + quantities, space + visit type), never an
   amount the server trusts. The server prices every line from the DB catalog and the locked prices.
3. **Unguessable, single-use tokens.** `randomUUID()` id + `randomBytes(32).toString('base64url')` token. Store only
   `sha256(token)`; compare with `timingSafeEqual`. QR payload `DSKE-CASH/1:<uuid>:<token>`, valid 10 minutes.
4. **Exact amount.** Staff type the amount they received; it must equal the invoice total exactly (integers, EGP).
5. **Atomic confirmation.** Settle with one conditional update
   (`WHERE id = ? AND status = 'pending' AND expiresAt > now AND tokenHash = ? AND total = ?`) inside a transaction
   that also marks the payment rows paid, activates day passes, and inserts the owner alert. `affectedRows !== 1`
   means it was already used, expired, or changed → `CONFLICT`.
6. **One reference, one use.** A wallet transfer reference is unique per receiving wallet (case-insensitive).
7. **Owner sees every approval.** Each wallet approval and each cash settlement inserts an owner alert row.

The `complete`-line implementation (`server/workspace/cash-checkout.ts` + `shared/workspace/checkout.ts` in the
uploaded `dske-for-you-complete-source.zip`) already follows rules 2–5 and is the model to port. Its one gap:
`cashCheckout.create` is a `publicProcedure` — make it `protectedProcedure` and bind it to `ctx.user.id`.

## Wallet transfer flow
```
customer: pending payment (session/order/checkout) ──submitWalletClaim(paymentId, senderPhone, reference)──▶ claim:pending
staff:    sees claim with amount from the payment row ──types receivedAmount──▶ equal? ──▶ claim:approved, payment:paid, owner alert
                                                                                └─ not equal ▶ `amount_must_match`, nothing changes
```
- The claim references an existing pending payment owned by the customer; the amount is read from that payment.
- Validate: Egyptian mobile `^01[0125][0-9]{8}$` for the sender; reference `^[0-9A-Za-z-]{6,40}$`.
- One open claim per payment; the receiving wallet number is configured by admin/owner in the app (never hardcoded in
  new code — `01158395709` is the seed value) and readable only by signed-in users.

## Cash at reception flow
```
customer: createCheckout(items) ─▶ server prices lines ─▶ pending checkout + QR (10 min) ─▶ shows QR + total
reception: scan QR (camera; manual entry fallback) ─▶ sees customer, lines, total ─▶ types cash received ─▶ settle
```
- Reception role: `reception`, plus `admin` and `owner`. A customer can never view or settle another checkout.
- Expired checkouts become `expired`; nothing is deleted and no payment is inferred.

## What staff screens must show
Customer name and phone (not email), each line with quantity and unit price, total, status, age in minutes, and a
single large confirm button that is disabled until the typed amount equals the total.

## Tests that must exist before a payment slice is done
- total tampering (client sends a lower total) has no effect; unknown/inactive item → `BAD_REQUEST`
- expired QR, wrong token, already-paid QR, amount off by 1, wrong role, unauthenticated create → all refused
- two concurrent settlements of one QR → exactly one succeeds
- reference reuse → refused; approval inserts an owner alert
- `dske_audit` reports 0 findings for PAY-* and AUTH-PUBLIC-CHECKOUT

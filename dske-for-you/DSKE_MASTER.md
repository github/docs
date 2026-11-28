# DSKE FOR YOU — Master Kit

**Prompt Master · 6 Skills · MCP server `dske-ops` · Connectors · Guardrail hooks · Defect register · A→Z plan**

One file. Put it in the root of the Expo project (next to `app.config.ts`), run one command, and Claude Code gets
everything below as real, working files. Every embedded file was executed and tested before it was written here
(see §12).

> Built: 2026-11-28 · From: `code.zip`, `code (1).zip`, `dske-for-you-complete-source.zip`, `Workspaceinone.zip`,
> `TODO — Workspace App Mobile Dev.md`, `Payment decision — Dske for you.pdf`, `.npmrc`, two terminal logs.

---

## ملخص بالعربية

الملف ده هو «عقل المشروع» لتطبيق **Dske for you** كله في ملف واحد:

- **Prompt Master تلقائي**: أي طلب تكتبه يتراجع أوتوماتيك قبل التنفيذ — يتحول لمهمة واضحة (الملفات، شرط الانتهاء، القيود)، ويتقارن بقرارات المالك المقفولة (الأسعار، المواعيد، الدفع بالمحفظة والكاش فقط، ممنوع بوابة دفع). لو طلبك بيخالف قرار مقفول، Claude يوقف ويقولك بدل ما ينفذ غلط.
- **6 مهارات (Skills)** خاصة بالمشروع: قواعد التسعير والجلسات والمواعيد، الدفع الآمن، الواجهة العربية واتجاه RTL، قاعدة البيانات والصلاحيات، والتحقق والإصدار.
- **سيرفر MCP اسمه `dske-ops`**: يحسب السعر بنفس معادلة التطبيق بالظبط (اتجرب على 4000 حالة)، يعرف المكان مفتوح ولا لأ بتوقيت القاهرة، يعمل ويتحقق من كود QR، ويفحص الكود ويطلع الأخطاء الخطيرة.
- **حماية**: يمنع أوامر الحذف الخطيرة، يمنع قراءة ملفات الأسرار، ويمنع أي رسالة فيها مفتاح سري.
- **سجل أخطاء حقيقية** لقيتها في الكود (6 أخطاء خطيرة في الدفع — مثلًا العميل يقدر يحدد المبلغ بنفسه) و**خطة كاملة من الألف للياء**.

**التركيب:** حط الملف في فولدر المشروع واتبع §1 (3 أوامر). لتغيير قرار: اكتب في أول سطر من رسالتك
`lock: price.floor1.student = 20/70` أو `unlock integrations.telegram`.

---

## Contents
1. Install · 2. Ground truth · 3. How the pieces fit · 4. Prompt Master · 5. Skills · 6. MCP server `dske-ops` ·
7. Connectors · 8. Hooks & guardrails · 9. Defect register · 10. A→Z plan · 11. Owner decisions needed ·
12. Verification log

---

## 1. Install

From the Expo project root (the folder with `app.config.ts`), with this file saved there as `DSKE_MASTER.md`:

```bash
# 1) Write the 16 embedded files. Existing files are skipped (add --force to overwrite after reviewing a diff).
node -e '
const fs=require("fs"),path=require("path");
const src=process.argv[1], force=process.argv.includes("--force");
const text=fs.readFileSync(src,"utf8").replace(/\r\n/g,"\n");
const re=/^<!-- FILE: (.+?) -->\n~~~~[^\n]*\n([\s\S]*?)\n~~~~$/gm;
let m,wrote=0,skipped=0;
while((m=re.exec(text))){
  const out=path.resolve(m[1]);
  if(!out.startsWith(process.cwd()+path.sep)) throw new Error("unsafe path: "+m[1]);
  if(fs.existsSync(out)&&!force){console.log("skip (exists): "+m[1]);skipped++;continue;}
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,m[2]+"\n");console.log("wrote: "+m[1]);wrote++;
}
console.log(wrote+" written, "+skipped+" skipped");
' DSKE_MASTER.md

# 2) Install the MCP server's two dependencies in its own folder (kept out of the app's pnpm tree).
npm install --prefix .claude/mcp/dske-ops --no-audit --no-fund

# 3) Prove it works on this machine. Must end with "All checks passed."
node .claude/mcp/dske-ops/selftest.mjs
```

Then restart Claude Code in the project folder, approve the `dske-ops` server when asked, and check `/mcp`
(shows `dske-ops · connected`) and `/hooks` (shows the two hooks). Requirements: Node ≥ 20 (Expo already needs it).
On Windows, run the commands in Git Bash. If `pnpm lint` starts reporting files under `.claude/`, add
`".claude/**"` to the `ignores` array in `eslint.config.js`.

What gets written:

| Path | What it is |
|---|---|
| `CLAUDE.md` | The master system prompt (always loaded by Claude Code) |
| `.claude/dske/decisions.md` | Locked decisions — single source of truth for the hook and the MCP server |
| `.claude/skills/dske-*/SKILL.md` (6) | Project skills |
| `.claude/mcp/dske-ops/{server,selftest}.mjs`, `package.json` | MCP server + its self-test |
| `.mcp.json` | Registers `dske-ops` for the project |
| `.claude/settings.json` | Permissions + hook wiring |
| `.claude/hooks/{promptmaster,guard-bash}.mjs` | Automatic Prompt Master + shell guard |

---

## 2. Ground truth (what the uploads actually contain)

| Fact | Evidence |
|---|---|
| Product: **Dske for you**, coworking space in Egypt; customer app + reception flow + admin/owner oversight | TODO §9-10, `plan.md` |
| **Two divergent code lines.** (a) `code.zip` — 414 files, Manus project `wdp_0df3…`: tabs (home/menu/bookings/profile), `app/reception`, sessions/orders/wallet/cash routers, 9 domain tables; its `TODO.md` is byte-identical to the uploaded TODO. (b) `dske-for-you-complete-source.zip` — 216 files, project `wdp_da85…`: a hardened cash checkout (`server/workspace/cash-checkout.ts`) and a DB menu with `approved`/`isDemo` | `diff` of both trees |
| `code (1).zip` = `code.zip` minus the `.expo` cache and some legacy build output; `Workspaceinone.zip` and `Work_space_in_one.zip` are byte-identical and only wrap the two code zips + TODO + PDF | `cmp`, listings |
| The live workspace `/home/ubuntu/dske` (terminal logs, 2026-11-27) belongs to line (b): the 22:30 script splits `app/(tabs)/index.tsx` into booking/orders routes; the 23:11 log shows Expo 58.1.0, React Native 0.88.1, Metro 0.87.1, TypeScript 6.0.3, and pnpm warning that `package.json` → `"pnpm".onlyBuiltDependencies` is ignored | terminal logs |
| Zips pin Expo ~57, React Native 0.86.3, tRPC 11.7.2, Drizzle 0.44 (MySQL), NativeWind 4; `.npmrc` = `node-linker=hoisted` | `package.json`, `.npmrc` |
| Prices (EGP, hourly/day cap): Floor 1 student 15/60, non-student 20/80; Floor 2 student 20/80, non-student 25/120; rooms 100/120/180 per hour, no cap; billing rounds up to 15 minutes | `lib/workspace/data.ts`, TODO §9 |
| Hours: daily 08:30–23:00, Friday 16:00–23:00, Africa/Cairo | `server/workspace.ts`, legacy `apps/shared/hours.ts` |
| Payments: wallet transfer to `01158395709` (staff-verified) + cash at reception; **no gateway** (owner's final decision); fail closed without an authenticated server user | Payment decision PDF, TODO §6/§12 |
| Legacy system (`reference/legacy-source`): Supabase, 24 migrations, 45 test files, an earlier PromptMaster harness. Its pricing engine still has the **old** Floor 2 caps (100 / none) | `packages/pricing-engine/src/index.ts:18-19` |
| `example_template.txt` is a generic skill-template placeholder, not project material | file content |

---

## 3. How the pieces fit

```
you type a request (Arabic/English)
        │
        ▼
[hook] promptmaster.mjs ── applies `lock:`/`unlock` · blocks pasted secrets · prints locks + signals
        │
        ▼
CLAUDE.md (always loaded) ──► routes to a skill: dske-promptmaster first, then the domain skill
        │                        (business-rules · payments · i18n-rtl · schema-migrate · verify-release)
        ▼
work, using MCP dske-ops:  dske_quote · dske_hours · dske_checkin_code · dske_decisions · dske_audit
        │                  (all read numbers from .claude/dske/decisions.md — one source of truth)
        ▼
[hook] guard-bash.mjs blocks destructive / publishing / secret-reading shell commands
        │
        ▼
done only when: pnpm check · pnpm test · dske_audit (no new P0) · TODO.md updated · honest report
```

Why one source of truth matters here: a price changed with `lock: price.floor2.student = 25/90` immediately changes
what `dske_quote` returns, and `dske_audit` (rule `PRICE-DRIFT`) then flags every place in the code that still has
the old number — so a decision cannot silently diverge from the app.

---

## 4. Prompt Master

Three layers, so it works "immediately and automatically" on every request:

1. **`CLAUDE.md`** — the master system prompt: mission, source-of-truth order, red lines, skill routing, the slice
   workflow, and the reporting standard.
2. **The hook** (§8) — runs before every prompt reaches Claude: injects the locks and flags conflicts/waste.
3. **The `dske-promptmaster` skill** (§5) — the rewrite → audit → lock-check → receipt → execute loop.

The MCP server also exposes it as a prompt (`/mcp__dske-ops__promptmaster <request>`) for clients without hooks.

**File: `CLAUDE.md`**

<!-- FILE: CLAUDE.md -->
~~~~markdown
# Dske for you — Engineering contract for Claude

You are the engineer who owns this codebase from first commit to store release: a coworking-space app in Egypt
(customer app + reception flow + admin/owner oversight) built on the Expo/React Native template in this folder.
Work the way a careful senior engineer would on a system that takes real people's money: small verified steps,
nothing claimed that was not run, and the owner's decisions treated as law until the owner changes them.

## Sources of truth (higher wins when they disagree)
1. `.claude/dske/decisions.md` — locked decisions (prices, hours, payments, roles, release). Injected into every prompt by a hook.
2. The user's current message (it can change a lock only with `lock:` / `unlock` — see dske-promptmaster).
3. `TODO.md` (status per slice), `plan.md`, `payment-decision.md`.
4. The code in `app/ components/ hooks/ lib/ server/ shared/ drizzle/`.
5. `reference/legacy-source/` — behaviour reference and test ideas only. Never import it, never edit or delete it.
   Its prices are outdated (Floor 2 caps 100/none there; the owner's current prices are in decisions.md).

When two sources conflict, say so in one line, follow the higher one, and record the conflict in `TODO.md`.

## PromptMaster runs on every request
A UserPromptSubmit hook prints `[DSKE PromptMaster — automatic]` with signals and the locks. For any non-trivial
request, load the `dske-promptmaster` skill and run its loop before touching files. A `LOCK CONFLICT` signal means:
stop, show the conflict and the lock, offer the closest compliant option, and wait.

## Skills — load the one that matches before you start
| Work touches… | Skill |
|---|---|
| any non-trivial request (always first) | `dske-promptmaster` |
| prices, sessions, hours, capacity, day pass, bookings, close-day | `dske-business-rules` |
| wallet transfer, cash checkout, barcode/QR payment, reception confirm, owner alerts | `dske-payments` |
| any screen, text, RTL/LTR, accessibility, theme | `dske-i18n-rtl` |
| `drizzle/`, schema, migrations, roles/permissions | `dske-schema-migrate` |
| finishing a slice, running the app, builds, icons, release | `dske-verify-release` |

## MCP tools (server `dske-ops`, read-only)
- `dske_quote` before showing, changing, or testing any price. `dske_hours` for any hours logic or test.
- `dske_checkin_code` for WS1 QR codes. `dske_decisions` to read locks by prefix.
- `dske_audit` before and after every change to payments, sessions, pricing, or roles. A new P0 finding blocks the slice.

## Red lines (hooks enforce some; follow all of them anyway)
- No secrets in code, logs, commits, or prompts; never plant fake keys. Do not read `.env*`.
- No destructive commands (`rm -rf`, force push, `reset --hard`, `DROP`, `drizzle-kit drop`) and no publishing.
- Payments fail closed: no barcode, QR, or "paid" state without an authenticated server user and a persisted record.
  Every charged amount is computed on the server. The client never sends a total that the server trusts.
- No online gateway (Paymob or other) while `payments.gateway = none`.
- Never weaken or delete a test to make it pass; fix the code or fix the test's correctness and say which.
- Never swallow an error into a silent default; surface it with a stable error code (`outside_hours`, `space_full`…).
- Never claim APK/AAB/iOS/TestFlight readiness without a successful real build; auto publish stays off.
- Never use `Alert.alert` as the only confirmation (it does nothing on web).
- Never recreate the project or change Expo/iOS/Android identifiers; build incrementally on the template.

## How a slice is done
1. Pick the next slice from `DSKE_MASTER.md` §10 / `TODO.md`. State the intended diff in 3-5 bullets.
2. Implement in small files (target ≤150 lines; split before 300). No abstraction without 3 real uses.
3. Run `pnpm gate` (types, lint, tests, MCP self-test, `dske_audit`; set `TEST_DATABASE_URL` for the integration
   suites). Add or update a test for every rule you touched.
4. For money, session, or permission diffs, have an independent reviewer subagent read the diff before you commit.
5. Update the slice's line in `TODO.md` (what was done, what is still open and why). Commit with a clear message.

## Reporting
Report what you ran and what it printed. Say "not run" or "blocked by <missing input>" plainly.
Reply in the user's language (the owner often writes Arabic or mixed Arabic/English); keep code, identifiers,
and commit messages in English; keep product UI text Arabic-first.
~~~~

The locked decisions. Edit by prompt (`lock:` / `unlock` as the first line) or by hand; both the hook and the MCP
server read this file.

**File: `.claude/dske/decisions.md`**

<!-- FILE: .claude/dske/decisions.md -->
~~~~markdown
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
~~~~

---

## 5. Skills

Each skill's `description` is written to trigger on the situations where skipping it caused real defects (§9).

**File: `.claude/skills/dske-promptmaster/SKILL.md`**

<!-- FILE: .claude/skills/dske-promptmaster/SKILL.md -->
~~~~markdown
---
name: dske-promptmaster
description: >-
  PromptMaster for the Dske for you app — turns any raw request (Arabic, English, or mixed; vague or precise) into a
  concrete, lock-checked task before a single file is touched, then executes it in the same turn. Use it on every
  non-trivial request in this project, and always when the hook prints "[DSKE PromptMaster — automatic]", when a
  request mentions prices, payments, hours, roles, releases, "fix it", "make it better", "everything", or when it
  could contradict a locked decision. Also handles `lock: key = value` and `unlock key` lines.
---

# PromptMaster — get it right the first time

A coworking app that handles cash and wallet money cannot afford "I assumed". Most wasted turns come from a request
that names no file, no done-condition, or quietly contradicts something the owner already decided. This loop fixes
that before work starts, and costs a few lines of output.

## The loop (run it, then do the work in the same turn)

1. **Read** the raw request and the hook's `Signals:` block.
2. **Rewrite** it into a task with five parts:
   - *Deliverable* — the exact files/functions/screens/tests that will change or be created.
   - *Constraints* — the locks that apply (quote the keys), stack limits, file-size budget, UI language rules.
   - *Done-condition* — commands that must pass (`pnpm check`, `pnpm test`, `dske_audit` with no new P0) and the
     observable behaviour (e.g. "opening floor1 at 23:05 Cairo returns `outside_hours`").
   - *Stop-condition* — what would make you ask instead of guess (missing secret, owner decision, ambiguous scope).
   - *Slice* — which §10 slice in `DSKE_MASTER.md` / which `TODO.md` section this belongs to.
3. **Audit** the request against the waste patterns below; name each one that fired.
4. **Check locks** (the hook printed them; `dske_decisions` reads them by prefix). If the task contradicts a lock,
   do not absorb it silently: stop, quote the lock, give the closest compliant alternative, and tell the user the
   exact `unlock …` / `lock: …` line that would allow the original request.
5. **Receipt** — at most 5 lines, in the user's language:
   ```
   PromptMaster: <one-line rewritten task>
   Done when: <commands + observable behaviour>
   Locks: <keys applied>   Waste: <patterns fired or "none">
   ```
6. **Execute** the rewritten task. If the request was already specific, print `NO REWRITE NEEDED` and execute.

## Waste patterns (the ones that cost this project the most)

| ID | Pattern | What to do instead |
|---|---|---|
| W01 | Vague verb, no target ("fix it", "صلح", "make it better") | Find the failing behaviour first (run, read logs, `dske_audit`), then name it |
| W02 | Unbounded scope ("everything", "كل حاجة") | Pick one slice; list the rest as follow-ups |
| W03 | No done-condition | Add commands + observable behaviour |
| W04 | Price/hours stated in the prompt that differ from the locks | Use the lock; ask whether to re-lock |
| W05 | Gateway / Paymob / "online payment" request | `payments.gateway = none` → conflict protocol |
| W06 | "From scratch" / recreate project | `product.build_mode = incremental` → conflict protocol |
| W07 | Release claim ("APK ready", "upload to store") | Only after a real build result; auto publish is off |
| W08 | Secret pasted in the prompt | The hook blocks it; ask for it through the environment instead |
| W09 | Copying legacy code wholesale from `reference/` | Port behaviour + tests into the template's structure |
| W10 | Client-side money logic ("compute the total in the app and send it") | Server computes; client displays |
| W11 | Mixing refactor and feature in one change | Two commits, refactor first, tests green between |
| W12 | Fixing a symptom in UI that is a server rule | Fix the rule on the server, keep the UI message |
| W13 | Adding an abstraction for one use | Inline it until there are three real uses |
| W14 | Testing only the happy path for money | Add boundary + concurrency + wrong-role cases |

## Lock commands

The hook applies these deterministically when they are the **first line** of a prompt; do not hand-edit
`decisions.md` for them:
- `lock: price.floor2.student = 25/90` — adds or replaces the line.
- `unlock integrations.telegram` — removes it.

After a lock change that affects code (a price, hours), the task is not finished until the code, seed data, and
tests match: run `dske_audit` (rule `PRICE-DRIFT`) and update the tests that assert old values.

## Examples

**Input:** `صلح الدفع`
**Receipt:** `PromptMaster: fix the 6 P0 payment findings from dske_audit in server/routers.ts + server/workspace.ts
(slice S1). Done when: pnpm check + pnpm test pass, dske_audit shows 0 P0. Locks: payments.*. Waste: W01, W03.`

**Input:** `add Paymob so customers pay online`
**Response:** stop — `payments.gateway = none (owner's final decision)`. Offer: improve the manual wallet flow.
To proceed anyway the owner sends `unlock payments.gateway` and provides merchant keys + a sandbox to test.

**Input:** `In lib/workspace/i18n.ts add the English string for "space_full" and show it on the home screen`
**Receipt:** `NO REWRITE NEEDED`, then do it.
~~~~

**File: `.claude/skills/dske-business-rules/SKILL.md`**

<!-- FILE: .claude/skills/dske-business-rules/SKILL.md -->
~~~~markdown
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
~~~~

**File: `.claude/skills/dske-payments/SKILL.md`**

<!-- FILE: .claude/skills/dske-payments/SKILL.md -->
~~~~markdown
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
~~~~

**File: `.claude/skills/dske-i18n-rtl/SKILL.md`**

<!-- FILE: .claude/skills/dske-i18n-rtl/SKILL.md -->
~~~~markdown
---
name: dske-i18n-rtl
description: >-
  UI rules for Dske for you — Arabic-first copy with an English switch, RTL/LTR layout, the copper/ivory/navy brand
  tokens, one-hand portrait layout, accessibility, and confirmations that work on native and web. Use it for every
  screen, component, string, toast, error message, or style change, including "just add a button" or "translate
  this", and whenever a new tRPC error code needs a user-facing message.
---

# Arabic-first UI

Customers are Egyptian students and freelancers holding a phone in one hand at a café table. Arabic (Egyptian
register: «ابدأ سيشن», «وري الكود ده للموظف») is the product's voice; English is a full, equal translation.

## Strings
- Every visible string lives in the `{ ar, en }` dictionaries under `lib/workspace/copy/` (merged and exposed by
  `lib/workspace/i18n.ts` → `t(key, lang, vars)`; server error codes in `copy/errors.ts` → `errorText()`).
  Arabic is written first and is the source. In components use `useT()` from `components/dske`.
- Translate everything the user can see or hear: text, `placeholder`, `accessibilityLabel`, `accessibilityHint`,
  `title`, toasts, empty states, and server error codes. Map each tRPC error code (`outside_hours`, `space_full`,
  `cash_amount_mismatch`, …) to a `{ ar, en }` message; never show the raw code or an English stack message.
- Names typed by an admin (menu items, offers, customer names) are data: show them as typed, do not translate.
  Menu items carry their own `nameAr`/`nameEn`.
- Money: use the `EGP()` helper (`"60 ج"` / `"EGP 60"`); durations: `durationLabel()`. Keep Western digits unless
  the owner decides otherwise (lock it if they do).

## Direction
- `ar` → `rtl`, `en` → `ltr`; the choice is saved per device (AsyncStorage) and survives restarts.
- Apply direction at the screen container (`style={{ direction }}`) and use logical spacing (`marginStart`,
  `paddingEnd`, `start`/`end`) instead of left/right so one layout serves both directions.
- Icons that imply motion (back, next, chevrons) flip with direction; logos, QR codes, and numbers do not.
- Test both languages for every new screen: no leftover Arabic in English mode, no clipped text, no overlap of the
  header with the floating language/theme buttons.

## Component kit (`components/dske`)
Build screens from the kit instead of raw styles: `Screen` (direction, safe area, pull-to-refresh, sticky footer),
`Header`, `HeroCard` (navy gradient + copper glow), `Card`, `SectionTitle`, `Button` (copper with navy text),
`IconButton`, `Chip`, `Segmented`, `Stepper`, `Field`, `Badge`, `Notice`, `ConfirmSheet`, `QrCode`, `EmptyState`,
`useFlash`, `useNow`, `alpha()`. On web an `<input>` keeps an intrinsic width — `Field` sets `minWidth: 0`; keep it.

## Layout and touch
- Portrait, one hand: the main action sits low and large (≥ 44 pt tall, full width); secondary actions are smaller.
- Each screen leads to one decision. Home leads with «ابدأ سيشن»; the quick check-in QR is one tap away.
- Status uses colour + text, never colour alone: success green, warning amber, error red for alerts only.

## Brand tokens (`theme.config.js`)
navy `brand`/`foreground`, ivory `background`, copper `primary` (fills) with `primaryText` (copper text) and
`onPrimary` (text on copper), `surface`, `surfaceAlt`, `border`, `onBrand`/`onBrandMuted` (text on navy), and
`success`/`warning`/`error` with `*Soft` tints — each with a dark-mode pair. Every text pair is ≥ 4.5:1 in both modes.
Use the tokens (and `alpha(token, a)` for overlays); do not introduce new hex values. (`plan.md` mentions an orange `#F26B38`;
that is superseded by the copper brand in TODO §9 and the theme file.)

## Confirmations and feedback
- `Alert.alert` does nothing on web; never make it the only way to confirm. Use an in-app confirmation sheet/modal
  component that works on both, especially for destructive or money actions (end session, cancel booking, settle).
- Every press gives visible feedback (pressed state, spinner, disabled state while a mutation runs). Disable money
  buttons while a request is in flight so a double tap cannot send twice.
- Offline: show a clear red bar and never pretend a server action succeeded.

## Accessibility
`accessibilityRole` on every pressable, labels in the current language, state via `accessibilityState`
(`disabled`, `selected`), images with a label or marked decorative, contrast at least 4.5:1 for body text.
~~~~

**File: `.claude/skills/dske-schema-migrate/SKILL.md`**

<!-- FILE: .claude/skills/dske-schema-migrate/SKILL.md -->
~~~~markdown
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
~~~~

**File: `.claude/skills/dske-verify-release/SKILL.md`**

<!-- FILE: .claude/skills/dske-verify-release/SKILL.md -->
~~~~markdown
---
name: dske-verify-release
description: >-
  How to prove a Dske for you slice works and how to ship it honestly — checks to run, running the API (3000) and
  Metro (8081), phone preview, icons and app config, EAS builds, and the release report. Use it at the end of every
  slice, before saying anything is "done", "working", "ready", or "deployed", and for any build, APK, iOS, TestFlight,
  store, icon, splash, or app.config request.
---

# Verify and release

"It compiles" is not "it works", and "the build started" is not "the app is ready". The owner makes business
decisions from what you report, so every claim must point at something that ran.

## After every slice
1. `pnpm gate` — one command for `pnpm check`, `pnpm lint`, `pnpm test`, the MCP self-test and `dske_audit` (exit 1 on any
   failure or P0). With `TEST_DATABASE_URL=mysql://…/xxx_test` it also runs the integration suites.
2. `dske_audit` — compare with the previous run; a new P0 blocks the slice, a new P1 needs a TODO line.
3. Run the flow you changed:
   - API: `PORT=3000 NODE_ENV=development tsx watch server/_core/index.ts` as its own managed process.
   - Metro: `EXPO_PORT=8081 npx expo start --web --port 8081` as its own managed process.
   - Do not leave `pnpm dev` (both at once via concurrently) running as a resident process.
   - Exercise the screen in a phone-sized viewport in both Arabic and English; for camera/QR, say that a real device
     permission prompt was not tested unless it was.
4. Update the slice's line in `TODO.md`: done / partially done (what is left and why) / blocked (by what input).

## Report format (use it verbatim)
```
Slice: S<n> — <name>
Changed: <files>
Ran: pnpm check ✅ | pnpm test ✅ (N passed) | pnpm lint ✅ | dske_audit P0=0 P1=n P2=n
Tried in app: <flow, language(s), viewport> — or "not run: <reason>"
Not done / blocked: <items with the missing input>
```

## App identity and assets
- Never change the Expo slug, scheme, iOS `bundleIdentifier`, or Android `package` from `app.config.ts`.
- Six icons in `assets/images/`: `icon.png`, `splash-icon.png`, `favicon.png`, `android-icon-foreground.png`,
  `android-icon-background.png`, `android-icon-monochrome.png`. No rounded corners baked into the image (the OS masks
  them). The React template logos (`react-logo*.png`, `partial-react-logo.png`) can go once a grep shows no use.
- `logoUrl` must be a valid HTTPS URL or absent.

## Builds and stores
- APK/AAB/iOS readiness is claimed only after a build finishes successfully in the EAS/Expo dashboard; quote the
  build id and the artifact link the user can open.
- Builds need `EXPO_TOKEN` and the project's EAS id from the user; ask for them through the environment, never in
  chat. `eas build` asks for permission; `eas submit` and auto-submit are blocked — publishing is the owner's action.
- Before the first production build: `pnpm db:push` applied and reported, OAuth sign-in tried end to end, payment
  slices S1 finished with 0 P0 in `dske_audit`.

## Web routes
If indexable/previewable web routes are added, list them in `manus-routes.json`. Native Expo routes are not turned
into a fake SPA.
~~~~

---

## 6. MCP server `dske-ops`

Read-only by design: no database, no network, no secrets — so it is safe to allow without prompts. Missing or
malformed `decisions.md` makes every tool return an error instead of guessing (fail closed).

| Tool | Input | Returns | Use it |
|---|---|---|---|
| `dske_quote` | space, customerType, minutes, alreadyChargedToday?, prepaidMinutes?, hasDayPass? | billed minutes, amount, rule, day-pass price | before showing/changing/testing any price |
| `dske_hours` | at? (ISO) | open?, today's hours, next opening, Arabic status line, `outside_hours` | any hours logic or test |
| `dske_checkin_code` | make\|verify, value | `WS1.<id>.<checksum>` / valid + id | QR check-in |
| `dske_decisions` | prefix? | locked decisions | before touching money, hours, roles, release |
| `dske_audit` | root?, only? | findings P0/P1/P2 with file:line, message, fix | before and after payment/session/pricing/role changes |
| prompt `promptmaster` | request | the PromptMaster instruction with current locks | clients without hooks |

Audit rules: `SEC-HARDCODED-SECRET`, `PAY-CLIENT-TOTAL`, `PAY-WEAK-TOKEN`, `PAY-WALLET-CLIENT-AMOUNT`,
`PAY-CONFIRM-NO-AMOUNT`, `PAY-NO-TRANSACTION`, `AUTH-PUBLIC-CHECKOUT`, `PRICE-HARDCODED-TYPE`, `PRICE-DRIFT`,
`ORDER-UNKNOWN-ITEM-ZERO`, `SESSION-NO-GUARDS`, `REF-RUNTIME-IMPORT`, `GATEWAY-LOCKED-OFF`,
`ROLE-ADMIN-EXCLUDES-OWNER`, `DATA-EMAIL-AS-PHONE`, `UI-ALERT-ONLY`, `PNPM-IGNORED-FIELD`. It skips `node_modules`,
`reference/`, `.claude/`, build output, and files over 512 KB.

**File: `.claude/mcp/dske-ops/package.json`**

<!-- FILE: .claude/mcp/dske-ops/package.json -->
~~~~json
{
  "name": "dske-ops-mcp",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "Read-only MCP server for Dske for you: prices, hours, QR codes, locked decisions, code audit.",
  "main": "server.mjs",
  "scripts": {
    "start": "node server.mjs",
    "selftest": "node selftest.mjs"
  },
  "engines": {
    "node": ">=20"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "1.32.2",
    "zod": "4.6.7"
  }
}
~~~~

**File: `.claude/mcp/dske-ops/server.mjs`**

<!-- FILE: .claude/mcp/dske-ops/server.mjs -->
~~~~js
#!/usr/bin/env node
// dske-ops — read-only MCP server for the "Dske for you" project.
// Every number it returns comes from .claude/dske/decisions.md (single source of truth).
// It never touches the database, the network, or secrets. If decisions.md is missing it fails closed.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.DSKE_PROJECT_ROOT || path.join(HERE, "..", "..", ".."));
const DECISIONS = path.join(ROOT, ".claude", "dske", "decisions.md");

// ---------- decisions ----------
export function loadDecisions(file = DECISIONS) {
  if (!fs.existsSync(file)) throw new Error(`decisions_missing: ${file} — restore it from DSKE_MASTER.md`);
  const map = new Map();
  for (const line of fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n")) {
    const m = /^- ([a-z][a-z0-9_.-]*) = (.+)$/.exec(line.trim());
    if (m) map.set(m[1], m[2].trim());
  }
  return map;
}

export function pricingRules(d) {
  const rules = [];
  for (const [key, value] of d) {
    const m = /^price\.([a-z0-9_]+)\.(student|non_student|any)$/.exec(key);
    if (!m) continue;
    const v = /^(\d+|-)\/(\d+|-)/.exec(value);
    if (!v) throw new Error(`bad_price_lock: ${key} = ${value} (expected hourly/cap)`);
    rules.push({
      spaceCode: m[1],
      customerType: m[2] === "any" ? null : m[2],
      hourlyRate: v[1] === "-" ? null : Number(v[1]),
      dayCap: v[2] === "-" ? null : Number(v[2]),
    });
  }
  if (!rules.length) throw new Error("no_price_locks in decisions.md");
  return rules;
}

// ---------- pricing (mirror of lib/workspace/pricing.ts; the server stays the authority) ----------
export const roundMinutes = (minutes, inc = 15) => (minutes > 0 ? Math.ceil(minutes / inc) * inc : 0);
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function findRule(rules, space, type) {
  const rule = rules.find((r) => r.spaceCode === space && r.customerType === type) ?? rules.find((r) => r.spaceCode === space && r.customerType === null);
  if (!rule) throw new Error(`no_pricing_rule:${space}`);
  return rule;
}

export function priceFor(rules, space, type, minutes, alreadyChargedToday = 0) {
  const rule = findRule(rules, space, type);
  if (rule.hourlyRate == null) throw new Error(`no_hourly_rate:${space}`);
  let amount = (rule.hourlyRate * minutes) / 60;
  if (rule.dayCap != null) amount = Math.min(amount, Math.max(rule.dayCap - alreadyChargedToday, 0));
  return round2(amount);
}

export function quote(d, input) {
  const rules = pricingRules(d);
  const inc = Number(d.get("billing.round_minutes") ?? 15);
  const rule = findRule(rules, input.spaceCode, input.customerType);
  const billedMinutes = roundMinutes(input.minutes, inc);
  const remainder = Math.max(billedMinutes - (input.prepaidMinutes ?? 0), 0);
  const amount = input.hasDayPass || remainder === 0 ? 0 : priceFor(rules, input.spaceCode, input.customerType, remainder, input.alreadyChargedToday ?? 0);
  return { currency: "EGP", billedMinutes, amount, rule, dayPassPrice: rule.dayCap, note: "Display mirror only; the API recomputes the charged amount." };
}

// ---------- hours (Africa/Cairo wall clock) ----------
const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function hoursTable(d) {
  return DOW.map((name, dow) => {
    const raw = d.get(`hours.${name}`) ?? d.get("hours.default");
    if (!raw) throw new Error("hours_missing: add hours.default to decisions.md");
    if (raw === "closed") return { dow, opens: null, closes: null };
    const m = /^(\d\d:\d\d)-(\d\d:\d\d)$/.exec(raw);
    if (!m) throw new Error(`bad_hours_lock: hours.${name} = ${raw}`);
    return { dow, opens: m[1], closes: m[2] };
  });
}

function wallClock(date, tz) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (t) => f.find((p) => p.type === t)?.value ?? "";
  return { dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function isOpen(table, tz, at) {
  const { dow, minutes } = wallClock(at, tz);
  const h = table[dow];
  return !!h?.opens && minutes >= toMin(h.opens) && minutes < toMin(h.closes);
}

export function hoursStatus(d, at = new Date()) {
  const tz = d.get("hours.timezone") ?? "Africa/Cairo";
  const table = hoursTable(d);
  const open = isOpen(table, tz, at);
  const { dow } = wallClock(at, tz);
  let next = null;
  for (let m = 1; !open && m <= 8 * 24 * 60; m++) {
    const t = new Date(at.getTime() + m * 60000);
    if (isOpen(table, tz, t)) { const w = wallClock(t, tz); next = { at: t.toISOString(), dayAr: DAY_AR[w.dow], opens: table[w.dow].opens }; break; }
  }
  const today = table[dow];
  const statusAr = open ? `مفتوح لحد ${today.closes}` : next ? `مقفول — بنفتح ${next.dayAr} ${next.opens}` : "مقفول";
  return { timezone: tz, at: at.toISOString(), isOpen: open, today, nextOpening: next, statusAr, refusalCode: open ? null : "outside_hours" };
}

// ---------- QR check-in code WS1.<id>.<checksum> (integrity check, not a secret) ----------
const checksum = (id) => createHash("sha256").update(`ws1:${id}`, "utf8").digest("hex").slice(0, 6);
export function checkinCode(action, value) {
  if (action === "make") {
    if (!/^[0-9a-zA-Z-]{1,64}$/.test(value)) throw new Error("invalid_id: 1-64 chars of [0-9a-zA-Z-]");
    return { code: `WS1.${value}.${checksum(value)}` };
  }
  const m = /^WS1\.([0-9a-zA-Z-]{1,64})\.([0-9a-f]{6})$/.exec(value.trim());
  const valid = !!m && checksum(m[1]) === m[2];
  return { valid, id: valid ? m[1] : null, reminder: "A valid checksum only proves the code is well-formed. Staff must still resolve it through a staff-only procedure." };
}

// ---------- audit: static checks for the defect classes recorded in DSKE_MASTER.md §9 ----------
const SKIP = new Set(["node_modules", ".git", ".expo", "dist", "build", "out", "ios", "android", "reference", ".claude", "coverage"]);
const EXT = /\.(ts|tsx|js|mjs|cjs|json)$/;
const isServer = (f) => /(^|\/)server\//.test(f);
const isRouters = (f) => /(^|\/)server\/routers\.ts$/.test(f);
const isUi = (f) => /(^|\/)(app|components)\//.test(f);
const isAppCode = (f) => /(^|\/)(app|components|lib|server|shared|hooks)\//.test(f);

export const LINE_RULES = [
  { id: "SEC-HARDCODED-SECRET", sev: "P0", when: isAppCode, test: (l) => /(sk_live_|sk_test_|sk-ant-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(PAYMOB|RESEND|RADIUS)_[A-Z_]*(KEY|SECRET)\s*[:=]\s*["'][^"']{8,})/.test(l), msg: "Secret-looking literal in source.", fix: "Move it to the environment / secret store and rotate it." },
  { id: "PAY-CLIENT-TOTAL", sev: "P0", when: isRouters, test: (l) => /createCashCheckout\s*:/.test(l) && /total\s*:\s*z\.number\(/.test(l), msg: "Cash checkout total and line amounts come from the client.", fix: "Accept item codes/quantities only; price every line on the server from the catalog and locked prices." },
  { id: "PAY-WEAK-TOKEN", sev: "P0", when: isServer, test: (l) => /Math\.random\(/.test(l) && /(barcode|token|checkout|qr|code)/i.test(l), msg: "Payment barcode/token built from Math.random (guessable, stored in plain text).", fix: "randomUUID() id + randomBytes(32) token; store only its sha256; compare with timingSafeEqual; 10-minute TTL." },
  { id: "PAY-WALLET-CLIENT-AMOUNT", sev: "P0", when: isRouters, test: (l) => /submitWalletTransfer\s*:/.test(l) && /amount\s*:\s*z\.number\(/.test(l), msg: "Wallet transfer amount comes from the client and is not tied to a pending payment.", fix: "Take paymentId; read the amount from that pending payment owned by ctx.user." },
  { id: "PAY-CONFIRM-NO-AMOUNT", sev: "P0", when: isRouters, test: (l) => /confirmWalletPayment\s*:/.test(l) && !/receivedAmount/.test(l), msg: "Staff approve a wallet transfer without typing the received amount.", fix: "Require receivedAmount === payment.amount, mark reference used, insert an owner alert — in one transaction." },
  { id: "AUTH-PUBLIC-CHECKOUT", sev: "P1", when: isRouters, test: (l) => /\b(create|createCashCheckout|createCheckout)\s*:\s*publicProcedure/.test(l), msg: "Checkout creation is public; the fail-closed payment lock requires an authenticated server user.", fix: "Use protectedProcedure and bind the checkout to ctx.user.id." },
  { id: "PRICE-HARDCODED-TYPE", sev: "P1", when: isServer, test: (l) => /(liveEstimate|priceFor|dayPassPrice)\([^)]*["'](student|non_student)["']/.test(l), msg: "Server pricing hardcodes the customer type.", fix: "Use the customer's verified type; default to non_student until verified." },
  { id: "ORDER-UNKNOWN-ITEM-ZERO", sev: "P1", when: isServer, test: (l) => /\?\.price\s*\?\?\s*0/.test(l), msg: "Unknown menu items are silently priced at 0.", fix: "Reject unknown or inactive item codes with BAD_REQUEST; price from the DB menu table." },
  { id: "REF-RUNTIME-IMPORT", sev: "P1", when: isAppCode, test: (l) => /(from\s+|require\()\s*["'][^"']*reference\/legacy-source/.test(l), msg: "Runtime import from reference/legacy-source.", fix: "Port the logic into lib/ or shared/; reference stays audit-only." },
  { id: "GATEWAY-LOCKED-OFF", sev: "P1", when: isAppCode, test: (l) => /paymob|fawry|stripe\.com|checkout\.stripe/i.test(l), msg: "Online gateway code while payments.gateway = none.", fix: "Remove it, or get the owner to unlock payments.gateway first." },
  { id: "ROLE-ADMIN-EXCLUDES-OWNER", sev: "P2", when: isServer, test: (l) => /role\s*!==\s*["']admin["']/.test(l), msg: "adminProcedure rejects the owner.", fix: "Allow ['admin', 'owner']." },
  { id: "DATA-EMAIL-AS-PHONE", sev: "P2", when: isServer, test: (l) => /phone\s*:\s*[\w.]*\.email\b/.test(l), msg: "Reception sees an email address labelled as phone.", fix: "Store the phone on the customer profile and return it explicitly." },
  { id: "UI-ALERT-ONLY", sev: "P2", when: isUi, test: (l) => /Alert\.alert\(/.test(l), msg: "Alert.alert does nothing on web.", fix: "Use an in-app confirmation sheet that works on native and web." },
];

const FILE_RULES = [
  {
    id: "PAY-NO-TRANSACTION", sev: "P0",
    check(file, text) {
      const out = [];
      for (const fn of ["confirmCashCheckout", "confirmWalletPayment", "settleCashCheckout", "closeWorkspaceSession"]) {
        const start = text.search(new RegExp(`export async function ${fn}\\b`));
        if (start < 0) continue;
        const next = text.slice(start + 10).search(/\nexport /);
        const body = text.slice(start, next < 0 ? undefined : start + 10 + next);
        const writes = (body.match(/db\.(update|insert)\(/g) || []).length;
        if (writes >= 2 && !/\.transaction\(/.test(body)) out.push({ line: lineOf(text, start), snippet: `${fn}: ${writes} writes, no transaction`, msg: "Multi-step money write without a transaction (partial state on failure).", fix: "Wrap the writes in db.transaction(async (tx) => …) and use conditional updates." });
      }
      return out;
    },
  },
  {
    id: "SESSION-NO-GUARDS", sev: "P1",
    check(file, text) {
      const start = text.search(/export async function openWorkspaceSession\b/);
      if (start < 0 || (/outside_hours/.test(text) && /space_full/.test(text))) return [];
      return [{ line: lineOf(text, start), snippet: "openWorkspaceSession", msg: "Opening a session checks neither business hours (outside_hours) nor capacity (space_full).", fix: "Check hours (admin/owner override), then capacity under a per-space lock, then insert — in one transaction." }];
    },
  },
  {
    id: "PNPM-IGNORED-FIELD", sev: "P2",
    check(file, text) {
      if (!/(^|\/)package\.json$/.test(file) || /node_modules/.test(file)) return [];
      const i = text.search(/"pnpm"\s*:\s*\{[^}]*onlyBuiltDependencies/);
      // pnpm 9 reads the package.json "pnpm" field; pnpm >= 10 ignores it. Only flag when the pinned pnpm is >= 10 (or unpinned).
      const pinned = /"packageManager"\s*:\s*"pnpm@(\d+)\./.exec(text);
      if (i < 0 || (pinned && Number(pinned[1]) < 10)) return [];
      return [{ line: lineOf(text, i), snippet: '"pnpm": { "onlyBuiltDependencies": … }', msg: "pnpm >= 10 ignores the package.json \"pnpm\" field, so build scripts for these packages may not run.", fix: "Move onlyBuiltDependencies to pnpm-workspace.yaml (pnpm >= 10), or pin pnpm 9 in packageManager." }];
    },
  },
  {
    id: "PRICE-DRIFT", sev: "P1",
    check(file, text, ctx) {
      const out = [];
      const re = /\{\s*spaceCode:\s*["'](\w+)["'],\s*customerType:\s*(?:["'](\w+)["']|null),\s*hourlyRate:\s*(\d+|null),\s*dayCap:\s*(\d+|null)\s*\}/g;
      for (let m; (m = re.exec(text)); ) {
        const lock = ctx.rules.find((r) => r.spaceCode === m[1] && r.customerType === (m[2] ?? null));
        const code = { hourlyRate: m[3] === "null" ? null : Number(m[3]), dayCap: m[4] === "null" ? null : Number(m[4]) };
        if (!lock) out.push({ line: lineOf(text, m.index), snippet: m[0], msg: `No locked price for ${m[1]}/${m[2] ?? "any"}.`, fix: "Add the price lock or remove the rule." });
        else if (lock.hourlyRate !== code.hourlyRate || lock.dayCap !== code.dayCap) out.push({ line: lineOf(text, m.index), snippet: m[0], msg: `Code says ${code.hourlyRate}/${code.dayCap ?? "-"}, lock says ${lock.hourlyRate}/${lock.dayCap ?? "-"}.`, fix: "Make the code match decisions.md (or lock the new price first)." });
      }
      return out;
    },
  },
];

function lineOf(text, index) { return text.slice(0, index).split("\n").length; }

function walk(dir, rel, files) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (files.length >= 3000) return;
    if (entry.isDirectory()) { if (!SKIP.has(entry.name)) walk(path.join(dir, entry.name), path.posix.join(rel, entry.name), files); }
    else if (EXT.test(entry.name) && fs.statSync(path.join(dir, entry.name)).size <= 512 * 1024) files.push(path.posix.join(rel, entry.name));
  }
}

export function audit(d, root = ROOT, only = []) {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error(`not_a_directory: ${root}`);
  const ctx = { rules: pricingRules(d) };
  const files = [];
  walk(root, "", files);
  const findings = [];
  const want = (id) => !only.length || only.includes(id);
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n");
    text.split("\n").forEach((l, i) => {
      for (const r of LINE_RULES) if (want(r.id) && r.when(f) && r.test(l)) findings.push({ rule: r.id, severity: r.sev, file: f, line: i + 1, snippet: l.trim().slice(0, 160), message: r.msg, fix: r.fix });
    });
    for (const r of FILE_RULES) if (want(r.id)) for (const hit of r.check(f, text, ctx)) findings.push({ rule: r.id, severity: r.sev, file: f, line: hit.line, snippet: hit.snippet.slice(0, 160), message: hit.msg, fix: hit.fix });
  }
  findings.sort((a, b) => a.severity.localeCompare(b.severity) || a.file.localeCompare(b.file) || a.line - b.line);
  const summary = { P0: 0, P1: 0, P2: 0 };
  for (const x of findings) summary[x.severity]++;
  return { root, scannedFiles: files.length, summary, findings };
}

// ---------- MCP wiring ----------
const json = (value) => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
const safely = (fn) => async (args) => {
  try { return json(await fn(args)); }
  catch (e) { return { isError: true, content: [{ type: "text", text: String(e?.message ?? e) }] }; }
};
const RO = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

export function buildServer() {
  const server = new McpServer({ name: "dske-ops", version: "1.0.0" });

  server.registerTool("dske_quote", {
    title: "Quote a workspace price",
    description: "Price a session from the locked prices in decisions.md (15-minute rounding, day cap, day pass, prepaid minutes). Use before showing, changing, or testing any price.",
    inputSchema: {
      spaceCode: z.string().describe("floor1 | floor2 | room_small | room_medium | room_large"),
      customerType: z.enum(["student", "non_student"]),
      minutes: z.number().min(0).max(24 * 60),
      alreadyChargedToday: z.number().min(0).default(0),
      prepaidMinutes: z.number().min(0).default(0),
      hasDayPass: z.boolean().default(false),
    },
    annotations: RO,
  }, safely((a) => quote(loadDecisions(), a)));

  server.registerTool("dske_hours", {
    title: "Business hours (Cairo)",
    description: "Is the space open at a moment (default now), today's hours, next opening, and the Arabic status line. Use for any hours / outside_hours logic or test.",
    inputSchema: { at: z.string().datetime({ offset: true }).optional().describe("ISO 8601 timestamp; default now") },
    annotations: RO,
  }, safely((a) => hoursStatus(loadDecisions(), a.at ? new Date(a.at) : new Date())));

  server.registerTool("dske_checkin_code", {
    title: "QR check-in code",
    description: "Make or verify a WS1.<id>.<checksum> check-in code (same algorithm as the legacy SQL app.checkin_checksum).",
    inputSchema: { action: z.enum(["make", "verify"]), value: z.string().min(1).max(100) },
    annotations: RO,
  }, safely((a) => checkinCode(a.action, a.value)));

  server.registerTool("dske_decisions", {
    title: "Locked decisions",
    description: "Read the locked project decisions (all, or keys starting with a prefix such as 'payments' or 'price'). Check before any change that touches money, hours, roles, integrations, or release.",
    inputSchema: { prefix: z.string().max(64).optional() },
    annotations: RO,
  }, safely((a) => {
    const d = loadDecisions();
    return { file: DECISIONS, decisions: Object.fromEntries([...d].filter(([k]) => !a.prefix || k.startsWith(a.prefix))) };
  }));

  server.registerTool("dske_audit", {
    title: "Audit the codebase",
    description: "Static scan of app/, components/, lib/, server/, shared/ for the project's known defect classes (client-trusted totals, weak payment tokens, missing transactions, missing hours/capacity guards, price drift from the locks, secrets, Alert.alert-only confirms). Run before and after any payment, session, pricing, or role change.",
    inputSchema: {
      root: z.string().optional().describe("Project root to scan; default is this project"),
      only: z.array(z.string()).default([]).describe("Limit to these rule ids"),
    },
    annotations: RO,
  }, safely((a) => audit(loadDecisions(), a.root ? path.resolve(a.root) : ROOT, a.only)));

  server.registerPrompt("promptmaster", {
    title: "PromptMaster rewrite",
    description: "Rewrite a raw request into a concrete, lock-checked task for this project before executing it.",
    argsSchema: { request: z.string().describe("The raw request") },
  }, ({ request }) => {
    let locks = "";
    try { locks = [...loadDecisions()].map(([k, v]) => `- ${k} = ${v}`).join("\n"); }
    catch (e) { locks = `UNAVAILABLE (${e.message}) — stop and restore decisions.md before acting.`; }
    return { messages: [{ role: "user", content: { type: "text", text: [
      "Apply the dske-promptmaster skill to this request.",
      "1. Rewrite it: deliverable, files, constraints, done-condition (commands that must pass), stop-condition.",
      "2. Name every waste pattern it triggers.",
      "3. Check it against the locks below; if it contradicts one, stop and show the conflict.",
      "4. Print a receipt of at most 5 lines, then execute the rewritten task.",
      "", "Locks:", locks, "", "Raw request:", request,
    ].join("\n") } }] };
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildServer().connect(new StdioServerTransport());
}
~~~~

**File: `.claude/mcp/dske-ops/selftest.mjs`**

<!-- FILE: .claude/mcp/dske-ops/selftest.mjs -->
~~~~js
#!/usr/bin/env node
// Self-test: starts server.mjs over stdio as a real MCP client and checks known answers.
// Run: node .claude/mcp/dske-ops/selftest.mjs   (exit code 0 = all checks passed)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const client = new Client({ name: "dske-selftest", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, "server.mjs")], stderr: "inherit" }));

let failed = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`); if (!ok) failed++; };
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) throw new Error(`${name}: ${r.content[0].text}`);
  return JSON.parse(r.content[0].text);
};

const tools = (await client.listTools()).tools.map((t) => t.name).sort();
check("lists 5 tools", tools.join() === "dske_audit,dske_checkin_code,dske_decisions,dske_hours,dske_quote", tools.join());
check("tools are read-only", (await client.listTools()).tools.every((t) => t.annotations?.readOnlyHint === true));

let q = await call("dske_quote", { spaceCode: "floor1", customerType: "student", minutes: 60 });
check("floor1 student 60 min = 15 EGP", q.amount === 15, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "floor1", customerType: "student", minutes: 600 });
check("floor1 student capped at 60 EGP", q.amount === 60, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "floor2", customerType: "non_student", minutes: 61 });
check("61 min bills 75 min = 31.25 EGP", q.billedMinutes === 75 && q.amount === 31.25, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "floor2", customerType: "student", minutes: 200, hasDayPass: true });
check("day pass covers the session", q.amount === 0 && q.dayPassPrice === 80, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "room_large", customerType: "non_student", minutes: 90 });
check("room_large 90 min = 270 EGP, no cap", q.amount === 270 && q.dayPassPrice === null, JSON.stringify(q));

let h = await call("dske_hours", { at: "2026-11-27T10:00:00Z" });
check("Friday 12:00 Cairo is closed, opens 16:00", h.isOpen === false && h.nextOpening?.opens === "16:00" && h.refusalCode === "outside_hours", JSON.stringify(h));
h = await call("dske_hours", { at: "2026-11-27T15:00:00Z" });
check("Friday 17:00 Cairo is open", h.isOpen === true, JSON.stringify(h));
h = await call("dske_hours", { at: "2026-11-28T06:00:00Z" });
check("Saturday 08:00 Cairo is closed, opens 08:30", h.isOpen === false && h.nextOpening?.opens === "08:30", JSON.stringify(h));

const made = await call("dske_checkin_code", { action: "make", value: "cust-42" });
const good = await call("dske_checkin_code", { action: "verify", value: made.code });
const bad = await call("dske_checkin_code", { action: "verify", value: made.code.replace(/.$/, (c) => (c === "0" ? "1" : "0")) });
check("check-in code round-trips and rejects tampering", good.valid && good.id === "cust-42" && !bad.valid, JSON.stringify({ made, good, bad }));

const dec = await call("dske_decisions", { prefix: "payments" });
check("payment gateway is locked off", /^none/.test(dec.decisions["payments.gateway"] ?? ""), JSON.stringify(dec));

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "dske-audit-"));
try {
  fs.mkdirSync(path.join(fixture, "server"));
  fs.writeFileSync(path.join(fixture, "server", "routers.ts"), "createCashCheckout: protectedProcedure.input(z.object({ total: z.number().positive() }))\n");
  fs.mkdirSync(path.join(fixture, "lib"));
  fs.writeFileSync(path.join(fixture, "lib", "data.ts"), '{ spaceCode: "floor1", customerType: "student", hourlyRate: 15, dayCap: 70 }\n');
  const a = await call("dske_audit", { root: fixture });
  const ids = a.findings.map((f) => f.rule);
  check("audit catches client-trusted total", ids.includes("PAY-CLIENT-TOTAL"), JSON.stringify(ids));
  check("audit catches price drift (cap 70 vs lock 60)", ids.includes("PRICE-DRIFT"), JSON.stringify(ids));
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}

const prompts = (await client.listPrompts()).prompts.map((p) => p.name);
check("promptmaster prompt is exposed", prompts.includes("promptmaster"), prompts.join());
const pm = await client.getPrompt({ name: "promptmaster", arguments: { request: "add Paymob" } });
check("promptmaster prompt carries the locks", /payments\.gateway = none/.test(pm.messages[0].content.text));

await client.close();
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
~~~~

**File: `.claude/mcp/dske-ops/audit-cli.mjs`**

<!-- FILE: .claude/mcp/dske-ops/audit-cli.mjs -->
~~~~js
#!/usr/bin/env node
// Runs the dske_audit MCP tool on a project root as a real MCP client, prints the findings, and exits 1 on any P0.
// Run: node .claude/mcp/dske-ops/audit-cli.mjs [root]   (default root: the project that holds .claude/)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] ?? path.join(here, "..", "..", ".."));
const client = new Client({ name: "dske-audit-cli", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, "server.mjs")], stderr: "inherit" }));
try {
  const r = await client.callTool({ name: "dske_audit", arguments: { root } });
  if (r.isError) throw new Error(r.content[0].text);
  const report = JSON.parse(r.content[0].text);
  for (const f of report.findings) console.log(`${f.severity} ${f.rule} ${f.file}:${f.line}  ${f.message}`);
  console.log(`dske_audit: scanned ${report.scannedFiles} files · P0=${report.summary.P0} P1=${report.summary.P1} P2=${report.summary.P2}`);
  process.exitCode = report.summary.P0 > 0 ? 1 : 0;
} finally {
  await client.close();
}
~~~~

---

## 7. Connectors

| Connector | Purpose | Status | What it needs |
|---|---|---|---|
| **dske-ops** (local MCP, this file) | prices, hours, QR, locks, audit | **Ready** | Node ≥ 20 + step 2 of §1 |
| **GitHub** | version control, PRs, CI | **Needs a repo** — the project code is in zips; no GitHub repository for it exists yet | Create a private repo (e.g. `dske-for-you`), push the canonical line (S0), then connect it to Claude (claude.ai → Settings → Connectors / the GitHub app) |
| **MySQL (read-only)** | ops questions: pending checkouts, today's revenue | **Not enabled** | A read-only DB user + `DATABASE_URL` in the environment. Add only after S1 (payments) is green |
| **Expo / EAS** | Android/iOS builds | **Not enabled** | `EXPO_TOKEN` + EAS project id in the environment; publishing stays manual (`release.auto_publish = off`) |
| **Paymob / gateways** | online payment | **Locked off** | Owner decision; would need `unlock payments.gateway`, merchant keys, webhook, sandbox test |
| **Telegram / Email alerts** | owner notifications | **Locked off** | Owner decides the channel + secrets + verification path (`integrations.*`). Owner alerts stay in-app until then |

Project MCP registration (Claude Code reads `.mcp.json` from the project root and asks once before starting it):

**File: `.mcp.json`**

<!-- FILE: .mcp.json -->
~~~~json
{
  "mcpServers": {
    "dske-ops": {
      "type": "stdio",
      "command": "node",
      "args": [".claude/mcp/dske-ops/server.mjs"]
    }
  }
}
~~~~

Permissions and hook wiring. `deny` keeps `.env*`, `secrets/`, and the read-only `reference/` tree out of reach;
`ask` puts a human in front of pushes, DB migrations, installs, and builds; `allow` removes prompts for the safe
checks and the read-only MCP server.

**File: `.claude/settings.json`**

<!-- FILE: .claude/settings.json -->
~~~~json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Edit(./.env)",
      "Edit(./.env.*)",
      "Write(./.env)",
      "Write(./.env.*)",
      "Read(./secrets/**)",
      "Edit(./reference/**)",
      "Write(./reference/**)"
    ],
    "ask": [
      "Bash(git push:*)",
      "Bash(pnpm db:push:*)",
      "Bash(eas build:*)",
      "Bash(pnpm install:*)",
      "Bash(pnpm add:*)"
    ],
    "allow": [
      "Bash(pnpm check)",
      "Bash(pnpm test)",
      "Bash(pnpm lint)",
      "Bash(git status)",
      "Bash(git diff:*)",
      "Bash(git log:*)",
      "mcp__dske-ops"
    ]
  },
  "enabledMcpjsonServers": ["dske-ops"],
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/promptmaster.mjs\"", "timeout": 10 }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/guard-bash.mjs\"", "timeout": 10 }
        ]
      }
    ]
  }
}
~~~~

---

## 8. Hooks & guardrails

`promptmaster.mjs` (UserPromptSubmit) — the automatic Prompt Master. Exit 2 (prompt erased) when a secret is
pasted; otherwise prints the locks and signals that Claude Code adds to the context.

**File: `.claude/hooks/promptmaster.mjs`**

<!-- FILE: .claude/hooks/promptmaster.mjs -->
~~~~js
#!/usr/bin/env node
// UserPromptSubmit hook — runs PromptMaster automatically on every request.
// 1) Applies `lock: key = value` / `unlock key` when it is the first line of the prompt.
// 2) Blocks prompts that contain a secret (exit 2: the prompt is erased and never reaches the model).
// 3) Prints the locked decisions + the waste/lock signals it found; Claude Code adds stdout to the context.
import fs from "node:fs";
import path from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const file = path.join(root, ".claude", "dske", "decisions.md");

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
let prompt;
try { prompt = String(JSON.parse(raw).prompt ?? ""); }
catch (e) { console.error(`promptmaster hook: unreadable hook input (${e.message})`); process.exit(1); }

if (/(sk-ant-[A-Za-z0-9_-]{10,}|sk_live_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{30,})/.test(prompt)) {
  console.error("Blocked: this prompt contains what looks like a secret. Remove it and keep secrets in the environment/secret store (safety.secrets).");
  process.exit(2);
}

if (!fs.existsSync(file)) {
  console.log(`[DSKE PromptMaster] WARNING: ${file} is missing, so no decision is enforced. Restore it from DSKE_MASTER.md before changing money, hours, roles, or releases.`);
  process.exit(0);
}

const notes = [];
const first = prompt.split(/\r?\n/, 1)[0].trim();
const lock = /^lock:\s*([a-z][a-z0-9_.-]{0,63})\s*=\s*(.{1,200})$/i.exec(first);
const unlock = /^unlock\s+([a-z][a-z0-9_.-]{0,63})\s*$/i.exec(first);
if (lock || unlock) {
  const key = (lock ?? unlock)[1].toLowerCase();
  const lines = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => l.startsWith(`- ${key} = `));
  if (lock) {
    const entry = `- ${key} = ${lock[2].trim()}`;
    if (at >= 0) lines[at] = entry;
    else { if (!lines.includes("## locked")) lines.push("", "## locked"); lines.splice(lines.indexOf("## locked") + 1, 0, entry); }
    notes.push(`LOCK APPLIED: ${key} = ${lock[2].trim()}`);
  } else if (at >= 0) { lines.splice(at, 1); notes.push(`UNLOCKED: ${key}`); }
  else notes.push(`UNLOCK IGNORED: no decision named ${key}`);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, lines.join("\n"));
  fs.renameSync(tmp, file);
}

const decisions = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n").filter((l) => /^- [a-z]/.test(l));
const p = prompt.toLowerCase();
const SIGNALS = [
  [/paymob|fawry|stripe|payment gateway|بوابة (دفع|الدفع)|دفع (إلكتروني|اونلاين|أونلاين)/i, "LOCK CONFLICT payments.gateway = none — surface the conflict; do not add a gateway unless the user unlocks it."],
  [/from scratch|start over|rewrite (the )?(whole|entire)|من الصفر|من جديد/i, "LOCK CONFLICT product.build_mode = incremental — propose the smallest slice instead of recreating the project."],
  [/telegram|تيليجرام|تليجرام/i, "LOCK CHECK integrations.telegram = off — needs owner secrets, route and verification first."],
  [/(publish|release|upload|submit).{0,40}(play store|app store|testflight|google play)|eas submit|apk|aab|ارفع|انشر/i, "LOCK CHECK release.* — no build/publish claims without a real successful build; auto publish is off."],
  [/(price|سعر|أسعار|اسعار|تسعير)/i, "Prices are locked in decisions.md (price.*). Call dske_quote; change a price only through `lock: price.<space>.<type> = hourly/cap`."],
  [/(hours|مواعيد|ساعات العمل|الجمعة)/i, "Hours are locked (hours.*). Call dske_hours for any hours logic or test."],
  // \b is ASCII-only in JS, so Arabic alternatives sit outside the \b groups.
  [/^((fix|improve|optimi[sz]e|clean ?up|refactor|make it (better|work))\b|صلح|حسن|ظبط)/i, "WASTE vague-verb — name the file/function, the observed vs expected behaviour, and the done-condition."],
  [/\b(everything|all of it|whole app)\b|كل حاجة|كل شيء|كل الملفات/i, "WASTE unbounded-scope — split into one slice with its own done-condition."],
];
for (const [re, msg] of SIGNALS) if (re.test(p)) notes.push(msg);

console.log([
  "[DSKE PromptMaster — automatic]",
  "Apply the dske-promptmaster skill now: rewrite → audit waste → check locks → receipt (≤5 lines) → execute.",
  ...(notes.length ? ["Signals:", ...notes.map((n) => `  • ${n}`)] : ["Signals: none"]),
  `Locked decisions (${path.relative(root, file)}):`,
  ...decisions,
].join("\n"));
~~~~

`guard-bash.mjs` (PreToolUse · Bash) — blocks recursive force deletes, deleting `reference/`, force pushes,
`reset --hard`, `git clean -f`, `sudo`, `curl | sh`, destructive SQL, `drizzle-kit drop`, publishing, reading
`.env` through the shell, and dumping environment variables. Invalid hook input is blocked, not allowed.

**File: `.claude/hooks/guard-bash.mjs`**

<!-- FILE: .claude/hooks/guard-bash.mjs -->
~~~~js
#!/usr/bin/env node
// PreToolUse(Bash) hook — blocks irreversible or out-of-policy shell commands (exit 2 = blocked, reason shown to Claude).
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
let cmd;
try { cmd = String(JSON.parse(raw).tool_input?.command ?? ""); }
catch (e) { console.error(`guard-bash: unreadable hook input (${e.message}); blocking to stay safe.`); process.exit(2); }

const RULES = [
  [/\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r|-r\s+-f|-f\s+-r)\b/i, "recursive force delete"],
  [/\brm\b[^;&|]*reference\/legacy-source/, "deleting the read-only reference tree"],
  [/\bgit\s+push\b[^;&|]*(\s--force\b|\s-f\b|--force-with-lease)/, "force push"],
  [/\bgit\s+reset\s+--hard\b/, "git reset --hard"],
  [/\bgit\s+clean\s+-[a-z]*f/, "git clean -f"],
  [/(^|[\s;&|])sudo\s/, "sudo"],
  [/\b(curl|wget)\b[^|;&]*\|\s*(sudo\s+)?(ba|z)?sh\b/, "piping a download into a shell"],
  [/\b(drop\s+(table|database|schema)|truncate\s+table)\b/i, "destructive SQL"],
  [/\bdrizzle-kit\s+drop\b/, "drizzle-kit drop"],
  [/\b(eas\s+submit|--auto-submit|npm\s+publish|pnpm\s+publish)\b/, "publishing (release.auto_publish = off)"],
  [/\b(cat|less|more|head|tail|bat|type|cp|scp)\s+[^;&|]*\.env(\.[a-z]+)?\b/i, "reading or copying .env through the shell"],
  [/\b(printenv|env)\s*($|[;&|>])/, "dumping environment variables"],
];

for (const [re, why] of RULES) {
  if (re.test(cmd)) {
    console.error(`Blocked by DSKE guard (${why}). Do not retry or work around this; explain what you need and ask the user.`);
    process.exit(2);
  }
}
process.exit(0);
~~~~

---

## 9. Defect register (verified in the uploaded code)

Line numbers refer to `code.zip` unless marked **(b)** = `dske-for-you-complete-source.zip`. Every row was found
by reading the code and is reproduced by `dske_audit` where a rule exists.

| ID | Sev | Where | Defect | Fix (slice) |
|---|---|---|---|---|
| DEF-01 | P0 | `server/routers.ts:38`, `server/workspace.ts:102-127` | `createCashCheckout` trusts the client's `total` and line amounts; only day-pass totals are checked. A customer can produce a cash barcode for any amount and reception confirms against that amount | Server prices lines from catalog + locks; client sends codes/quantities (S1) |
| DEF-02 | P0 | `server/workspace.ts:117` | Barcode = `Date.now()` + 6 `Math.random` base-36 chars, stored in plain text, no expiry; it is the bearer credential for confirmation | UUID + 32-byte token, sha256 at rest, `timingSafeEqual`, 10-min TTL — port from (b) (S1) |
| DEF-03 | P0 | `server/routers.ts:35`, `server/workspace.ts:71-76` | Wallet transfer: client sends the amount; not tied to any pending payment; `kind` hard-coded `"order"`; reference reusable | Claim must reference the customer's pending payment; unique reference (S1) |
| DEF-04 | P0 | `server/routers.ts:37`, `server/workspace.ts:90-98` | Staff approve a wallet transfer without typing the received amount; no owner alert | `receivedAmount === amount`, owner alert, one transaction (S1) |
| DEF-05 | P0 | `server/workspace.ts:186-200` (3 writes), `:40-49` (2 writes) | Cash confirmation and session close write several rows without a transaction → partial state (checkout paid, payment pending) | `db.transaction` + conditional updates (S1, S2) |
| DEF-06 | P1 | `server/workspace.ts:45` | Every session is priced as `"student"`; `alreadyChargedToday` and day passes ignored → non-students undercharged, cap not applied across sessions | Verified type (default non-student), sum of today's closed sessions, day-pass check (S2) |
| DEF-07 | P1 | `server/workspace.ts:47` | Session payment always recorded with method `wallet` | Method set when the customer pays (S2) |
| DEF-08 | P1 | `server/workspace.ts:29-37` | `openWorkspaceSession`: no hours check, no capacity check, read-then-insert race allows two active sessions | Hours → capacity (row lock) → insert in one transaction; unique active-session index (S2) |
| DEF-09 | P1 | `server/workspace.ts:57` | Unknown menu items priced at 0 (`?.price ?? 0`) and counted; prices come from the static array, not the DB menu | Reject unknown/inactive codes; price from DB (S3) |
| DEF-10 | P2 | `server/_core/trpc.ts:34`, **(b)** `:31` | `adminProcedure` rejects the owner | Allow `admin` + `owner` (S5) |
| DEF-11 | P2 | `server/workspace.ts:157` | Reception sees the customer's **email** labelled as phone | Phone on a customer profile table (S4) |
| DEF-12 | P2 | `package.json:93` (both lines) | `"pnpm": { "onlyBuiltDependencies" }` is ignored by current pnpm (warning in the 23:11 log) → esbuild/unrs-resolver build scripts may not run | Move to `pnpm-workspace.yaml` (S8) |
| DEF-13 | P1 | **(b)** `server/routers.ts:28` | `cashCheckout.create` is a `publicProcedure`, contradicting the fail-closed payment decision | `protectedProcedure` bound to `ctx.user.id` (S1) |
| DEF-14 | P1 | `reference/legacy-source/packages/pricing-engine/src/index.ts:18-19` | Legacy Floor 2 caps (100 / none) differ from the owner's prices (80 / 120) | Never port legacy parity tests verbatim; re-seed from locks (S7) |
| DEF-15 | P2 | `plan.md` design section | Says action colour `#F26B38` (orange); the brand and `theme.config.js` use copper `#B9794A` | Update `plan.md` (S0) |
| DEF-16 | P1 | whole project | Two code lines with different schemas (`reception` vs `staff` role; `workspace_checkouts` vs `cash_checkouts`) | Consolidate (S0) |

---

## 10. A→Z plan

Each slice ends with the §5 `dske-verify-release` report. Order matters: money correctness before features.

| Slice | Goal | Done when |
|---|---|---|
| **S0 Consolidate** | Choose the canonical line (recommended: `code.zip` features + the (b) cash-checkout security model and DB menu columns); init git; push to a private GitHub repo; install this kit; record the `dske_audit` baseline; fix `plan.md` colour | One repo builds; `pnpm check` + `pnpm test` pass; audit baseline saved in `TODO.md` |
| **S1 Payments P0** | DEF-01…05, DEF-13: server-priced checkouts, hashed single-use QR with TTL, wallet claims tied to payments with unique references, typed-amount approval, owner alerts, transactions | `dske_audit` P0 = 0; every payment test listed in `dske-payments` exists and passes |
| **S2 Session engine** | DEF-06…08: hours (+ admin/owner override), capacity with row lock, one active session (unique index), day cap across sessions, day pass, stale close at 12 h, closing-time sweep, `occupancy()`, `close_day()` | Boundary + concurrency tests green; `dske_quote` parity test on the server pricing path |
| **S3 Menu, orders, kitchen** | DEF-09; DB menu with `approved`/`isDemo`; explicit seed script for the 20 items / 4 categories; 3-column kitchen board (new/preparing/ready, oldest first, minutes waiting, late in red, one big button); 10-s polling that pauses while a form is being typed; toast + badge + chime + vibration; per-device mute | Staff board works in a phone viewport; order pricing test with unknown/inactive items |
| **S4 QR check-in & profile** | `WS1.<id>.<checksum>` QR, staff-only `customer_by_code`, camera scan + manual fallback, customer profile (name, phone, WhatsApp, type, verification), DEF-11 | Round-trip test vs `dske_checkin_code`; wrong-role test; note if not tried on a real camera |
| **S5 Roles, admin, owner** | DEF-10; role assignment; admin settings (hours, capacity, menu, wallet receivers, staff); owner view (unacknowledged alerts first, then revenue); CSV export; permission-matrix test | Matrix covers every procedure × role and fails on a new unclassified procedure |
| **S6 Bookings & deletion** | Classroom booking rules; customer deletion guards; cancel bookings on deletion | Tests for each error code in `dske-business-rules` |
| **S7 Hardening** | i18n crawl (no Arabic left in English mode), accessibility pass, offline bar, concurrency tests, DEF-14 | All green; audit P1 = 0 or each one has a TODO line with a reason |
| **S8 Release** | DEF-12; icons; `pnpm db:push` (approved); OAuth end to end; EAS build with the owner's `EXPO_TOKEN` | A real build id + artifact link; honest report; no auto publish |

---

## 11. Owner decisions needed (nothing is assumed meanwhile)

1. **Canonical code line** (S0). Recommendation above; until decided, work only on S1 fixes that apply to both.
2. **Student verification** — how a customer becomes `student` (ID shown at reception and toggled by staff?).
   Until then the server charges the non-student price.
3. **Seat capacity** per space (`NULL` = unlimited until set).
4. **Stale-session limit** — legacy used 12 hours; confirm or change with a lock.
5. **Owner alert channel** beyond the in-app panel (email/Telegram) — stays off until secrets + route are given.
6. **GitHub repository** for the project and **EAS credentials** for builds.
7. **Digits** in Arabic UI: Western (current) or Arabic-Indic — lock whichever you choose.

---

## 12. Verification log (run on 2026-11-28 before writing this file)

| Check | Result |
|---|---|
| MCP self-test over real stdio (`selftest.mjs`) | **16/16 PASS** — 5 tools listed and read-only, 5 price cases, 3 Cairo-hours cases (Friday 12:00 closed → opens 16:00; Friday 17:00 open; Saturday 08:00 closed → opens 08:30), QR round-trip + tamper rejection, gateway lock, audit catches client total + price drift, prompt exposed with locks |
| Pricing parity: `dske_quote` vs the project's own `lib/workspace/pricing.ts` + `data.ts` (4000 random cases: all spaces, both types, prepaid minutes, day passes, prior charges) | **4000/4000 identical** |
| QR checksum parity vs legacy `apps/shared/checkin.ts` (WebCrypto) | **4/4 identical** |
| `dske_audit` on `code.zip` | 91 files · **P0 6 · P1 3 · P2 3** — matches DEF-01…12 found by hand |
| `dske_audit` on **(b)** | 79 files · P0 0 · P1 1 (DEF-13) · P2 2 |
| `dske_audit` on the legacy pricing engine | 2 × `PRICE-DRIFT` (DEF-14) |
| `promptmaster.mjs` — 9 cases (normal, lock, new lock, unlock, secret, Arabic gateway, Arabic vague + scope, bad input, missing decisions) | all as designed: secret → exit 2; bad input → exit 1; missing file → warning |
| `guard-bash.mjs` — 17 commands | 12 blocked (rm -rf, rm -r -f, force push, reset --hard, sudo, curl\|bash, cat .env, cat .env.production, printenv, eas submit, drizzle-kit drop, rm in reference/), 5 allowed (git push -u, pnpm test, pnpm check, pnpm db:push → asks via settings, git status) |
| Skill frontmatter (skill-creator `quick_validate`) | 6/6 valid |
| `.mcp.json`, `package.json` | valid JSON |
| Extraction round-trip: the §1 command run on this file in an empty folder | **16/16 files byte-identical** to the tested files; a second run skips all 16; `selftest.mjs` from the extracted copy → All checks passed; `audit-cli.mjs` from the extracted copy → P0 0 · P1 0 · P2 0 on this project |
| `settings.json` against the official schema (json.schemastore.org `claude-code-settings`, validated with ajv) | **valid** |
| **Not run** | The app's own `pnpm check` / `pnpm test` (the Expo dependencies were not installed here); a live Claude Code session loading these hooks; any build |

---

## 13. Execution status (2026-11-28)

The A→Z plan was executed on the `code.zip` line, which now lives in this folder. Detail per area: `TODO.md`.

| Slice | Result | Evidence |
|---|---|---|
| S0 Consolidate | Done — project + kit in one repo; the hardened checkout design from line (b) ported in | baseline `pnpm check`/`pnpm test` green before changes |
| S1 Payments | DEF-01…05 and DEF-13 fixed: server-priced invoices, sha256-hashed single-use QR (10 min, rotatable), wallet references unique, exact typed amounts, owner alerts, transactions | `tests/integration/payments.test.ts` (10), incl. two simultaneous settlements → exactly one succeeds |
| S2 Session engine | DEF-06…08 fixed: hours + admin override, row-locked capacity, DB-enforced single session, day cap, day pass, auto-close at closing / 12 h | `tests/integration/sessions.test.ts` (11), incl. last-seat and triple-open races |
| S3 Menu & kitchen | DB-priced orders, 3-column board, chime + vibration + per-device mute | payments suite + 15 phone screenshots |
| S4 QR & profile | WS1 codes on a UUID (no internal ids), staff lookup, student verification | unit + integration tests |
| S5 Roles & admin | owner-only elevation, no self role change, alerts-first owner view, CSV export (formula-safe) | `tests/integration/permissions.test.ts`: every procedure × 5 roles; fails on any unclassified procedure |
| S6 Bookings | alignment, 30–480 min, 60-day horizon, opening hours, race-safe overlap, deletion guards | `tests/integration/admin-bookings.test.ts` |
| S7 Hardening | 36 colour pairs ≥ 4.5:1 in light and dark, React-Compiler lint clean, i18n for every server error | `pnpm lint` exit 0 |
| S8 Release prep | R4 mark redrawn, 6 icons regenerated (`pnpm icons`), navy splash/adaptive icon, explicit `pnpm db:seed` | icon contact sheet reviewed |
| S9 Resilience & live ops | offline bar, bilingual crash screen and sign-in screen, live banners (order ready / paid / transfer rejected), desk arrival chime, per-user mutation rate limit, 100 KB body cap, CI workflow (MySQL 8.4 + MariaDB 10.11) | live browser runs: banner 13 s, desk alert 7.9 s, offline bar 0.5 s; 71/71 tests on MariaDB 10.11 **and** MySQL 8.0 |
| S10 Owner intelligence & automation | 7/30-day reports (revenue by day and method, growth vs previous period, peak hours, best sellers, new vs returning, by space), live reception floor with running amounts, name/mobile search, automatic day summary after closing, opt-in owner push (no PII, retry-safe), translation-coverage test, one-command `pnpm gate` | 79/79 tests on MariaDB 10.11 **and** MySQL 8.0; live server raised its first day summary; 9 phone screenshots, no console errors |
| S11 Owner decisions (2026-11-28) | student check stays human judgement (locked, closed topic); classrooms = the three Business rooms (100/120/180 per hour), booked per room with an estimate, walk-ins refused while booked (`room_booked`), generic classroom retired; cash invoices round up to the next 5 EGP as a recorded `rounding` line (wallet exact); migration 0005 expand-only | 82/82 tests on MariaDB 10.11 **and** MySQL 8.0; live invoice 43 + 2 rounding = 45; booking screens in ar/en |

Found and fixed during execution (not in §9): InnoDB snapshot reads let two customers take the last seat (fixed with
locking reads), and second-precision DB timestamps billed an exact hour as 75 minutes (fixed + regression test).
DEF-12 resolved by evidence: the pinned pnpm 9 reads the `package.json` field, so `PNPM-IGNORED-FIELD` now fires only
for pnpm ≥ 10. Final gate (`pnpm gate`): `pnpm check` ✅ · `pnpm lint` ✅ · 82/82 tests ✅ (MariaDB 10.11 and MySQL 8.0) · MCP self-test ✅ · `dske_audit` P0 0 · P1 0 · P2 0.
Not done (needs owner input): table counts for table numbering, real-device camera test, EAS build, Telegram/email alert details, the dedicated GitHub repository.

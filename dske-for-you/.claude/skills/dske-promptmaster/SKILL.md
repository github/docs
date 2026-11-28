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

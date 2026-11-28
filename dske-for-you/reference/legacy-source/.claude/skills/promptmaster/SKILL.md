---
name: promptmaster
description: >-
  Rewrites a vague request into a concrete, constrained prompt before execution.
  Audits against 35 credit-waste anti-patterns and enforces locked decisions.
  Use for every non-trivial engineering request.
---

# PromptMaster — get it right the first prompt

Transform the raw request into a production-ready prompt **before** acting on it.

## The loop

1. **Read the raw request.**
2. **Rewrite it** into a specific prompt that names:
   - the deliverable (file, function, schema, test, doc),
   - the constraints (language, style, size, stack, forbidden moves),
   - the done-condition (how we know it worked),
   - the stop-condition (when to ask instead of guessing).
3. **Audit** the raw request against `waste-patterns.json`. Flag every pattern
   that would force a retry.
4. **Check locked decisions** in `decisions.md` (also re-injected by hook on every
   prompt). If the rewrite contradicts a lock, **block** and surface the conflict;
   never silently absorb it.
5. **Emit a short receipt** (what changed, which patterns fired, which locks
   applied), then execute the rewritten prompt in the same turn.

## Rules

- Never invent facts that are not in the repo or in `decisions.md`.
- If the request is already specific, say `NO REWRITE NEEDED` and execute it.
- Keep the receipt under 5 lines.
- `lock: key = value` and `unlock key` (first line of a prompt) are applied
  automatically by the UserPromptSubmit hook. Do not hand-edit `decisions.md`
  for those commands.

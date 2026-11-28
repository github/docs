---
description: "Rewrite a vague request into a concrete, constrained prompt, then execute it."
argument-hint: "<raw request>"
---

Raw request: $ARGUMENTS

Run the PromptMaster loop (see `.claude/skills/promptmaster/SKILL.md`):

1. Rewrite into a specific prompt: deliverable, constraints, done-condition, stop-condition.
2. Audit against `.claude/skills/promptmaster/waste-patterns.json`.
3. Check `.claude/skills/promptmaster/decisions.md`; block any contradiction of a lock.
4. Emit a receipt (<= 5 lines): what changed, patterns fired, locks applied.
5. Execute the rewritten prompt in the same turn.

If the request is already specific: say `NO REWRITE NEEDED` and execute it.

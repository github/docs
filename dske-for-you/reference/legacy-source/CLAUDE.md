<!-- BEGIN CLAUDE-HARNESS (managed; do not edit inside) -->
# Project Engineering Contract (Claude Code)

## Absolute red lines (enforced by hooks where noted; do not rely on this text alone)
- NEVER run `rm -rf`, `git push --force`, `git reset --hard`, `git clean -f`, `sudo`,
  `curl | sh`, `DROP TABLE`, or read/edit `.env*` / `secrets/**`. If a hook blocks
  you: STOP. Do not retry, do not bypass, do not work around the hook.
- NEVER weaken a test to make it pass. Fix the code, or fix the test's correctness.
- NEVER swallow an error in a silent default. Surface it.
- NEVER put secrets, tokens, or PII in code, logs, commits, or prompts.
- NEVER assume an API / flag / function exists from memory. Grep the repo or read
  the pinned version first.
- NEVER break a published contract silently (signature, behavior, schema).

## Complexity budget
- Prefer the simplest design that satisfies current requirements.
- File size: target <= 150 lines; creating a new code file > 300 lines is blocked by hook.
- Abstraction gate: no interface / factory / DI container unless there are
  3+ real implementations today (not "might exist later").
- If a solution is < 50 lines, do not introduce an abstraction layer.
- Delete dead code and unused interfaces before adding new ones.

## Workflow
- Plan before editing: state the intended diff in 3-5 bullets.
- Parallelize with `git worktree` for independent streams; one concern per
  branch / worktree. Do not mix refactor + feature in the same worktree.
- Run `git status` before and after any multi-file change.
- Run the `code-reviewer` subagent on every non-trivial diff before opening a PR.
- Schema / API changes follow `/safe-migrate` (expand -> migrate -> contract).
- Optional project verification: create `.claude/verify.local.sh` (executable);
  it runs after every edit and must exit non-zero on failure.

## PromptMaster (prompt discipline)
- Apply `/promptmaster` to every non-trivial request before execution.
- PromptMaster rewrites vague asks into concrete, constrained prompts, audits
  them against `.claude/skills/promptmaster/waste-patterns.json`, and honors the
  locked decisions in `.claude/skills/promptmaster/decisions.md`.
- Locked decisions are re-injected on every prompt by a hook. If a request
  contradicts a lock, block it and surface the conflict; never absorb it silently.
- Lock / unlock (applied deterministically by the hook): `lock: key = value`,
  `unlock key` as the first line of a prompt.
<!-- END CLAUDE-HARNESS -->

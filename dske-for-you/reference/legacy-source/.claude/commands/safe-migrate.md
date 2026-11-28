---
description: "Expand -> Migrate -> Contract for schema / API changes."
---

For every schema or API change, enforce three separate steps:
1. **Expand** — add the new column / field / endpoint in a backward-compatible
   way. Old readers must still work.
2. **Migrate** — backfill data and dual-write if needed. Verify no reader still
   depends on the old shape.
3. **Contract** — remove the old shape only in a later release, after evidence
   that no consumer reads it. Never delete and stop writing in the same release.

#!/usr/bin/env bash
# Usage: verify-audit.sh [path-to-tool-calls.jsonl]
# Exit 0 if the hash chain is intact, 1 otherwise.
set -uo pipefail
file="${1:-${CLAUDE_PROJECT_DIR:-$PWD}/.claude/audit/tool-calls.jsonl}"
[[ -f "$file" ]] || { echo "No audit file: $file" >&2; exit 1; }

sha() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum | cut -d' ' -f1
  else shasum -a 256 | cut -d' ' -f1; fi
}

prev="GENESIS"; n=0
while IFS= read -r line; do
  [[ -z "$line" ]] && continue
  n=$((n + 1))
  p="$(jq -r '.prev // empty' <<<"$line" 2>/dev/null)"
  h="$(jq -r '.hash // empty' <<<"$line" 2>/dev/null)"
  rec="$(jq -cS 'del(.prev, .hash)' <<<"$line" 2>/dev/null)"
  exp="$(printf '%s%s' "$prev" "$rec" | sha)"
  if [[ "$p" != "$prev" || "$h" != "$exp" ]]; then
    echo "AUDIT CHAIN BROKEN at record $n" >&2; exit 1
  fi
  prev="$h"
done < "$file"
echo "Audit chain OK ($n records)."

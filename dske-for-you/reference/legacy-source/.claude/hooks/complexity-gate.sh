#!/usr/bin/env bash
# PreToolUse:Write — block creation of a NEW code file longer than 300 lines.
set -uo pipefail
MAX_LINES=300

input="$(cat)"
[[ -z "$input" ]] && exit 0
tool="$(jq -r '.tool_name // empty' <<<"$input" 2>/dev/null || true)"
[[ "$tool" == "Write" ]] || exit 0
path="$(jq -r '.tool_input.file_path // empty' <<<"$input" 2>/dev/null || true)"
[[ -z "$path" ]] && exit 0

case "$path" in
  *.md|*.json|*.lock|*.txt|*.yml|*.yaml|*.toml|*.svg|*.csv|*.sql|*.min.*|*.snap|*.xml|*.html|*.css|*.ipynb|*.d.ts) exit 0 ;;
esac

cd "${CLAUDE_PROJECT_DIR:-$PWD}" 2>/dev/null || true
[[ -e "$path" ]] && exit 0

lines="$(jq -j '.tool_input.content // ""' <<<"$input" 2>/dev/null | awk 'END { print NR }')"
if (( lines > MAX_LINES )); then
  echo "BLOCKED: new file '$path' has $lines lines (limit $MAX_LINES). Split it into smaller modules." >&2
  exit 2
fi
exit 0

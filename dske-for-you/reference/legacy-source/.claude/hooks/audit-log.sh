#!/usr/bin/env bash
# PostToolUse:* — append a hash-chained JSONL audit record. Never blocks.
set -uo pipefail

input="$(cat)"
[[ -z "$input" ]] && exit 0
proj="${CLAUDE_PROJECT_DIR:-$PWD}"
file="$proj/.claude/audit/tool-calls.jsonl"
lock="$file.lock"
mkdir -p "$(dirname "$file")"

sha() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum | cut -d' ' -f1
  else shasum -a 256 | cut -d' ' -f1; fi
}

acquire() {
  local i
  for i in $(seq 1 100); do
    mkdir "$lock" 2>/dev/null && return 0
    sleep 0.05
  done
  if [[ -n "$(find "$lock" -maxdepth 0 -mmin +1 2>/dev/null)" ]]; then
    rmdir "$lock" 2>/dev/null && mkdir "$lock" 2>/dev/null && return 0
  fi
  return 1
}

ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
rec="$(jq -cS --arg ts "$ts" --arg user "${USER:-unknown}" \
  '{ts:$ts, user:$user, event:"PostToolUse", tool:.tool_name, input:.tool_input,
    result:((.tool_response // null) | tostring | .[0:2000])}' \
  <<<"$input" 2>/dev/null)" || exit 0

acquire || exit 0
trap 'rmdir "$lock" 2>/dev/null || true' EXIT

prev="GENESIS"
if [[ -s "$file" ]]; then
  last="$(tail -n 1 "$file" | jq -r '.hash // empty' 2>/dev/null || true)"
  [[ -n "$last" ]] && prev="$last"
fi
hash="$(printf '%s%s' "$prev" "$rec" | sha)"
jq -c --arg p "$prev" --arg h "$hash" '. + {prev:$p, hash:$h}' <<<"$rec" >> "$file" 2>/dev/null || true
exit 0

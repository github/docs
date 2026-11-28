#!/usr/bin/env bash
# UserPromptSubmit — applies `lock: k = v` / `unlock k` deterministically and
# re-injects locked decisions as context. Never blocks (always exits 0).
set -uo pipefail

input="$(cat)"
[[ -z "$input" ]] && exit 0
prompt="$(jq -r '.prompt // empty' <<<"$input" 2>/dev/null || true)"
dec="${CLAUDE_PROJECT_DIR:-$PWD}/.claude/skills/promptmaster/decisions.md"
[[ -f "$dec" ]] || exit 0

first="${prompt%%$'\n'*}"

rewrite() { # $1=key  $2=value (empty => delete)
  local tmp
  tmp="$(mktemp)" || return 0
  K="$1" V="$2" awk '
    BEGIN { k = ENVIRON["K"]; v = ENVIRON["V"]; pre = "- " k " = "; done = 0 }
    index($0, pre) == 1 { if (v != "" && !done) { print pre v; done = 1 } ; next }
    { print }
    END { if (v != "" && !done) print pre v }
  ' "$dec" > "$tmp" && mv "$tmp" "$dec" || rm -f "$tmp"
}

lock_re='^[[:space:]]*lock:[[:space:]]*([A-Za-z0-9_.-]+)[[:space:]]*=[[:space:]]*(.*[^[:space:]])[[:space:]]*$'
unlock_re='^[[:space:]]*unlock[[:space:]]+([A-Za-z0-9_.-]+)[[:space:]]*$'

if [[ "$first" =~ $lock_re ]]; then
  rewrite "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"
  echo "PromptMaster: locked ${BASH_REMATCH[1]} = ${BASH_REMATCH[2]}"
elif [[ "$first" =~ $unlock_re ]]; then
  rewrite "${BASH_REMATCH[1]}" ""
  echo "PromptMaster: unlocked ${BASH_REMATCH[1]}"
fi

locks="$(awk '/^- / && !/\(unset\)/' "$dec")"
if [[ -n "$locks" ]]; then
  printf 'PromptMaster locked decisions (never contradict; block conflicts):\n%s\n' "$locks"
fi
echo "PromptMaster: apply /promptmaster discipline to non-trivial requests."
exit 0

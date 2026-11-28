#!/usr/bin/env bash
# PreToolUse:Bash — exit 2 blocks; exit 0 defers to the normal permission flow.
set -uo pipefail
shopt -s nocasematch

input="$(cat)"
if [[ -z "$input" ]] || ! jq -e . >/dev/null 2>&1 <<<"$input"; then
  echo "BLOCKED: empty or unparseable hook input (fail-closed)." >&2; exit 2
fi
cmd="$(jq -r '.tool_input.command // empty' <<<"$input")"
[[ -z "$cmd" ]] && exit 0

# Quotes become spaces so quoted arguments cannot hide tokens.
plain="$(printf '%s' "$cmd" | tr "\"'" '  ')"

sep='(^|[[:space:];&|(])'
patterns=(
  "${sep}rm[[:space:]]+-[a-zA-Z]*r"
  "${sep}rm[[:space:]]+-[a-zA-Z]*f"
  "${sep}rm[[:space:]]+.*--(recursive|force)"
  'git[[:space:]]+push[[:space:]]+.*--force'
  'git[[:space:]]+push[[:space:]]+(.*[[:space:]])?-f([[:space:]]|$)'
  'git[[:space:]]+push[[:space:]]+[^;&|]*[[:space:]]\+[^[:space:]]'
  'git[[:space:]]+reset[[:space:]]+--hard'
  'git[[:space:]]+clean[[:space:]]+-[a-zA-Z]*f'
  "${sep}sudo([[:space:]]|\$)"
  'curl[[:space:]]+[^|]*\|[[:space:]]*(sudo[[:space:]]+)?(sh|bash|zsh)'
  'wget[[:space:]]+[^|]*\|[[:space:]]*(sudo[[:space:]]+)?(sh|bash|zsh)'
  "${sep}(DROP|TRUNCATE)[[:space:]]+(TABLE|DATABASE|SCHEMA)"
  '>[[:space:]]*/etc/'
  "${sep}dd[[:space:]]+if="
  "${sep}mkfs(\.|[[:space:]])"
)

for p in "${patterns[@]}"; do
  if [[ "$plain" =~ $p ]]; then
    echo "BLOCKED by red-line policy (matched: $p). Stop and ask a human." >&2
    exit 2
  fi
done

# Secret-file access through shell readers (example/template files are allowed).
readers='(cat|less|more|head|tail|grep|egrep|rg|awk|sed|source|\.|cp|mv|scp|base64|xxd|od|strings|tee|jq|nl|bat|diff|tar|zip|curl)'
reader="${sep}${readers}[[:space:]]+([^;&|]*[[:space:]/=@<])?(\.env([[:space:].]|\$)|secrets/|\.aws/credentials|id_rsa|id_ed25519)"
scrubbed="$plain"
for ext in example sample template dist; do
  scrubbed="${scrubbed//.env.$ext/}"
done
if [[ "$scrubbed" =~ $reader ]]; then
  echo "BLOCKED: shell access to a protected secret path is forbidden." >&2
  exit 2
fi
exit 0

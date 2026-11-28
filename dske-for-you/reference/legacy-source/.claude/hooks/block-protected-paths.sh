#!/usr/bin/env bash
# PreToolUse:Read|Write|Edit|MultiEdit|NotebookEdit — blocks secrets and credentials.
set -uo pipefail
shopt -s nocasematch

input="$(cat)"
if [[ -z "$input" ]] || ! jq -e . >/dev/null 2>&1 <<<"$input"; then
  echo "BLOCKED: empty or unparseable hook input (fail-closed)." >&2; exit 2
fi
path="$(jq -r '.tool_input.file_path // .tool_input.notebook_path // .tool_input.path // empty' <<<"$input")"
[[ -z "$path" ]] && exit 0

is_protected() {
  local p="$1" base="${1##*/}"
  case "$base" in
    .env.example|.env.sample|.env.template|.env.dist) return 1 ;;
    .env|.env.*|id_rsa|id_ed25519|*.pem|*.key|*.p12|*.pfx) return 0 ;;
  esac
  case "$p" in
    secrets/*|*/secrets/*|*/.aws/credentials|.aws/credentials) return 0 ;;
  esac
  return 1
}

if is_protected "$path"; then
  echo "BLOCKED: access to protected path '$path' is forbidden." >&2
  exit 2
fi
exit 0

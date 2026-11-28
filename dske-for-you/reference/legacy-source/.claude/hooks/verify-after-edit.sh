#!/usr/bin/env bash
# PostToolUse:Write|Edit|MultiEdit — typecheck + tests; exit 2 feeds failures back.
set -uo pipefail
input="$(cat)"
cd "${CLAUDE_PROJECT_DIR:-$PWD}" || exit 0

edited="$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' <<<"$input" 2>/dev/null || true)"
case "$edited" in
  *.md|*.txt|*/.claude/*) exit 0 ;;
esac

fail() { printf '%s\n' "$1" | tail -n 40 >&2; echo "$2" >&2; exit 2; }

if [[ -f tsconfig.json && -x node_modules/.bin/tsc ]]; then
  out="$(node_modules/.bin/tsc --noEmit 2>&1)" || fail "$out" "Typecheck failed — fix before continuing."
fi

if [[ -f package.json && -d node_modules ]] && jq -e '.scripts.test' package.json >/dev/null 2>&1; then
  jest_args=""
  jq -e '.scripts.test | startswith("jest")' package.json >/dev/null 2>&1 && jest_args="-- --ci --watchAll=false"
  # shellcheck disable=SC2086
  out="$(CI=true npm test --silent $jest_args 2>&1)" || fail "$out" "Tests failed — fix before continuing."
fi

if [[ -x .claude/verify.local.sh ]]; then
  out="$(.claude/verify.local.sh 2>&1)" || fail "$out" "Project verification (.claude/verify.local.sh) failed."
fi
exit 0

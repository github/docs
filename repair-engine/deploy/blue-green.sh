#!/usr/bin/env bash
# Blue/green release for the repair engine on one Docker host.
#
#   deploy/blue-green.sh deploy     build the idle colour, gate it, switch traffic, drain the old colour
#   deploy/blue-green.sh rollback   switch traffic back to the other colour (starting it if needed)
#   deploy/blue-green.sh status     show the active colour and the release history
#
# Gates before traffic moves: container health, in-container readiness, and an authenticated end-to-end
# repair (expects SUCCESS). After traffic moves: the same smoke test again through the router.
# Any failure after the switch triggers an automatic rollback to the previous colour.
# Requires: docker compose v2.24+, curl, and REPAIR_DEPLOY_API_KEY (the raw key, from a secret store).
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE=(docker compose --project-directory "$ROOT" -f "$ROOT/docker-compose.yml")
UPSTREAM_FILE="$ROOT/deploy/nginx/active-upstream.conf"
STATE_DIR="$ROOT/deploy/.state"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-120}"
DRAIN_SECONDS="${DRAIN_SECONDS:-20}"
PUBLIC_URL="${PUBLIC_URL:-http://127.0.0.1:${REPAIR_PUBLIC_PORT:-8080}}"
SMOKE_ARTIFACT='def add(a: int, b: int) -> int:   \n    return a + b'

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }

active_color() {
  if grep -q 'repair-green' "$UPSTREAM_FILE"; then echo green; else echo blue; fi
}

other_color() {
  if [[ "$1" == "blue" ]]; then echo green; else echo blue; fi
}

write_upstream() {
  local color="$1" tmp
  tmp="$(mktemp "${UPSTREAM_FILE}.XXXXXX")"
  # The nginx variable must stay literal, so the single quotes are intentional.
  # shellcheck disable=SC2016
  printf 'set $active_backend "repair-%s:8080";\n' "$color" > "$tmp"
  chmod 0644 "$tmp"
  mv -f "$tmp" "$UPSTREAM_FILE"
}

reload_router() {
  "${COMPOSE[@]}" exec -T router nginx -t >/dev/null
  "${COMPOSE[@]}" exec -T router nginx -s reload
}

wait_healthy() {
  local service="$1" deadline=$((SECONDS + HEALTH_TIMEOUT)) status
  while (( SECONDS < deadline )); do
    status="$(docker inspect --format '{{.State.Health.Status}}' "$service" 2>/dev/null || echo missing)"
    if [[ "$status" == "healthy" ]]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

# Runs inside the candidate container, so the candidate is tested before any traffic reaches it.
smoke_inside() {
  local service="$1"
  "${COMPOSE[@]}" exec -T -e REPAIR_DEPLOY_API_KEY="$REPAIR_DEPLOY_API_KEY" -e SMOKE_ARTIFACT="$SMOKE_ARTIFACT" \
    "$service" python - <<'PY'
import json, os, urllib.request
key = os.environ["REPAIR_DEPLOY_API_KEY"]
body = json.dumps({"artifact": os.environ["SMOKE_ARTIFACT"].replace("\\n", "\n")}).encode("utf-8")
request = urllib.request.Request(
    "http://127.0.0.1:8080/v1/repair",
    data=body,
    method="POST",
    headers={"Content-Type": "application/json", "X-API-Key": key},
)
with urllib.request.urlopen(request, timeout=90) as response:
    report = json.loads(response.read().decode("utf-8"))
if report.get("status") != "SUCCESS":
    raise SystemExit(f"smoke test expected SUCCESS, got {report.get('status')!r}")
print("in-container smoke test passed")
PY
}

# Runs through the router, which is what clients see.
smoke_public() {
  curl -fsS --max-time 10 "$PUBLIC_URL/readyz" >/dev/null
  curl -fsS --max-time 90 -H "X-API-Key: $REPAIR_DEPLOY_API_KEY" -H 'Content-Type: application/json' \
    --data "{\"artifact\": \"$SMOKE_ARTIFACT\"}" "$PUBLIC_URL/v1/repair" \
    | grep -q '"status": "SUCCESS"' || return 1
}

rollback_to() {
  local previous="$1" candidate="$2"
  log "rolling back: traffic to repair-$previous, stopping repair-$candidate"
  write_upstream "$previous"
  reload_router || log "WARNING: router reload failed during rollback; check the router logs"
  "${COMPOSE[@]}" stop "repair-$candidate" >/dev/null 2>&1 || true
}

deploy() {
  [[ -n "${REPAIR_DEPLOY_API_KEY:-}" ]] || die "REPAIR_DEPLOY_API_KEY is not set"
  local active standby tag
  active="$(active_color)"
  standby="$(other_color "$active")"
  tag="${REPAIR_IMAGE_TAG:-$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || date -u +%Y%m%d%H%M%S)}"
  export REPAIR_IMAGE="repair-engine:${tag}"
  log "active=${active} standby=${standby} image=${REPAIR_IMAGE}"

  "${COMPOSE[@]}" --profile "$standby" build "repair-$standby"
  "${COMPOSE[@]}" --profile "$standby" up -d --no-deps "repair-$standby"
  "${COMPOSE[@]}" --profile "$active" up -d --no-deps "repair-$active" >/dev/null 2>&1 || true

  if ! wait_healthy "repair-$standby"; then
    "${COMPOSE[@]}" stop "repair-$standby" >/dev/null 2>&1 || true
    die "standby repair-$standby did not become healthy within ${HEALTH_TIMEOUT}s; traffic was not switched"
  fi
  if ! smoke_inside "repair-$standby"; then
    "${COMPOSE[@]}" stop "repair-$standby" >/dev/null 2>&1 || true
    die "in-container smoke test failed; traffic was not switched"
  fi

  write_upstream "$standby"
  if ! { reload_router && sleep 3 && smoke_public; }; then
    log "post-switch verification failed"
    rollback_to "$active" "$standby"
    die "release $tag was rolled back to repair-$active"
  fi

  log "switched to ${standby}; draining ${active} for ${DRAIN_SECONDS}s"
  sleep "$DRAIN_SECONDS"
  "${COMPOSE[@]}" stop "repair-$active" >/dev/null 2>&1 || true
  mkdir -p "$STATE_DIR"
  printf '%s %s %s\n' "$(date -u +%FT%TZ)" "$standby" "$tag" >> "$STATE_DIR/history.log"
  log "release ${tag} is live on repair-${standby}"
}

rollback() {
  local active standby
  active="$(active_color)"
  standby="$(other_color "$active")"
  log "rollback requested: active=${active}, target=${standby}"
  mkdir -p "$STATE_DIR"
  "${COMPOSE[@]}" --profile "$standby" up -d --no-deps "repair-$standby"
  wait_healthy "repair-$standby" || die "repair-$standby is not healthy; rollback aborted, traffic unchanged"
  write_upstream "$standby"
  reload_router
  printf '%s %s rollback\n' "$(date -u +%FT%TZ)" "$standby" >> "$STATE_DIR/history.log"
  log "traffic now served by repair-${standby}"
}

status() {
  log "active colour: $(active_color)"
  if [[ -f "$STATE_DIR/history.log" ]]; then
    tail -n 5 "$STATE_DIR/history.log"
  else
    log "no release history yet"
  fi
}

on_error() {
  log "unexpected failure at line $1; traffic is left on the last verified colour"
}
trap 'on_error $LINENO' ERR

case "${1:-}" in
  deploy) deploy ;;
  rollback) rollback ;;
  status) status ;;
  *) die "usage: $0 deploy|rollback|status" ;;
esac

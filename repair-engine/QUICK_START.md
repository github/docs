# QUICK_START: Cumulative Repair Engine v3.0.0

Everything below was executed in a clean environment built from the hash-locked requirements. Run the
commands from the `repair-engine/` folder unless a step says otherwise.

## 0. Prerequisites

| Need | Version | Check |
| --- | --- | --- |
| Python | 3.13 (3.12 or newer works) | `python3 --version` |
| Git | any | `git --version` |
| Docker and Compose (optional, for containers and releases) | Docker 24+, Compose 2.24+ | `docker compose version` |
| Internet access on first Semgrep run (or a local rule file) | | see step 3 |

Windows: not tested. Use WSL2 and follow the Linux commands.

## 1. Install (exact commands)

```bash
cd repair-engine
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install --require-hashes -r requirements-dev.txt
```

`--require-hashes` means every package is checked against the locked digest. Installation stops on any mismatch.

## 2. Create an API key (keep the raw key in a secret store)

```bash
python -c "import secrets,hashlib; k=secrets.token_urlsafe(32); print('API_KEY=' + k); print('REPAIR_API_KEY_SHA256S=' + hashlib.sha256(k.encode()).hexdigest())"
```

Copy the `REPAIR_API_KEY_SHA256S=` line into `.env`. Keep the `API_KEY=` value for your clients. Only the digest is stored on the server.

## 3. Configure

```bash
cp .env.example .env
```

Edit `.env`:

- Paste the `REPAIR_API_KEY_SHA256S=...` line from step 2.
- Optional: set `ANTHROPIC_API_KEY` to enable LLM-proposed edits for rewrites the deterministic gates cannot fix.
- Offline or air-gapped: point Semgrep at a local rule file, for example `SEMGREP_CONFIG=$PWD/tests/fixtures/semgrep-rules.yml`. The default `p/python` needs internet on first use.

Load the variables into your shell for the commands below:

```bash
set -a; source .env; set +a
export API_KEY='<the API_KEY value from step 2>'
```

## 4. Verify the installation

```bash
python mcp_cumulative_repair_engine.py health
```

Expected: `"status": "OK"` and exit code 0. Exit code 1 means a required gate or the storage path is missing. The output lists which.

## 5. Run the APEX pipeline (P0 to P7, automatic and in order)

```bash
python mcp_cumulative_repair_engine.py pipeline examples/whitespace_fix.py --report-dir ./repair-reports
```

Expected: `"verdict": "VERIFIED"` and exit code 0. Open `./repair-reports/<run-id>/report.md` for the five-part delivery report. The repaired code is in `candidate.py` in the same folder.

Unfixable input (no API key set):

```bash
python mcp_cumulative_repair_engine.py pipeline examples/broken_syntax.py --report-dir ./repair-reports
```

Expected: `"verdict": "NOT_VERIFIED"` and exit code 1. The report says what to do next.

Apply a verified fix to your own file. Work on a copy first:

```bash
cp examples/whitespace_fix.py my_module.py
python mcp_cumulative_repair_engine.py repair my_module.py            # dry run: JSON report with a diff
python mcp_cumulative_repair_engine.py pipeline my_module.py --write --report-dir ./repair-reports
```

With `--write`, the pipeline first creates a checksummed backup in `REPAIR_BACKUP_DIR`. It writes only when the verdict is VERIFIED.

Check the complexity of a file (exit 1 when a function exceeds `--max`):

```bash
python mcp_cumulative_repair_engine.py complexity my_module.py --max 15
```

## 6. Run the HTTP API

```bash
python mcp_cumulative_repair_engine.py serve-http          # binds to REPAIR_HTTP_HOST:REPAIR_HTTP_PORT (127.0.0.1:8080)
```

In a second terminal:

```bash
curl -s http://127.0.0.1:8080/healthz
curl -s http://127.0.0.1:8080/readyz
curl -s -H "X-API-Key: $API_KEY" -H "Content-Type: application/json" \
  --data '{"artifact": "def add(a: int, b: int) -> int:   \n    return a + b"}' \
  http://127.0.0.1:8080/v1/repair | python -m json.tool
curl -s -H "X-API-Key: $API_KEY" http://127.0.0.1:8080/metrics | head -20
```

Stop the server with Ctrl+C. It drains in-flight requests before exiting.

The full contract is in `openapi.yaml`. You can view it in any Swagger UI or Redoc viewer.

## 7. Use it from an AI client (MCP over stdio)

Point your MCP client at the engine. Use absolute paths. For example:

```json
{
  "mcpServers": {
    "repair-engine": {
      "command": "/absolute/path/to/repair-engine/.venv/bin/python",
      "args": ["/absolute/path/to/repair-engine/mcp_cumulative_repair_engine.py", "serve"]
    }
  }
}
```

Tools exposed: `repair_to_success` and `repair_health`. Resources: `repair://experience-memory` and `repair://policies`.

## 8. Tests

```bash
python -m pytest -q
python -m pytest --cov=mcp_cumulative_repair_engine --cov-report=term-missing
```

Expected: all tests pass. The suite needs no network. A dedicated test runs a real MCP stdio handshake.

Load test (start the server first with a higher limit, for example `REPAIR_RATE_LIMIT_PER_MIN=6000`):

```bash
export REPAIR_LOAD_API_KEY="$API_KEY"
locust -f tests/load/locustfile.py --headless -u 10 -r 2 -t 60s --host http://127.0.0.1:8080
```

## 9. Containers

> Status: the container commands below were not executed in the authoring environment, because no Docker
> daemon was available there. The compose file was validated with `docker compose config`. The image build
> and scan run in the CI `image` job. Confirm them on your Docker host before relying on them.

```bash
docker build -t repair-engine:local .
docker run --rm repair-engine:local health
docker compose --profile blue up -d       # router on :8080, blue colour, reads .env
curl -s http://127.0.0.1:8080/readyz
docker compose logs -f repair-blue
docker compose down
```

Optional Redis cache shared by replicas: set `REDIS_URL=redis://redis:6379/0` in `.env`, then run
`docker compose --profile blue --profile cache up -d`.

## 10. Blue/green release with automatic rollback

```bash
export REPAIR_DEPLOY_API_KEY="$API_KEY"    # in CI, use the secret store instead
./deploy/blue-green.sh status
./deploy/blue-green.sh deploy              # builds the idle colour, gates it, switches traffic, drains the old one
./deploy/blue-green.sh rollback            # switches back to the other colour
```

If any check fails after traffic moves, the script switches back automatically and exits with code 1. If the
candidate fails before traffic moves, nothing changes.

## 11. Backups, restore and migrations (disaster recovery)

```bash
python mcp_cumulative_repair_engine.py backup                          # tar.gz with SHA-256 manifest
python mcp_cumulative_repair_engine.py restore <archive>.tar.gz --verify-only
python mcp_cumulative_repair_engine.py restore <archive>.tar.gz --target ./restored/experience.jsonl
python mcp_cumulative_repair_engine.py migrate                         # dry run: counts only
python mcp_cumulative_repair_engine.py migrate --apply                 # backup first, then upgrade
```

Exit codes: restore returns 4 when the archive fails verification. Nothing is written in that case. A
restore keeps the existing file aside as `*.pre-restore-<timestamp>`. Schedule backups with cron, for example
`0 */6 * * * cd /absolute/path/repair-engine && .venv/bin/python mcp_cumulative_repair_engine.py backup >> backup.log 2>&1`.

## 12. Exit codes (all commands)

| Code | Meaning |
| --- | --- |
| 0 | success, or VERIFIED |
| 1 | not verified (STALLED or EXHAUSTED), a health problem, or a complexity offender |
| 2 | usage error (bad path, wrong file type, missing argument) |
| 3 | HALTED by a missing requirement (for example a required gate) |
| 4 | backup integrity failure |

## 13. Troubleshooting

| You see | Cause | Fix |
| --- | --- | --- |
| `[HALT: MISSING_DATA - required gate 'semgrep' is not on PATH` | dependencies not installed in this shell | activate `.venv`, then `python -m pip install --require-hashes -r requirements-dev.txt` |
| `ModuleNotFoundError` when running tests | the venv is not active | `source .venv/bin/activate` |
| Pipeline or Semgrep hangs or fails offline | `p/python` needs internet | set `SEMGREP_CONFIG` to a local rule file |
| `401 unauthorized` | wrong or missing key | send `X-API-Key: $API_KEY`; the server must have the matching `REPAIR_API_KEY_SHA256S` digest |
| `503 auth_not_configured` | no key digests on the server | set `REPAIR_API_KEY_SHA256S` in `.env` |
| `411 length_required` | chunked upload, or no Content-Length | send a normal JSON body with Content-Length |
| `413 payload_too_large` | body above `REPAIR_MAX_BODY_BYTES` | split the artifact, or raise the limit (max 8 MiB) |
| `415 unsupported_media_type` | wrong Content-Type | send `Content-Type: application/json` |
| `422 validation_error` | unknown field, wrong type, or NUL byte | send only `artifact` and an optional `tool_definition` object |
| `429 rate_limited` | per-client limit reached | wait for `Retry-After`, or raise `REPAIR_RATE_LIMIT_PER_MIN` |
| `503 overloaded` | `REPAIR_MAX_CONCURRENT_RUNS` reached | retry after `Retry-After`, or raise the limit if CPU allows |
| `/readyz` shows `memory_storage_not_writable` | the memory folder is not writable | fix the folder permissions, or set `REPAIR_MEMORY_PATH=off` |
| `/readyz` shows `missing_required_gates:...` | a gate is absent from the image or the venv | reinstall dependencies or rebuild the image |
| `Address already in use` | port taken | `serve-http --port 8081`, or stop the other process |
| Container shows `unhealthy` | usually Semgrep cannot reach its rules | allow egress, or mount a local rule file and set `SEMGREP_CONFIG` |
| `env_file ... required` error from Compose | Compose older than 2.24 | upgrade Docker Compose |
| `newer than engine schema` during migrate | the data came from a newer engine | upgrade the engine. Never downgrade over newer data |
| Verified repair takes about 3 to 5 seconds | the gates start four tools per run | expected. Keep `REPAIR_RUN_BUDGET_S` above your worst case |

# Cumulative Repair Engine v3.0.0

An edit-only, externally verified repair engine for Python artifacts. It runs the APEX 8-phase pipeline
automatically and in a fixed order (P0 to P7). It is available as a CLI, an authenticated HTTP API, and an
MCP server for AI clients.

Only a result with status `SUCCESS` (or verdict `VERIFIED`) means every required gate passed. Ruff, Mypy,
Bandit, Semgrep, and optionally CrossHair certify each candidate. The LLM can propose edits, but it never
certifies anything.

- Setup and runbook: [QUICK_START.md](QUICK_START.md)
- HTTP contract: [openapi.yaml](openapi.yaml)
- Blueprint and decisions: [docs/PROJECT_MANIFEST.md](docs/PROJECT_MANIFEST.md)
- Every configuration variable: [.env.example](.env.example)

## How the APEX phases map to the engine

| Phase | Stage | What it does | Stops the run? |
| --- | --- | --- | --- |
| P0 | BLUEPRINT | Run manifest: input digest, pinned packages, gates, config with secrets removed | no |
| P1 | CONTEXT_ANCHORING | Validates input, loads memory, emits a state checkpoint | yes, on invalid input |
| P2 | INFRA_PREFLIGHT | Python version, required gates, storage, optional features | yes, `[HALT: MISSING_DATA - ...]` |
| P3 | DOMAIN_EXECUTION | Diagnosis-first repair loop, each candidate gate-verified | no (reports) |
| P4 | QA_SECURITY | Introduced dangerous calls or secrets (blocking), complexity and LLM judge (advisory) | blocks the verdict |
| P5 | DEPLOY_OBSERVE_RECOVER | Metrics snapshot; with `--write`, backup first, then atomic write of a verified change | no |
| P6 | CLIENT_ONBOARDING | Next actions derived from the verdict | no |
| P7 | DELIVERY | `report.json`, `report.md` (five-part format), `candidate.py` | no |

Verdicts: `VERIFIED` (exit 0), `NOT_VERIFIED` (exit 1), `HALTED` (exit 3). Every phase writes a
`[STATE CHECKPOINT: ...]` line. Phase order is checked at startup, so a broken table fails fast.

## Interfaces

| Interface | Entry point | Use it for |
| --- | --- | --- |
| CLI | `python mcp_cumulative_repair_engine.py <command>` | local use, CI, and scripts |
| HTTP API | `serve-http`, `POST /v1/repair`, `/healthz`, `/readyz`, `/metrics` | services and integrations |
| MCP | `serve` (stdio), tools `repair_to_success`, `repair_health` | AI clients |

CLI commands: `pipeline`, `repair`, `complexity`, `health`, `backup`, `restore`, `migrate`, `serve-http`,
`serve`, `demo`.

## Architecture

```
client ──▶ nginx router (edge rate limit, active colour) ──▶ repair-blue | repair-green
                                                         │
                       RepairRequestHandler: route ▸ rate limit ▸ API key ▸ Content-Type ▸ Content-Length
                       ▸ body limit ▸ strict schema ▸ concurrency slot ▸ orchestrator
                                                         │
  orchestrator loop:  verify (Ruff, Mypy, Bandit in parallel; Semgrep, CrossHair after they pass)
                      ▸ diagnose (fingerprinted, single-line) ▸ gather knowledge (memory + Qdrant index,
                        optional web via SSRF-guarded fetch, cache) ▸ plan (Ruff autofix, LLM exact-match
                        edits, guardrail diff, P1 change bound) ▸ record cards with outcomes
                                                         │
  storage:  experience.jsonl (source of truth) ▸ .archive.jsonl ▸ .quarantine.jsonl   (never deleted)
            optional Redis cache · metrics (/metrics) · JSON logs (stderr) · optional Sentry
```

Design choices that matter for operations:

- **Fail closed.** A missing required gate halts the pipeline, and readiness fails. The API answers 503 when no
  key digests are configured. A gate that cannot parse its input is a failure, not a pass.
- **Graceful degradation.** Without Redis, the in-process cache is used. Without the vector index, lexical
  retrieval is used. Without web or LLM access, deterministic gates still run. Without Sentry, nothing changes.
- **Cumulative memory.** Evicted cards are archived, unreadable records are quarantined, and migrations keep
  unknown fields under `extra`.

## Security

- Non-root UID 10001, read-only root filesystem, all Linux capabilities dropped, `no-new-privileges`, and CPU,
  memory and PID limits in the compose file.
- API keys are stored only as SHA-256 digests and compared in constant time. Raw IP addresses never appear in logs.
- Strict request schema, size limits enforced before reading the body, and per-client token-bucket rate limits.
- Guardrails: a repair may not introduce `eval`, `exec`, `subprocess`, `socket`, `pickle` or similar constructs,
  and may not introduce a secret.
- Web retrieval fetches only public https hosts and validates each redirect hop. Queries contain no source code.

## Observability

- JSON log events on stderr (`RUN_STARTED`, `APEX_PHASE`, `HTTP_ACCESS`, and others). The stdout stream stays
  clean for the MCP protocol and CLI output.
- `/metrics` (Prometheus text format): runs by status, gate failures by layer, LLM requests, tokens and
  cost, cache hits, guardrail rejections, pipeline verdicts, HTTP requests, latency histogram, in-flight gauge.
- `/healthz` (liveness) and `/readyz` (readiness, with reasons). Compose and the deploy script both use readiness.
- Optional Sentry, enabled by `SENTRY_DSN`, with `send_default_pii` disabled.

## Operations and disaster recovery

- `backup` writes a tar.gz with a SHA-256 manifest and keeps `REPAIR_BACKUP_KEEP` archives.
- `restore --verify-only` checks every checksum before anything is written. Restoring keeps the previous files aside.
- `migrate` is a dry run by default. `--apply` makes a backup first, upgrades legacy rows, and quarantines
  unmigratable rows instead of deleting them.
- `--write` creates a checksummed backup of the target before any change is written.
- Blue/green releases with automatic rollback: `deploy/blue-green.sh`.

## Measured behaviour (this environment, 4 vCPU sandbox)

| Scenario | Result |
| --- | --- |
| Verified repair, typical small file | about 3.9 s median (four gate processes start per run) |
| Stalled repair (syntax error, no LLM) | about 0.2 s |
| Locust, 5 users, 15 s, mixed traffic | 29 requests, 0 failures |
| Graceful shutdown on SIGTERM | drains and exits; 0 internal errors in the log |
| Test suite, locked environment | 155 tests pass, coverage 86 percent |
| Engine complexity (worst function) | 23 (gate 25) |

Performance guidance: the verified path is dominated by starting the external gates. For higher throughput, run
more replicas, lower `REPAIR_MAX_CONCURRENT_RUNS` per replica to match CPU, or keep gate processes warm.

## Testing

```bash
python -m pytest -q                                  # unit, integration, API, CLI, MCP stdio
python -m pytest --cov=mcp_cumulative_repair_engine  # coverage (CI gate: 80 percent)
```

CI (`.github/workflows/repair-engine-ci.yml`) runs format, lint, mypy, tests, complexity, shellcheck, OpenAPI
validation, Bandit, Semgrep, pip-audit, Terraform validate, the image build with a Trivy scan, a ZAP baseline
DAST scan, a Locust smoke test, and a gated blue/green deploy on `main`.

## Limitations and decisions to review

- **Semgrep requires its rules.** The default `p/python` needs internet on first use. Use a local rule file for
  air-gapped setups. Semgrep's own dependency pins `mcp` to 1.29.0, so the locked MCP line is 1.x. The code also
  supports mcp 2.x.
- **Gate startup cost.** About 4 seconds per verified repair (see the table above).
- **Unverified in the authoring environment:** Docker image build and runtime, the blue/green release against a real
  daemon, the third-party GitHub Actions versions (`trivy-action`, `action-baseline`), Terraform apply, and the
  ZAP `stable` image tag. Each has a CI job that confirms it. Pin the ZAP image and the base-image digest after
  the first run.
- **No external vector database.** Retrieval uses Qdrant in local in-memory mode, rebuilt from JSONL at start.
  It serves a bounded corpus (500 cards). Move to a server-side Qdrant for a larger corpus.
- **DNS rebinding** is not blocked by the web guard. Add egress filtering at the network layer for strict environments.

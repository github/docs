# [PROJECT_MANIFEST] Cumulative Repair Engine v3.0.0

Phase 0 blueprint of the APEX pipeline as implemented. It describes the repository as it stands. The
approval gate was waived because automatic execution was requested. This manifest is still available
for review before any production release.

## 1. Tech stack (pinned)

| Layer | Choice | Pin (source of truth) |
| --- | --- | --- |
| Language | Python 3.13.18 | `Dockerfile` (`python:3.13.18-slim-bookworm`), `ci` `PYTHON_VERSION` |
| MCP server | `mcp` 1.29.0 (FastMCP; the engine also supports mcp 2.x MCPServer) | `requirements.txt` (semgrep pins mcp 1.29.0) |
| HTTP client | `httpx` 0.29.0 | `requirements.txt` |
| HTML parsing | `beautifulsoup4` 4.15.0 | `requirements.txt` |
| Vector index (RAG) | `qdrant-client` 1.20.0, in-memory local mode | `requirements.txt` |
| Cache | in-process TTL LRU; `redis` 8.2.0 client against Redis 7.4.2 | `requirements.txt`, `docker-compose.yml` |
| APM | `sentry-sdk` 2.77.0 (optional, DSN-gated) | `requirements.txt` (3.x removed the options used) |
| Gates (P4) | `ruff` 0.17.6, `mypy` 2.4.1, `bandit` 1.9.4, `semgrep` 1.187.0, `crosshair` (optional) | `requirements.txt` |
| Tests | `pytest` 9.2.0, `pytest-cov` 7.1.0, `fakeredis` 2.41.0 | `requirements-dev.txt` |
| Load test | `locust` 2.47.0 (k6 not used: its binary is not installable here) | `requirements-dev.txt` |
| Contract | OpenAPI 3.1.0 validated by `openapi-spec-validator` 0.8.5 | `openapi.yaml` |
| Security scans | Bandit (SAST), Semgrep `p/python` (SAST), `pip-audit` 2.10.1, Trivy (image) | `repair-engine-ci.yml` |
| IaC | Terraform 1.9.8, `kreuzwerker/docker` 3.9.0 | `infra/terraform/versions.tf` |
| Runtime | Docker Compose v2.24+, `nginx` 1.27.5-alpine (router) | `docker-compose.yml` |
| Dependency lock | pip-tools, `--generate-hashes`, installed with `--require-hashes` | `requirements*.in` to `requirements*.txt` |

## 2. Directory tree

```
.github/
  actionlint.yaml                      declares the self-hosted "docker" runner label
  workflows/repair-engine-ci.yml       quality, security, infrastructure, image, DAST, deploy
repair-engine/
  mcp_cumulative_repair_engine.py      the engine: one script, APEX P0 to P7, MCP, HTTP, CLI
  openapi.yaml                         HTTP contract (OpenAPI 3.1)
  README.md  QUICK_START.md
  .env.example                         every variable the engine reads, with safe defaults
  requirements.in  requirements.txt    runtime, hash-locked
  requirements-dev.in  requirements-dev.txt   dev, test, security, hash-locked
  Dockerfile  .dockerignore            multi-stage, non-root, health-checked image
  docker-compose.yml                   blue and green services, router, optional Redis
  deploy/blue-green.sh                 release with gates and automatic rollback
  deploy/nginx/nginx.conf              edge router with request-time backend resolution
  deploy/nginx/active-upstream.conf    active colour, written atomically by the script
  infra/terraform/*.tf                 shared infrastructure (network, volumes, optional Redis)
  tests/conftest.py                    isolation fixtures (no network, no home directory)
  tests/test_core.py                   policy, sanitising, diagnosis, guardrails, complexity, config
  tests/test_memory.py                 persistence, migration, quarantine, eviction, index parity
  tests/test_llm_and_cache.py          retries, Retry-After, usage, cost, cache, judge, Redis
  tests/test_pipeline.py               phase order, halts, QA blocking, backup-before-write
  tests/test_api.py                    auth, limits, schema, rate limit, concurrency, readiness
  tests/test_ops_and_cli.py            backup, verified restore, migration, exit codes
  tests/test_gates_and_mcp.py          gate fail-closed paths, telemetry, MCP stdio handshake
  tests/fixtures/semgrep-rules.yml     offline Semgrep rule used by the tests
  tests/load/locustfile.py             mixed-traffic load profile
  examples/                            quick-start inputs
  docs/PROJECT_MANIFEST.md             this file
  .gitignore
```

## 3. Database schema (experience memory, JSONL, schema version 1)

Source of truth: `experience.jsonl`. Evicted records go to `experience.archive.jsonl`. Unreadable records go
to `experience.quarantine.jsonl`. Nothing is deleted.

| Field | Type | Constraint and index |
| --- | --- | --- |
| `card_id` | string | unique key, in-memory dictionary index |
| `symptom_signature` | string | indexed for retrieval (vector index plus lexical tokens) |
| `fingerprint` | string(16) | stable diagnosis id (line numbers removed) |
| `root_cause` | string | single line, at most 500 characters |
| `fix_strategy` | string | the actions taken, for example `ruff_autofix` |
| `patch_digest` | string(16) | SHA-256 prefix of the candidate; part of the dedupe key |
| `verification_evidence` | string | single line, redacted |
| `outcome` | enum | PENDING, RESOLVED, UNRESOLVED, NO_EDIT, INTERRUPTED, UNKNOWN |
| `source_url` | string or null | https only |
| `created_at` | float | epoch seconds, used as the tiebreaker |
| `schema_version` | int | 1. Older rows are upgraded by `migrate` |
| `extra` | object | unknown fields preserved, never dropped |

Dedupe key: (`symptom_signature`, `patch_digest`). Maximum 500 live cards; eviction is oldest first.
Vector index: Qdrant collection `experience_cards`, cosine, dimension 512, rebuilt from JSONL at start.
The vector index only narrows candidates, and lexical overlap plus outcome bonus makes the final ranking.

## 4. API contracts

| Method and path | Auth | Rate limit | Body limit | Notes |
| --- | --- | --- | --- | --- |
| `POST /v1/repair` | API key | per client, token bucket (`REPAIR_RATE_LIMIT_PER_MIN`, default 60) | 1 MiB (`REPAIR_MAX_BODY_BYTES`) | strict JSON schema; 503 when `REPAIR_MAX_CONCURRENT_RUNS` is reached |
| `GET /metrics` | API key | same bucket | none | Prometheus text 0.0.4 |
| `GET /healthz` | none | not limited | none | liveness |
| `GET /readyz` | none | not limited | none | fails closed: draining, missing gate, storage, or no key digests |

Authentication: `X-API-Key` or `Authorization: Bearer`. Only SHA-256 digests of keys are configured,
compared in constant time. With no digests, the protected routes answer 503 (fail closed).
Full specification: `openapi.yaml`.

## 5. Security plan (zero trust)

- Least privilege: non-root UID 10001, read-only root filesystem, `cap_drop: ALL`, `no-new-privileges`,
  memory, CPU and PID limits, and an isolated bridge network.
- Input validation: strict JSON schema, unknown fields rejected, NUL bytes rejected, size limits applied
  before the body is read, Content-Type and Content-Length enforced, slow clients time out.
- Secrets: environment or secret store only. Keys are stored as digests. Logs carry a hashed client id and
  never the raw IP address. Secrets are redacted from evidence, logs and prompts.
- SSRF: web retrieval allows https public hosts only, validates every redirect hop, and sends queries that
  contain no source text.
- Guardrails (P6): repairs may not introduce dangerous calls or imports, or new secrets (AST diff).
- DDoS mitigation: edge rate limit in nginx (30 r/s per IP) plus application token bucket, LRU-bounded
  client table, concurrency cap, and fast 503 under overload.
- Supply chain: hash-locked dependencies, Bandit and Semgrep SAST, `pip-audit`, Trivy image scan with a
  CRITICAL and HIGH gate.

## 6. AI plan

- RAG: retrieval over experience cards through a Qdrant vector index, reranked by lexical overlap and a
  resolved or unresolved outcome bonus. Web snippets are an optional, untrusted supplement.
- Guardrails: AST-based introduced-construct check on every LLM proposal. Exact-match edits only, with
  a unique-match rule, a secret check on replacements, and the P1 change bound.
- LLM-as-a-judge: advisory score and rationale recorded in P4. It never changes the verdict (P4 law).
- Token and latency optimisation: prompt clipping (60k characters), response cache keyed by model and
  prompt, per-run token, latency and cost accounting (cost when prices are configured), and bounded retries
  with jitter that honour `Retry-After`.
- Evaluation: the test suite includes stubbed model responses (MockTransport) for retries, usage, cache
  hits and rejection paths.

## 7. IaC plan

- Terraform manages the shared infrastructure on one Docker host: network, data and backup volumes, and an
  optional Redis (`create_redis`). It is validated and planned in CI.
- Docker Compose manages the application containers. `deploy/blue-green.sh` owns the release switch, so
  Terraform and the release flow never manage the same container.
- Remote hosts are reached through `docker_host` (ssh or TLS). Cloud providers are not selected here, which
  is a client decision (see section 10).

## 8. CI/CD and deployment plan (blue/green)

Pipeline `repair-engine-ci.yml`:
1. quality: format, lint, mypy, tests with an 80 percent coverage gate, complexity gate (max 25), shellcheck,
   OpenAPI validation.
2. security: Bandit (medium and higher fails), Semgrep `p/python`, `pip-audit` on the hash-locked file.
3. infrastructure: Terraform format and validate.
4. image: build, Trivy scan (CRITICAL and HIGH with a fix fail), export artifact.
5. dast: start a hardened container, OWASP ZAP baseline, Locust smoke test.
6. deploy (main only, protected `production` environment, self-hosted docker runner): blue/green.

`deploy/blue-green.sh deploy`: build the idle colour, wait for healthy, run an in-container authenticated
repair (must be SUCCESS), switch the router, verify through the router, drain the old colour. Any failure
after the switch rolls traffic back to the previous colour and stops the candidate. The control flow was
exercised with docker and curl shims in this environment (6 scenarios). It has not run against a real
Docker daemon yet.

## 9. File build order (as implemented)

1. `mcp_cumulative_repair_engine.py`: header and imports; section 0 constants and logger (kept from v2);
   0.1 text safety (kept); 0.2 configuration; 0.3 observability; 1 policy (kept); 2 taxonomy (kept);
   3 gates (kept); 3.1 QA primitives; 4 memory; 5 web and cache; 6 LLM; 7 planner; 8 tool integrator (kept);
   9 orchestrator; 10 APEX pipeline; 11 HTTP API; 12 MCP server; 13 operations; 14 CLI.
2. `requirements.in`, then `requirements-dev.in`, then the locks (`pip-compile --generate-hashes`).
3. `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `deploy/nginx/*`, `deploy/blue-green.sh`.
4. `.env.example`, `openapi.yaml`.
5. `tests/` (conftest first, then suites), `tests/load/locustfile.py`.
6. `infra/terraform/*`, `.github/workflows/repair-engine-ci.yml`, `.github/actionlint.yaml`.
7. `README.md`, `QUICK_START.md`, `docs/PROJECT_MANIFEST.md`.

## 10. Assumptions and client inputs

Assumptions made so the work could run automatically (each one is reversible):
- A single Docker host is the target. Cloud provider, region and DNS are not chosen.
- The gates are the default required set: ruff, mypy, bandit and semgrep.
- No UI exists, so the accessibility and internationalisation laws apply to the CLI output (plain English
  ASCII text, machine-readable JSON, and documented exit codes) and not to a visual interface.
- Snyk and SonarQube are not used. Their roles are covered by Bandit, Semgrep and pip-audit. Add Snyk with
  a `SNYK_TOKEN` secret if a licence is available.
- Datadog is not used. Sentry is the optional APM, and it is off without a DSN.
- The Pinecone or Qdrant choice is Qdrant, running in-memory inside the process.

Required from the client before production:
- Cloud or host target, hostname, and TLS termination (or a reverse proxy in front of the router).
- API key digests (`REPAIR_API_KEY_SHA256S`) and the deployment secret `REPAIR_DEPLOY_API_KEY`.
- Pinned base-image digests (the CI job `docker buildx imagetools inspect` step) and the GitHub
  `production` environment with a self-hosted docker runner labelled `docker`.
- Optional: `SENTRY_DSN`, `ANTHROPIC_API_KEY`, `REDIS_URL`, and the price variables for cost reporting.

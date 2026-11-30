"""HTTP API: auth, content negotiation, body limits, strict schema, rate limits, concurrency, readiness, metrics."""

from __future__ import annotations

import json
import threading
from collections.abc import Callable, Iterator
from typing import Any

import httpx
import pytest
from conftest import BROKEN_SOURCE, TEST_API_KEY, TYPED_SOURCE, engine

AUTH = {"X-API-Key": TEST_API_KEY}


@pytest.fixture
def running_server(make_config: Callable[..., Any]) -> Callable[..., Any]:
    """Start a real server on an ephemeral port. Returns a factory so each test can choose its config."""
    servers: list[Any] = []

    def _start(**overrides: Any) -> tuple[str, Any]:
        state = engine.build_server_state(make_config(**overrides))
        server = engine.RepairHTTPServer(("127.0.0.1", 0), state)
        thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        thread.start()
        servers.append((server, thread))
        return f"http://127.0.0.1:{server.server_address[1]}", state

    yield _start
    for server, thread in servers:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


@pytest.fixture
def client() -> Iterator[httpx.Client]:
    with httpx.Client(timeout=60.0) as http:
        yield http


def _post(client: httpx.Client, base: str, payload: Any, headers: dict[str, str] | None = None) -> httpx.Response:
    merged = {"Content-Type": "application/json", **AUTH, **(headers or {})}
    return client.post(f"{base}/v1/repair", content=json.dumps(payload).encode("utf-8"), headers=merged)


def test_liveness_needs_no_auth(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    response = client.get(f"{base}/healthz")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_security_headers_and_request_id_are_present(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    response = client.get(f"{base}/healthz", headers={"X-Request-ID": "trace-123"})
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'"
    assert response.headers["x-request-id"] == "trace-123"


def test_malformed_request_id_is_replaced(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    response = client.get(f"{base}/healthz", headers={"X-Request-ID": "bad id with spaces and \x01"})
    assert response.headers["x-request-id"] != "bad id with spaces"
    assert len(response.headers["x-request-id"]) == 32


def test_readiness_reports_auth_and_draining(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, state = running_server()
    assert client.get(f"{base}/readyz").status_code == 200
    state.draining.set()
    response = client.get(f"{base}/readyz")
    assert response.status_code == 503
    assert "draining" in response.json()["reasons"]


def test_readiness_fails_closed_without_api_keys(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server(api_key_sha256=())
    response = client.get(f"{base}/readyz")
    assert response.status_code == 503
    assert "auth_not_configured" in response.json()["reasons"]


def test_repair_requires_a_valid_key(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    body = {"artifact": TYPED_SOURCE}
    no_key = client.post(f"{base}/v1/repair", json=body)
    assert no_key.status_code == 401
    assert no_key.headers["www-authenticate"].startswith("Bearer")
    wrong = _post(client, base, body, {"X-API-Key": "wrong-key"})
    assert wrong.status_code == 401


def test_bearer_token_is_accepted(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    response = client.get(f"{base}/metrics", headers={"Authorization": f"Bearer {TEST_API_KEY}"})
    assert response.status_code == 200


def test_no_keys_configured_returns_503_not_open_access(
    running_server: Callable[..., Any],
    client: httpx.Client,
) -> None:
    base, _state = running_server(api_key_sha256=())
    response = client.get(f"{base}/metrics", headers=AUTH)
    assert response.status_code == 503
    assert response.json()["error"] == "auth_not_configured"


def test_metrics_exposition_requires_auth(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    assert client.get(f"{base}/metrics").status_code == 401
    text = client.get(f"{base}/metrics", headers=AUTH)
    assert text.status_code == 200
    assert "# TYPE repair_http_requests_total counter" in text.text


def test_wrong_content_type_is_415(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    response = client.post(f"{base}/v1/repair", content=b"{}", headers={"Content-Type": "text/plain", **AUTH})
    assert response.status_code == 415


def test_chunked_body_is_411(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()

    def chunks() -> Iterator[bytes]:
        yield b'{"artifact": "x = 1"}'

    response = client.post(
        f"{base}/v1/repair",
        content=chunks(),
        headers={"Content-Type": "application/json", **AUTH},
    )
    assert response.status_code == 411


def test_oversized_body_is_413_before_reading(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server(max_body_bytes=4096)
    response = _post(client, base, {"artifact": "x" * 5000})
    assert response.status_code == 413


@pytest.mark.parametrize(
    ("body", "expected_status"),
    [
        (b"{not json", 400),
        (b"\xff\xfe\x00", 400),
        (b"[1, 2]", 422),
        (b'{"artifact": 5}', 422),
        (b'{"artifact": "x = 1", "extra": true}', 422),
        (b'{"artifact": "x = 1", "tool_definition": "nope"}', 422),
        (b'{"artifact": "a\\u0000b"}', 422),
    ],
)
def test_strict_schema_rejects_bad_payloads(
    running_server: Callable[..., Any],
    client: httpx.Client,
    body: bytes,
    expected_status: int,
) -> None:
    base, _state = running_server()
    response = client.post(f"{base}/v1/repair", content=body, headers={"Content-Type": "application/json", **AUTH})
    assert response.status_code == expected_status
    assert "error" in response.json()


def test_unknown_field_error_is_truncated_and_sanitised(
    running_server: Callable[..., Any],
    client: httpx.Client,
) -> None:
    base, _state = running_server()
    payload = {"artifact": "x = 1", **{f"field{i}\n{'z' * 200}": 1 for i in range(8)}}
    response = _post(client, base, payload)
    assert response.status_code == 422
    message = response.json()["message"]
    assert "\n" not in message and len(message) < 400


def test_unknown_route_and_wrong_method(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    assert client.get(f"{base}/nope").status_code == 404
    wrong = client.get(f"{base}/v1/repair", headers=AUTH)
    assert wrong.status_code == 405
    assert wrong.headers["allow"] == "POST"
    assert client.delete(f"{base}/healthz").status_code == 405


def test_successful_repair_returns_verified_report(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server()
    response = _post(client, base, {"artifact": TYPED_SOURCE})
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "SUCCESS"
    assert body["final_artifact"].endswith("return a + b\n")
    assert body["request_id"] == response.headers["x-request-id"]


def test_unverified_repair_is_200_with_status_not_an_http_error(
    running_server: Callable[..., Any],
    client: httpx.Client,
) -> None:
    base, _state = running_server()
    response = _post(client, base, {"artifact": BROKEN_SOURCE})
    assert response.status_code == 200
    assert response.json()["status"] == "STALLED"


def test_rate_limit_returns_429_with_retry_after(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, _state = running_server(rate_limit_per_min=2)
    assert client.get(f"{base}/metrics", headers=AUTH).status_code == 200
    assert client.get(f"{base}/metrics", headers=AUTH).status_code == 200
    limited = client.get(f"{base}/metrics", headers=AUTH)
    assert limited.status_code == 429
    assert int(limited.headers["retry-after"]) >= 1
    assert client.get(f"{base}/healthz").status_code == 200  # probes are never rate limited


def test_saturated_concurrency_slots_return_503(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, state = running_server(max_concurrent_runs=1)
    assert state.slots.acquire(blocking=False)
    try:
        response = _post(client, base, {"artifact": TYPED_SOURCE})
    finally:
        state.slots.release()
    assert response.status_code == 503
    assert response.headers["retry-after"] == "1"


def test_limiter_bounds_memory_and_refills() -> None:
    limiter = engine.RateLimiter(rate_per_min=60, max_clients=2)
    assert limiter.allow("a", now=0.0)[0] is True
    for _ in range(59):
        limiter.allow("a", now=0.0)
    allowed, retry_after = limiter.allow("a", now=0.0)
    assert allowed is False and retry_after > 0
    assert limiter.allow("a", now=2.0)[0] is True  # refilled after two seconds at 1 token/second
    limiter.allow("b", now=0.0)
    limiter.allow("c", now=0.0)
    assert len(limiter._buckets) == 2  # noqa: SLF001 - verifying the memory bound itself


def test_request_handler_never_leaks_tracebacks(running_server: Callable[..., Any], client: httpx.Client) -> None:
    base, state = running_server()

    async def explode(artifact: str, tool_def: Any = None) -> dict[str, Any]:
        raise RuntimeError("internal detail that must not leak")

    state.orchestrator.run = explode  # type: ignore[method-assign]
    response = _post(client, base, {"artifact": TYPED_SOURCE})
    assert response.status_code == 500
    assert response.json()["error"] == "internal_error"
    assert "internal detail" not in response.text

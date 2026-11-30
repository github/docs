"""LLM proposer (retries, Retry-After, usage, cost, cache, judge) and cache backends. No network: MockTransport only."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Callable
from typing import Any

import fakeredis
import httpx
import pytest
from conftest import engine

ANSWER = {"edits": [{"old": "def broken(:\n    return x\n", "new": "def broken() -> int:\n    return 1\n"}]}


def _message(text: str, input_tokens: int = 100, output_tokens: int = 20) -> dict[str, Any]:
    return {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "content": [{"type": "text", "text": text}],
        "usage": {"input_tokens": input_tokens, "output_tokens": output_tokens},
    }


class Recorder:
    """Scripted responses for MockTransport. Records every request and every simulated sleep."""

    def __init__(self, responses: list[httpx.Response | Exception]) -> None:
        self._responses = list(responses)
        self.requests = 0
        self.sleeps: list[float] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests += 1
        item = self._responses.pop(0) if len(self._responses) > 1 else self._responses[0]
        if isinstance(item, Exception):
            raise item
        return item

    async def sleep(self, delay: float) -> None:
        self.sleeps.append(delay)


def _repairer(
    make_config: Callable[..., Any],
    recorder: Recorder,
    cache: Any = None,
    **overrides: Any,
) -> Any:
    config = make_config(llm_api_key="test-anthropic-key-0123456789", **overrides)
    return engine.LLMRepairer(
        config,
        cache or engine.TTLCache(),
        transport=httpx.MockTransport(recorder.handler),
        sleep=recorder.sleep,
    )


def _diagnoses() -> list[Any]:
    report = {
        "failures": [
            {
                "layer": "RUFF",
                "kind": "finding",
                "reason": "artifact.py:1:12: invalid-syntax: Expected a parameter",
                "evidence": "",
            }
        ]
    }
    return engine.FailureDiagnoser().diagnose(report)


def test_successful_proposal_records_tokens_and_uses_cache(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.Response(200, json=_message(json.dumps(ANSWER)))])
    cache = engine.TTLCache()
    repairer = _repairer(make_config, recorder, cache=cache)
    usage = engine.LLMUsage()
    first = asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage))
    second = asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage))
    assert first == second
    assert len(first) == 1
    assert recorder.requests == 1, "second identical prompt must be served from cache"
    assert usage.input_tokens == 100 and usage.output_tokens == 20
    assert usage.cache_hits == 1
    assert usage.as_dict()["cost_usd"] is None  # no price configured


def test_cost_is_computed_when_prices_are_configured(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.Response(200, json=_message(json.dumps(ANSWER), 1_000_000, 500_000))])
    repairer = _repairer(make_config, recorder, llm_price_input_per_mtok=3.0, llm_price_output_per_mtok=15.0)
    usage = engine.LLMUsage()
    asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage))
    assert usage.cost_usd == pytest.approx(3.0 + 7.5)
    assert usage.as_dict()["cost_usd"] == pytest.approx(10.5)


def test_rate_limit_is_retried_and_honours_retry_after(make_config: Callable[..., Any]) -> None:
    recorder = Recorder(
        [
            httpx.Response(429, headers={"retry-after": "7"}, json={"error": "rate"}),
            httpx.Response(200, json=_message(json.dumps(ANSWER))),
        ]
    )
    repairer = _repairer(make_config, recorder)
    usage = engine.LLMUsage()
    edits = asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage))
    assert len(edits) == 1
    assert recorder.requests == 2
    assert recorder.sleeps and recorder.sleeps[0] >= 7.0
    assert usage.failures == 1 and usage.requests == 2


def test_overload_gives_up_after_max_retries(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.Response(529, json={"error": "overloaded"})])
    repairer = _repairer(make_config, recorder, llm_max_retries=2)
    usage = engine.LLMUsage()
    assert asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage)) == []
    assert recorder.requests == 3
    assert len(recorder.sleeps) == 2


def test_client_error_is_not_retried(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.Response(400, json={"error": "bad request"})])
    repairer = _repairer(make_config, recorder)
    assert asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], engine.LLMUsage())) == []
    assert recorder.requests == 1
    assert recorder.sleeps == []


def test_transport_errors_are_retried_then_reported(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.ConnectError("refused")])
    repairer = _repairer(make_config, recorder, llm_max_retries=1)
    usage = engine.LLMUsage()
    assert asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage)) == []
    assert recorder.requests == 2
    assert usage.failures == 2


def test_invalid_json_from_api_is_a_failure_not_a_crash(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.Response(200, content=b"<html>proxy page</html>")])
    repairer = _repairer(make_config, recorder)
    usage = engine.LLMUsage()
    assert asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], usage)) == []
    assert usage.failures == 1


def test_judge_is_advisory_and_parsed(make_config: Callable[..., Any]) -> None:
    verdict = json.dumps({"score": 8, "rationale": "Fixes the syntax error without side effects."})
    recorder = Recorder([httpx.Response(200, json=_message(verdict))])
    repairer = _repairer(make_config, recorder)
    result = asyncio.run(repairer.judge("a", "b", ["cause"], engine.LLMUsage()))
    assert result == {
        "advisory": True,
        "model": repairer.model,
        "score": 8,
        "rationale": "Fixes the syntax error without side effects.",
    }


def test_disabled_llm_makes_no_requests(make_config: Callable[..., Any]) -> None:
    recorder = Recorder([httpx.Response(200, json=_message("{}"))])
    config = make_config(llm_api_key=None)
    repairer = engine.LLMRepairer(config, engine.TTLCache(), transport=httpx.MockTransport(recorder.handler))
    assert repairer.enabled is False
    assert asyncio.run(repairer.propose_edits(engine.DEMO_SAMPLE, _diagnoses(), [], engine.LLMUsage())) == []
    assert recorder.requests == 0


def test_backoff_is_capped_and_jittered() -> None:
    delays = [engine.LLMRepairer._backoff_delay(attempt, None) for attempt in range(10)]
    assert max(delays) <= engine.BACKOFF_CAP_S + 0.25
    assert engine.LLMRepairer._backoff_delay(0, "999") == engine.RETRY_AFTER_CAP_S
    assert engine.LLMRepairer._backoff_delay(0, "not-a-number") < 1.0


# ---- Cache backends -------------------------------------------------------------------------------------------


def test_ttl_cache_expires_entries(monkeypatch: pytest.MonkeyPatch) -> None:
    cache = engine.TTLCache(max_entries=8)
    clock = [1000.0]
    monkeypatch.setattr(engine.time, "monotonic", lambda: clock[0])
    cache.set("k", "v", 60)
    assert cache.get("k") == "v"
    clock[0] += 61
    assert cache.get("k") is None


def test_ttl_cache_is_bounded_lru() -> None:
    cache = engine.TTLCache(max_entries=2)
    cache.set("a", "1", 60)
    cache.set("b", "2", 60)
    assert cache.get("a") == "1"  # refresh a
    cache.set("c", "3", 60)  # evicts b, the least recently used
    assert cache.get("b") is None
    assert cache.get("a") == "1" and cache.get("c") == "3"


def test_redis_cache_round_trip_with_fake_redis() -> None:
    cache = engine.RedisCache(fakeredis.FakeRedis())
    cache.set("web:key", '[{"title": "x"}]', 60)
    assert cache.get("web:key") == '[{"title": "x"}]'
    assert cache.get("missing") is None


def test_redis_cache_degrades_to_miss_on_outage() -> None:
    class Broken:
        def get(self, key: str) -> None:
            raise ConnectionError("down")

        def set(self, key: str, value: str, ex: int) -> None:
            raise ConnectionError("down")

    cache = engine.RedisCache(Broken())
    assert cache.get("k") is None
    cache.set("k", "v", 60)  # must not raise


def test_build_cache_falls_back_when_redis_is_unreachable(make_config: Callable[..., Any]) -> None:
    config = make_config(redis_url="redis://127.0.0.1:1/0")
    assert engine.build_cache(config).name == "memory"


def test_build_cache_uses_memory_without_url(make_config: Callable[..., Any]) -> None:
    assert engine.build_cache(make_config(redis_url=None)).name == "memory"

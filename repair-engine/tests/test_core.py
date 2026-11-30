"""Unit tests for pure engine logic: policy, sanitising, diagnosis, guardrails, complexity, migration, config."""

from __future__ import annotations

import pytest
from conftest import engine

# ---- P1: edit bounds -------------------------------------------------------------------------------------


def test_policy_accepts_small_edit_and_rejects_full_rewrite() -> None:
    policy = engine.PolicyState(max_edit_ratio=0.6)
    original = "\n".join(f"line_{i} = {i}" for i in range(30)) + "\n"
    small = original.replace("line_3 = 3", "line_3 = 33")
    rewrite = "\n".join(f"other_{i} = {i}" for i in range(30)) + "\n"
    assert policy.check_edit_bounds(original, small)[0] is True
    accepted, message = policy.check_edit_bounds(original, rewrite)
    assert accepted is False
    assert "P1_REJECTED" in message
    assert len(policy.violations) == 1


def test_policy_allows_pure_additions() -> None:
    policy = engine.PolicyState(max_edit_ratio=0.1)
    original = "a = 1\n"
    assert policy.check_edit_bounds(original, original + "b = 2\n" * 50)[0] is True


# ---- P1: exact edits and LLM output parsing ---------------------------------------------------------------


def test_exact_edits_apply_only_on_unique_match() -> None:
    text = "a = 1\nb = 1\n"
    out, outcomes = engine.apply_exact_edits(text, [{"old": "a = 1", "new": "a = 2"}])
    assert out == "a = 2\nb = 1\n"
    assert outcomes[0]["status"] == "applied"
    out, outcomes = engine.apply_exact_edits("x\nx\n", [{"old": "x", "new": "y"}])
    assert out == "x\nx\n"
    assert outcomes[0]["reason"] == "match_count=2"


def test_exact_edits_reject_secret_in_replacement() -> None:
    text = "a = 1\n"
    out, outcomes = engine.apply_exact_edits(text, [{"old": "a = 1", "new": 'k = "AKIAABCDEFGHIJKLMNOP"'}])
    assert out == text
    assert outcomes[0]["reason"] == "secret_pattern_in_replacement"


def test_exact_edits_reject_empty_old_text() -> None:
    out, outcomes = engine.apply_exact_edits("abc\n", [{"old": "", "new": "x"}])
    assert out == "abc\n"
    assert outcomes[0]["status"] == "rejected"


def test_parse_llm_edits_extracts_json_and_drops_malformed() -> None:
    text = 'Here you go:\n```json\n{"edits":[{"old":"a","new":"b"},{"bad":1},{"old":2,"new":"x"}]}\n```'
    assert engine.parse_llm_edits(text) == [{"old": "a", "new": "b"}]
    assert engine.parse_llm_edits("no json here") == []
    assert engine.parse_llm_edits('{"edits": "not a list"}') == []


def test_parse_judge_clamps_score_and_rejects_booleans() -> None:
    assert engine.parse_judge('{"score": 42, "rationale": "fine"}') == {"score": 10, "rationale": "fine"}
    assert engine.parse_judge('{"score": -3, "rationale": ""}') == {"score": 0, "rationale": ""}
    assert engine.parse_judge('{"score": true}') is None
    assert engine.parse_judge("not json") is None


# ---- Text safety --------------------------------------------------------------------------------------------


def test_single_line_sanitiser_removes_newlines_and_control_characters() -> None:
    cleaned = engine.to_single_line("alpha\n# injected\r\x07beta\u2028gamma", 200)
    assert "\n" not in cleaned and "\r" not in cleaned and "\x07" not in cleaned and "\u2028" not in cleaned
    assert cleaned == "alpha # injected beta gamma"


def test_single_line_truncates_with_marker() -> None:
    assert engine.to_single_line("x" * 50, 10) == "xxxxxxx..."


def test_redaction_hides_secrets() -> None:
    text = 'token = "abcdefghijklmnop"  and AKIAABCDEFGHIJKLMNOP'
    redacted = engine.redact(text)
    assert "abcdefghijklmnop" not in redacted
    assert "AKIAABCDEFGHIJKLMNOP" not in redacted
    assert "[REDACTED]" in redacted


@pytest.mark.parametrize(
    ("artifact", "expected_error"),
    [
        ("", "non-empty"),
        ("   ", "non-empty"),
        ("a\x00b", "NUL"),
        (123, "non-empty"),
        ("a" * (engine.MAX_ARTIFACT_BYTES + 1), "exceeds"),
    ],
)
def test_validate_artifact_rejects_invalid_input(artifact: object, expected_error: str) -> None:
    error = engine.validate_artifact(artifact)
    assert error is not None and expected_error in error


def test_validate_artifact_accepts_valid_input() -> None:
    assert engine.validate_artifact("x = 1\n") is None


@pytest.mark.parametrize(
    ("raw", "expected"),
    [("", (None, None)), ("{}", (None, None)), ('{"a": 1}', ({"a": 1}, None))],
)
def test_parse_tool_definition_valid_inputs(raw: str, expected: tuple[object, object]) -> None:
    assert engine.parse_tool_definition(raw) == expected


def test_parse_tool_definition_rejects_non_object_and_bad_json() -> None:
    assert engine.parse_tool_definition("[1, 2]")[1] == "tool_definition_json must be a JSON object"
    assert "Invalid tool_definition_json" in engine.parse_tool_definition("{bad")[1]
    assert "size limit" in engine.parse_tool_definition("{" + '"k":"' + "x" * engine.MAX_TOOL_DEF_BYTES + '"}')[1]


# ---- P2: diagnosis, taxonomy and fingerprints ---------------------------------------------------------------


def _diagnose_one(layer: str, reason: str, kind: str = "finding") -> object:
    report = {"failures": [{"layer": layer, "kind": kind, "reason": reason, "evidence": reason}]}
    return engine.FailureDiagnoser().diagnose(report)[0]


def test_ruff_invalid_syntax_is_classified_as_syntax_error() -> None:
    diagnosis = _diagnose_one("RUFF", "artifact.py:1:12: invalid-syntax: Expected a parameter")
    assert diagnosis.failure_type is engine.FailureType.SYNTAX_ERROR
    assert diagnosis.severity == "CRITICAL"


def test_ruff_trailing_whitespace_is_fixable_but_unused_import_is_not() -> None:
    assert _diagnose_one("RUFF", "artifact.py:1:6: W291 [*] Trailing whitespace").fixable is True
    assert _diagnose_one("RUFF", "artifact.py:1:8: F401 `os` imported but unused").fixable is False


def test_mypy_missing_stub_is_missing_knowledge() -> None:
    diagnosis = _diagnose_one("MYPY", "artifact.py:1: error: Cannot find implementation [import-not-found]")
    assert diagnosis.failure_type is engine.FailureType.MISSING_KNOWLEDGE
    assert diagnosis.missing_capability is not None


def test_infrastructure_kinds_map_to_infra_types() -> None:
    assert _diagnose_one("SEMGREP", "semgrep: required gate unavailable", "infra_unavailable").failure_type is (
        engine.FailureType.TOOL_UNAVAILABLE
    )
    assert _diagnose_one("RUFF", "timed out", "infra_timeout").failure_type is engine.FailureType.TOOL_TIMEOUT


def test_fingerprint_is_stable_across_line_shifts() -> None:
    first = _diagnose_one("RUFF", "artifact.py:1:6: W291 Trailing whitespace")
    shifted = _diagnose_one("RUFF", "artifact.py:9:6: W291 Trailing whitespace")
    assert first.fingerprint == shifted.fingerprint


def test_diagnosis_is_single_line_even_when_evidence_is_multiline() -> None:
    diagnosis = _diagnose_one("MYPY", "line one\n# injected\nimport os")
    assert "\n" not in diagnosis.root_cause
    assert "\n" not in diagnosis.signature


# ---- P6: guardrails -------------------------------------------------------------------------------------------


def test_guardrail_flags_newly_introduced_dangerous_call() -> None:
    original = "def f(x):\n    return x\n"
    candidate = "import subprocess\ndef f(x):\n    return subprocess.run(x)\n"
    violations = engine.guardrail_violations(original, candidate)
    assert "import:subprocess x1" in violations
    assert "call:subprocess.run x1" in violations


def test_guardrail_ignores_preexisting_constructs() -> None:
    source = "import subprocess\nsubprocess.run(['ls'])\n"
    assert engine.guardrail_violations(source, source + "x = 1\n") == []


def test_guardrail_text_fallback_when_candidate_does_not_parse() -> None:
    original = "def f(x):\n    return x\n"
    broken_candidate = "def f(x:\n    return eval(x)\n"
    assert any("eval" in item for item in engine.guardrail_violations(original, broken_candidate))


def test_dangerous_constructs_ignores_benign_calls() -> None:
    assert engine.dangerous_constructs("import json\nprint(json.dumps({}))\n") == {}


# ---- P4: cyclomatic complexity --------------------------------------------------------------------------------


def test_cyclomatic_complexity_counts_decision_points() -> None:
    source = (
        "def simple():\n    return 1\n\n"
        "def branching(a, b, c):\n"
        "    if a and b or c:\n"
        "        return [x for x in range(3) if x]\n"
        "    for _ in range(2):\n"
        "        pass\n"
        "    try:\n        return 1\n    except ValueError:\n        return 2\n"
    )
    scores = engine.cyclomatic_complexity(source)
    assert scores[next(key for key in scores if key.startswith("simple@"))] == 1
    branching = scores[next(key for key in scores if key.startswith("branching@"))]
    # 1 base + if + BoolOp(and,or: 2 extra) + comprehension(1) + comprehension if(1) + for + except = 8
    assert branching == 8


def test_complexity_report_lists_offenders_worst_first() -> None:
    source = "def a(x):\n    if x:\n        return 1\n    return 0\n\ndef b(x):\n    return x\n"
    report = engine.complexity_report(source, threshold=1)
    assert report["functions"] == 2
    assert report["offenders"] == [{"function": report["offenders"][0]["function"], "complexity": 2}]
    assert report["offenders"][0]["function"].startswith("a@")


def test_complexity_raises_on_unparsable_source() -> None:
    with pytest.raises(SyntaxError):
        engine.complexity_report("def broken(:\n", threshold=5)


# ---- Web safety (SSRF) and privacy -------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("url", "allowed"),
    [
        ("https://docs.python.org/3/", True),
        ("http://docs.python.org/", False),
        ("https://localhost/x", False),
        ("https://service.internal/x", False),
        ("https://10.0.0.5/x", False),
        ("https://169.254.169.254/latest/meta-data", False),
        ("file:///etc/passwd", False),
        ("https://", False),
    ],
)
def test_public_https_url_guard(url: str, allowed: bool) -> None:
    assert engine._is_public_https_url(url) is allowed


def test_duckduckgo_redirect_is_unwrapped() -> None:
    href = "//duckduckgo.com/l/?uddg=https%3A%2F%2Fdocs.python.org%2F3%2F"
    assert engine._unwrap_redirect(href) == "https://docs.python.org/3/"


def test_web_query_contains_no_source_text() -> None:
    diagnosis = _diagnose_one("RUFF", "artifact.py:1:8: F401 `secret_customer_name` imported but unused")
    query = engine.build_web_query(diagnosis)
    assert "secret_customer_name" not in query
    assert query.startswith("python ruff F401")


# ---- P3: schema migration --------------------------------------------------------------------------------------


def test_migrate_legacy_record_fills_defaults_and_keeps_unknown_fields() -> None:
    legacy = {"card_id": "c1", "symptom_signature": "TYPE_MISMATCH MYPY x", "root_cause": "r", "custom": 7}
    upgraded = engine.migrate_record(legacy)
    assert upgraded["schema_version"] == engine.SCHEMA_VERSION
    assert upgraded["outcome"] == "UNKNOWN"
    assert upgraded["fingerprint"]
    assert upgraded["extra"] == {"custom": 7}
    engine.ExperienceCard(**upgraded)  # constructs without error


def test_migrate_record_rejects_newer_schema_and_bad_version() -> None:
    with pytest.raises(ValueError, match="newer"):
        engine.migrate_record({"schema_version": engine.SCHEMA_VERSION + 1})
    with pytest.raises(ValueError, match="integer"):
        engine.migrate_record({"schema_version": "x"})


def test_migrate_record_generates_stable_id_when_missing() -> None:
    first = engine.migrate_record({"symptom_signature": "s"})
    second = engine.migrate_record({"symptom_signature": "s"})
    assert first["card_id"] == second["card_id"]
    assert first["card_id"].startswith("legacy-")


# ---- Configuration ----------------------------------------------------------------------------------------------


def test_config_snapshot_excludes_secret_values(make_config: object) -> None:
    config = make_config(llm_api_key="sk-live-should-not-appear-0123456789", redis_url="redis://:pw@host:6379/0")
    snapshot = engine.config_snapshot(config)
    assert snapshot["llm_api_key"] == {"configured": True}
    assert snapshot["redis_url"] == {"configured": True}
    assert "sk-live" not in str(snapshot)
    assert "pw@host" not in str(snapshot)


def test_key_hash_parser_accepts_only_sha256_hex(monkeypatch: pytest.MonkeyPatch) -> None:
    good = "a" * 64
    monkeypatch.setenv("REPAIR_API_KEY_SHA256S", f" {good.upper()} , not-a-hash ,, {'b' * 64}")
    assert engine._env_key_hashes("REPAIR_API_KEY_SHA256S") == (good, "b" * 64)


def test_env_bounds_are_enforced(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("REPAIR_MAX_ITERATIONS", "9999")
    monkeypatch.setenv("REPAIR_RATE_LIMIT_PER_MIN", "not-a-number")
    config = engine.RepairConfig.from_env()
    assert config.max_iterations == 50
    assert config.rate_limit_per_min == 60
    monkeypatch.delenv("REPAIR_MAX_ITERATIONS")
    monkeypatch.delenv("REPAIR_RATE_LIMIT_PER_MIN")


def test_required_gates_ignore_unknown_names(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("REPAIR_REQUIRED_TOOLS", "ruff,pyright,ruff")
    assert engine.RepairConfig.from_env().required_tools == ("ruff",)
    monkeypatch.delenv("REPAIR_REQUIRED_TOOLS")


def test_metrics_render_is_valid_exposition_format() -> None:
    registry = engine.MetricsRegistry()
    registry.inc("repair_runs_total", {"status": "SUCCESS"})
    registry.observe("repair_http_request_duration_seconds", 0.2, {"route": "/v1/repair"})
    text = registry.render()
    assert "# TYPE repair_runs_total counter" in text
    assert 'repair_runs_total{status="SUCCESS"} 1.0' in text
    assert 'repair_http_request_duration_seconds_bucket{route="/v1/repair",le="+Inf"} 1.0' in text
    assert 'repair_http_request_duration_seconds_count{route="/v1/repair"} 1.0' in text
    with pytest.raises(ValueError):
        registry.inc("repair_runs_total", amount=-1.0)


def test_label_values_are_escaped() -> None:
    registry = engine.MetricsRegistry()
    registry.inc("repair_runs_total", {"status": 'a"b\\c\nd'})
    assert 'status="a\\"b\\\\c\\nd"' in registry.render()

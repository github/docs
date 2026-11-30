"""Gate fail-closed paths, extra CLI flows, telemetry degradation, readiness, and a real MCP stdio handshake."""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from conftest import BROKEN_SOURCE, ENGINE_DIR, TYPED_SOURCE, engine

ICONTRACT_SOURCE = "import icontract\n\n@icontract.require(lambda x: x > 0)\ndef f(x: int) -> int:\n    return x\n"


def test_required_unavailable_gate_fails_closed_and_optional_one_does_not(tmp_path: Path) -> None:
    verifier = engine.ExogenousVerifier(tmp_path, 30, ("crosshair",), "p/python")
    results = {
        "ruff": engine.ToolResult("ruff", "passed"),
        "crosshair": engine.ToolResult("crosshair", "unavailable", stderr="Tool not found: crosshair"),
    }
    required = verifier._failures_from(results, {"crosshair"})  # noqa: SLF001
    assert len(required) == 1
    assert required[0]["layer"] == "CROSSHAIR"
    assert required[0]["kind"] == "infra_unavailable"
    assert verifier._failures_from(results, set()) == []  # noqa: SLF001


def test_timeouts_are_reported_as_infrastructure_not_code_defects(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def slow(*args: Any, **kwargs: Any) -> None:
        raise subprocess.TimeoutExpired(cmd=args[0], timeout=1)

    monkeypatch.setattr(engine.subprocess, "run", slow)
    report = engine.ExogenousVerifier(tmp_path, 1, ("ruff",), "p/python").verify(TYPED_SOURCE)
    assert report["all_passed"] is False
    kinds = {failure["kind"] for failure in report["failures"]}
    assert kinds == {"infra_timeout"}
    assert engine.FailureDiagnoser().diagnose(report)[0].failure_type is engine.FailureType.TOOL_TIMEOUT


def test_bandit_parse_error_is_a_failure_not_a_pass(tmp_path: Path) -> None:
    if engine.shutil.which("bandit") is None:
        pytest.skip("bandit not installed")
    target = tmp_path / "artifact.py"
    target.write_text(BROKEN_SOURCE, encoding="utf-8")
    result = engine.ExogenousVerifier(tmp_path, 30, (), "p/python")._run_tool(  # noqa: SLF001
        "bandit", ["-q", "-f", "json", "-ll", str(target)]
    )
    assert result.returncode == 0  # Bandit exits 0 on unparseable input; the engine must still fail closed
    assert result.status == "failed"


def test_json_findings_parse_semgrep_and_bandit_shapes() -> None:
    semgrep = json.dumps(
        {
            "results": [
                {
                    "start": {"line": 3},
                    "check_id": "repair-engine-no-eval",
                    "extra": {"message": "eval() is forbidden"},
                }
            ]
        }
    )
    lines = engine._extract_findings("semgrep", engine.ToolResult("semgrep", "failed", semgrep))  # noqa: SLF001
    assert lines == ["artifact.py:3: repair-engine-no-eval eval() is forbidden"]
    bandit = json.dumps({"results": [{"line_number": 2, "test_id": "B102", "issue_text": "exec used"}]})
    lines = engine._extract_findings("bandit", engine.ToolResult("bandit", "failed", bandit))  # noqa: SLF001
    assert lines == ["artifact.py:2: B102 exec used"]


def test_json_findings_fall_back_to_raw_text_when_not_json() -> None:
    lines = engine._json_findings("<<not json>>", "results", lambda item: "x")  # noqa: SLF001
    assert lines == ["<<not json>>"]


def test_dynamic_tool_registry_matches_all_capability_tokens() -> None:
    registry = engine.DynamicToolIntegrator()
    registry.register("pdf-parser", "https://tools.example/pdf", {"description": "parse pdf tables"})
    assert registry.find_for_capability("parse tables")["name"] == "pdf-parser"  # type: ignore[index]
    assert registry.find_for_capability("speech") is None
    assert registry.find_for_capability("123") is None


def test_readiness_reports_unwritable_storage(make_config: Callable[..., Any], tmp_path: Path) -> None:
    blocker = tmp_path / "not-a-dir"
    blocker.write_text("file blocks the directory", encoding="utf-8")
    state = engine.build_server_state(make_config(memory_path=blocker / "experience.jsonl"))
    ready, reasons = engine.readiness(state)
    assert ready is False
    assert "memory_storage_not_writable" in reasons


def test_telemetry_degrades_to_noop_when_sdk_missing(
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(sys.modules, "sentry_sdk", None)  # import of sentry_sdk now raises ImportError
    assert engine.init_sentry(make_config(sentry_dsn="https://key@example.invalid/1")) is False
    assert engine.sentry_active() is False
    engine.capture_exception(RuntimeError("no-op when inactive"))


def test_telemetry_is_off_without_dsn(make_config: Callable[..., Any]) -> None:
    assert engine.init_sentry(make_config(sentry_dsn=None)) is False


def test_vector_index_unavailable_degrades_to_lexical(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setitem(sys.modules, "qdrant_client", None)
    assert engine.build_vector_index() is None


def test_cli_demo_reports_stalled_without_llm(
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(make_config)}))
    assert engine.main(["demo"]) == 1
    assert json.loads(capsys.readouterr().out)["status"] == "STALLED"


def test_cli_repair_write_applies_verified_change_with_backup(
    tmp_path: Path,
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    config = make_config()
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(lambda: config)}))
    target = tmp_path / "module.py"
    target.write_text(TYPED_SOURCE, encoding="utf-8", newline="")
    assert engine.main(["repair", str(target), "--write"]) == 0
    assert target.read_text(encoding="utf-8").endswith("return a + b\n")
    assert any(config.backup_dir.rglob("module.py.bak"))


def test_cli_backup_then_restore_round_trip(
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    tmp_path: Path,
) -> None:
    config = make_config()
    config.memory_path.parent.mkdir(parents=True, exist_ok=True)
    config.memory_path.write_text('{"card_id": "keep-me", "symptom_signature": "s"}\n', encoding="utf-8")
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(lambda: config)}))
    assert engine.main(["backup"]) == 0
    archive = json.loads(capsys.readouterr().out)["archive"]
    config.memory_path.unlink()
    assert engine.main(["restore", archive, "--target", str(config.memory_path)]) == 0
    assert "keep-me" in config.memory_path.read_text(encoding="utf-8")


def test_cli_migrate_dry_run_default(
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    config = make_config()
    config.memory_path.parent.mkdir(parents=True, exist_ok=True)
    config.memory_path.write_text('{"symptom_signature": "legacy"}\n', encoding="utf-8")
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(lambda: config)}))
    assert engine.main(["migrate"]) == 0
    assert json.loads(capsys.readouterr().out)["applied"] is False


def test_cli_serve_http_port_in_use_is_usage_error(
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(make_config)}))
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as busy:
        busy.bind(("127.0.0.1", 0))
        busy.listen(1)
        port = busy.getsockname()[1]
        assert engine.main(["serve-http", "--host", "127.0.0.1", "--port", str(port)]) == 2


def test_mcp_stdio_handshake_lists_tools_and_repairs(tmp_path: Path) -> None:
    pytest.importorskip("mcp")
    env = dict(os.environ)
    env.update(
        {
            "REPAIR_MEMORY_PATH": str(tmp_path / "mem" / "experience.jsonl"),
            "REPAIR_BACKUP_DIR": str(tmp_path / "backups"),
            "REPAIR_WEB_ENABLED": "0",
            "LOG_LEVEL": "CRITICAL",
        }
    )
    process = subprocess.Popen(
        [sys.executable, "mcp_cumulative_repair_engine.py", "serve"],
        cwd=ENGINE_DIR,
        env=env,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    def call(request_id: int, method: str, params: dict[str, Any]) -> dict[str, Any]:
        assert process.stdin is not None and process.stdout is not None
        process.stdin.write(json.dumps({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params}) + "\n")
        process.stdin.flush()
        while True:
            message = json.loads(process.stdout.readline())
            if message.get("id") == request_id:
                return message

    try:
        call(
            1,
            "initialize",
            {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "t", "version": "0"}},
        )
        assert process.stdin is not None
        process.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        names = [tool["name"] for tool in call(2, "tools/list", {})["result"]["tools"]]
        assert {"repair_to_success", "repair_health"} <= set(names)
        health_call = call(3, "tools/call", {"name": "repair_health", "arguments": {}})
        health = json.loads(health_call["result"]["content"][0]["text"])
        assert health["version"] == engine.__version__
        repaired = call(
            4,
            "tools/call",
            {"name": "repair_to_success", "arguments": {"artifact": BROKEN_SOURCE}},
        )
        report = json.loads(repaired["result"]["content"][0]["text"])
        assert report["status"] == "STALLED"
        assert report["changed"] is False
    finally:
        process.stdin.close()  # type: ignore[union-attr]
        process.wait(timeout=30)
    assert process.returncode == 0

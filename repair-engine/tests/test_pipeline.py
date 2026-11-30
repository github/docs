"""APEX pipeline: ordering, halts, QA gating, crash containment, backup-before-write and verdicts."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from conftest import BROKEN_SOURCE, TYPED_SOURCE, engine


def _run(ctx: Any) -> dict[str, Any]:
    return asyncio.run(engine.run_apex_pipeline(ctx))


def _context(
    orchestrator: Any,
    source: str,
    report_root: Path,
    target: Path | None = None,
    write: bool = False,
) -> Any:
    return engine.build_pipeline_context(
        source=source,
        tool_def=None,
        config=orchestrator.config,
        orchestrator=orchestrator,
        report_root=report_root,
        target=target,
        write_requested=write,
    )


def test_all_eight_phases_run_in_order_and_verify(orchestrator: Any, tmp_path: Path) -> None:
    document = _run(_context(orchestrator, TYPED_SOURCE, tmp_path / "reports"))
    assert [phase["phase"] for phase in document["phases"]] == [f"P{index}" for index in range(8)]
    assert document["verdict"] == "VERIFIED"
    assert document["exit_code"] == 0
    assert len(document["checkpoints"]) == 8
    assert document["checkpoints"][-1] == "[STATE CHECKPOINT: P7 DELIVERY | Completed: P7 | Next: END]"
    names = {Path(entry["file"]).name for entry in document["files"]}
    assert {"report.json", "report.md", "candidate.py", "metrics.prom"} <= names


def test_report_markdown_follows_five_part_delivery_format(orchestrator: Any, tmp_path: Path) -> None:
    document = _run(_context(orchestrator, TYPED_SOURCE, tmp_path / "reports"))
    markdown = (Path(document["report_dir"]) / "report.md").read_text(encoding="utf-8")
    for heading in (
        "## 1. STATE CHECKPOINT",
        "## 2. File Name & Purpose",
        "## 3. Complete Code",
        "## 4. Unit/Load Tests",
        "## 5. CLI Commands",
    ):
        assert heading in markdown
    assert "**Verdict: VERIFIED**" in markdown


def test_report_json_matches_returned_document(orchestrator: Any, tmp_path: Path) -> None:
    document = _run(_context(orchestrator, BROKEN_SOURCE, tmp_path / "reports"))
    on_disk = (Path(document["report_dir"]) / "report.json").read_text(encoding="utf-8")
    assert '"verdict": "NOT_VERIFIED"' in on_disk
    assert len(document["files"]) == len(__import__("json").loads(on_disk)["files"])


def test_missing_required_gate_halts_with_law1_message(
    orchestrator: Any,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    real_which = engine.shutil.which
    monkeypatch.setattr(engine.shutil, "which", lambda name, *a, **k: None if name == "semgrep" else real_which(name))
    document = _run(_context(orchestrator, TYPED_SOURCE, tmp_path / "reports"))
    assert document["verdict"] == "HALTED"
    assert document["exit_code"] == 3
    assert document["halt"].startswith("[HALT: MISSING_DATA - required gate 'semgrep' is not on PATH")
    statuses = {phase["phase"]: phase["status"] for phase in document["phases"]}
    assert statuses["P2"] == "HALT"
    assert [statuses[code] for code in ("P3", "P4", "P5")] == ["SKIPPED"] * 3
    assert statuses["P6"] == "OK" and statuses["P7"] == "OK"


def test_empty_input_halts_at_context_anchoring(orchestrator: Any, tmp_path: Path) -> None:
    document = _run(_context(orchestrator, "   ", tmp_path / "reports"))
    assert document["verdict"] == "HALTED"
    assert "INVALID_INPUT" in document["halt"]


def test_qa_blocks_a_repair_that_introduces_a_dangerous_call(
    orchestrator: Any,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_run(artifact: str, tool_def: Any = None) -> dict[str, Any]:
        return {
            "status": "SUCCESS",
            "final_artifact": "import os\nos.system('rm -rf /tmp/x')\n",
            "repair_manifest": [],
        }

    monkeypatch.setattr(orchestrator, "run", fake_run)
    document = _run(_context(orchestrator, "import os\n", tmp_path / "reports"))
    p4 = next(phase for phase in document["phases"] if phase["phase"] == "P4")
    assert p4["status"] == "FAIL"
    assert p4["data"]["blocking"][0]["check"] == "guardrail_dangerous_constructs"
    assert document["verdict"] == "NOT_VERIFIED"


def test_secret_introduced_by_repair_is_blocked(
    orchestrator: Any,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_run(artifact: str, tool_def: Any = None) -> dict[str, Any]:
        return {"status": "SUCCESS", "final_artifact": 'TOKEN = "abcdefghijklmnop"\n', "repair_manifest": []}

    monkeypatch.setattr(orchestrator, "run", fake_run)
    document = _run(_context(orchestrator, "TOKEN = None\n", tmp_path / "reports"))
    checks = [item["check"] for item in document["phases"][4]["data"]["blocking"]]
    assert "secret_introduced" in checks
    assert document["verdict"] == "NOT_VERIFIED"


def test_write_applies_verified_change_after_backup(orchestrator: Any, tmp_path: Path) -> None:
    target = tmp_path / "client_module.py"
    target.write_text(TYPED_SOURCE, encoding="utf-8", newline="")
    document = _run(_context(orchestrator, TYPED_SOURCE, tmp_path / "reports", target=target, write=True))
    assert document["verdict"] == "VERIFIED"
    assert target.read_text(encoding="utf-8").endswith("return a + b\n")
    p5 = next(phase for phase in document["phases"] if phase["phase"] == "P5")
    backup = Path(p5["data"]["backup"])
    assert backup.exists()
    assert backup.read_text(encoding="utf-8") == TYPED_SOURCE
    assert (backup.parent / "manifest.json").exists()


def test_write_never_touches_an_unverified_target(
    orchestrator: Any,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    target = tmp_path / "client_module.py"
    target.write_text(BROKEN_SOURCE, encoding="utf-8")

    async def unverified_change(artifact: str, tool_def: Any = None) -> dict[str, Any]:
        return {"status": "STALLED", "final_artifact": "def broken():\n    return 1\n", "repair_manifest": []}

    monkeypatch.setattr(orchestrator, "run", unverified_change)
    document = _run(_context(orchestrator, BROKEN_SOURCE, tmp_path / "reports", target=target, write=True))
    assert document["verdict"] == "NOT_VERIFIED"
    assert target.read_text(encoding="utf-8") == BROKEN_SOURCE
    p5 = next(phase for phase in document["phases"] if phase["phase"] == "P5")
    assert p5["status"] == "WARN"
    assert p5["data"]["written"] is False


def test_crashing_phase_is_recorded_and_delivery_still_happens(
    orchestrator: Any,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def boom(ctx: Any) -> tuple[str, dict[str, Any]]:
        raise RuntimeError("simulated QA crash")

    monkeypatch.setitem(engine._PHASE_HANDLERS, "P4", boom)
    document = _run(_context(orchestrator, TYPED_SOURCE, tmp_path / "reports"))
    p4 = next(phase for phase in document["phases"] if phase["phase"] == "P4")
    assert p4["status"] == "FAIL"
    assert p4["data"] == {"error": "RuntimeError"}
    assert [phase["status"] for phase in document["phases"]][-2:] == ["OK", "OK"]


def test_phase_table_mismatch_fails_fast(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delitem(engine._PHASE_HANDLERS, "P5")
    with pytest.raises(RuntimeError, match="out of order"):
        engine.assert_phase_order()


def test_run_records_one_checkpoint_per_edit_iteration(orchestrator: Any) -> None:
    result = asyncio.run(orchestrator.run(TYPED_SOURCE))
    assert result["status"] == "SUCCESS"
    assert result["iterations"] == 2  # iteration 1 applies the autofix, iteration 2 verifies
    assert result["checkpoints"] == [
        "[STATE CHECKPOINT: P3 DOMAIN_EXECUTION | Completed: iteration 1 | Next: iteration 2]"
    ]
    assert result["llm_usage"]["requests"] == 0
    assert result["memory"]["cards"] >= 1


def test_stalled_run_reports_actionable_next_steps(orchestrator: Any, tmp_path: Path) -> None:
    document = _run(_context(orchestrator, BROKEN_SOURCE, tmp_path / "reports"))
    p6 = next(phase for phase in document["phases"] if phase["phase"] == "P6")
    actions = " ".join(p6["data"]["next_actions"])
    assert "ANTHROPIC_API_KEY" in actions
    assert p6["data"]["commands"][0].endswith("health")


def test_make_config_is_isolated_per_test(make_config: Callable[..., Any]) -> None:
    first, second = make_config(), make_config()
    assert first.memory_path == second.memory_path  # same test, same isolated directory
    assert "experience.jsonl" in str(first.memory_path)

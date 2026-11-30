"""Operations (backup, verified restore, migration) and the CLI exit-code contract."""

from __future__ import annotations

import io
import json
import tarfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from conftest import BROKEN_SOURCE, TYPED_SOURCE, engine


def _seed_memory(path: Path, count: int = 2) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = []
    for index in range(count):
        card = engine.ExperienceCard(
            card_id=f"seed-{index}",
            symptom_signature=f"LINT_VIOLATION RUFF seed {index}",
            fingerprint=f"fp{index}",
            root_cause="root",
            fix_strategy="ruff_autofix",
            patch_digest=f"d{index}",
            verification_evidence="e",
            outcome="RESOLVED",
        )
        lines.append(json.dumps(engine.asdict(card)))
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def test_backup_archives_memory_with_checksums(make_config: Callable[..., Any]) -> None:
    config = make_config()
    _seed_memory(config.memory_path)
    result = engine.backup_memory(config)
    archive = Path(result["archive"])
    assert archive.exists() and archive.name.startswith("experience-")
    assert result["files"][0]["role"] == "memory"
    with tarfile.open(archive, "r:gz") as tar:
        names = tar.getnames()
    assert "experience.jsonl" in names and "manifest.json" in names


def test_backup_retention_keeps_newest(make_config: Callable[..., Any]) -> None:
    config = make_config(backup_keep=2)
    _seed_memory(config.memory_path)
    for _ in range(3):
        engine.backup_memory(config)
    remaining = sorted(path.name for path in config.backup_dir.glob("experience-*.tar.gz"))
    assert len(remaining) == 2


def test_verify_only_restore_accepts_a_good_archive(make_config: Callable[..., Any]) -> None:
    config = make_config()
    _seed_memory(config.memory_path)
    archive = Path(engine.backup_memory(config)["archive"])
    report = engine.restore_memory(archive, None, verify_only=True)
    assert report["verified"] is True
    assert "experience.jsonl" in report["files"]


def test_tampered_archive_is_rejected_before_any_write(make_config: Callable[..., Any], tmp_path: Path) -> None:
    config = make_config()
    _seed_memory(config.memory_path)
    good = Path(engine.backup_memory(config)["archive"])
    tampered = tmp_path / "tampered.tar.gz"
    with tarfile.open(good, "r:gz") as source, tarfile.open(tampered, "w:gz") as target:
        manifest = source.extractfile("manifest.json")
        assert manifest is not None
        target.addfile(source.getmember("manifest.json"), io.BytesIO(manifest.read()))
        payload = b'{"card_id": "forged"}\n'
        info = tarfile.TarInfo(name="experience.jsonl")
        info.size = len(payload)
        target.addfile(info, io.BytesIO(payload))
    with pytest.raises(engine.IntegrityError, match="checksum mismatch"):
        engine.restore_memory(tampered, tmp_path / "restored" / "experience.jsonl", verify_only=False)
    assert not (tmp_path / "restored" / "experience.jsonl").exists()


def test_path_traversal_member_names_are_rejected(tmp_path: Path) -> None:
    evil = tmp_path / "evil.tar.gz"
    manifest = {"files": [{"role": "memory", "name": "../escape.jsonl", "sha256": "0", "bytes": 1}]}
    payload = json.dumps(manifest).encode("utf-8")
    with tarfile.open(evil, "w:gz") as tar:
        info = tarfile.TarInfo(name="manifest.json")
        info.size = len(payload)
        tar.addfile(info, io.BytesIO(payload))
    with pytest.raises(engine.IntegrityError):
        engine.restore_memory(evil, tmp_path / "x.jsonl", verify_only=True)


def test_restore_keeps_existing_file_aside(make_config: Callable[..., Any]) -> None:
    config = make_config()
    _seed_memory(config.memory_path, count=1)
    archive = Path(engine.backup_memory(config)["archive"])
    _seed_memory(config.memory_path, count=3)
    report = engine.restore_memory(archive, config.memory_path, verify_only=False)
    assert len(report["previous_kept"]) == 1
    assert Path(report["previous_kept"][0]).exists()
    assert len(config.memory_path.read_text(encoding="utf-8").splitlines()) == 1


def test_migration_dry_run_changes_nothing(make_config: Callable[..., Any]) -> None:
    config = make_config()
    config.memory_path.parent.mkdir(parents=True, exist_ok=True)
    config.memory_path.write_text(json.dumps({"symptom_signature": "old"}) + "\n", encoding="utf-8")
    before = config.memory_path.read_text(encoding="utf-8")
    result = engine.migrate_memory_file(config, config.memory_path, apply=False)
    assert result["migrated"] == 1 and result["applied"] is False
    assert config.memory_path.read_text(encoding="utf-8") == before


def test_migration_apply_backs_up_then_upgrades_and_quarantines(make_config: Callable[..., Any]) -> None:
    config = make_config()
    config.memory_path.parent.mkdir(parents=True, exist_ok=True)
    legacy = json.dumps({"card_id": "old", "symptom_signature": "old sig"})
    config.memory_path.write_text(legacy + "\n{broken\n", encoding="utf-8")
    result = engine.migrate_memory_file(config, config.memory_path, apply=True)
    assert result["applied"] is True and result["backup"] is not None
    assert Path(result["backup"]).read_text(encoding="utf-8").startswith(legacy)
    upgraded = json.loads(config.memory_path.read_text(encoding="utf-8").splitlines()[0])
    assert upgraded["schema_version"] == engine.SCHEMA_VERSION
    quarantine = config.memory_path.with_name("experience.quarantine.jsonl")
    assert "{broken" in quarantine.read_text(encoding="utf-8")


def test_migration_is_idempotent(make_config: Callable[..., Any]) -> None:
    config = make_config()
    _seed_memory(config.memory_path)
    result = engine.migrate_memory_file(config, config.memory_path, apply=True)
    assert result["migrated"] == 0 and result["quarantined"] == 0
    assert result["applied"] is False


def test_backup_without_memory_is_a_usage_error(make_config: Callable[..., Any]) -> None:
    with pytest.raises(engine.EngineUsageError, match="disabled"):
        engine.backup_memory(make_config(memory_path=None))


# ---- CLI exit codes -------------------------------------------------------------------------------------------


def test_cli_health_exits_zero_when_gates_present(
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(make_config)}))
    assert engine.main(["health"]) == 0
    assert json.loads(capsys.readouterr().out)["status"] == "OK"


def test_cli_repair_dry_run_never_writes(
    tmp_path: Path,
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(make_config)}))
    target = tmp_path / "module.py"
    target.write_text(BROKEN_SOURCE, encoding="utf-8")
    assert engine.main(["repair", str(target)]) == 1
    assert target.read_text(encoding="utf-8") == BROKEN_SOURCE
    report = json.loads(capsys.readouterr().out)
    assert report["written"] is False and report["status"] == "STALLED"


def test_cli_rejects_non_python_and_missing_files(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    text_file = tmp_path / "notes.txt"
    text_file.write_text("x", encoding="utf-8")
    assert engine.main(["repair", str(text_file)]) == 2
    assert engine.main(["repair", str(tmp_path / "absent.py")]) == 2
    assert "must be a .py file" in capsys.readouterr().err


def test_cli_complexity_gate_exit_codes(tmp_path: Path) -> None:
    simple = tmp_path / "simple.py"
    simple.write_text("def f(x):\n    return x\n", encoding="utf-8")
    branchy = tmp_path / "branchy.py"
    branchy.write_text("def f(x):\n    if x:\n        return 1\n    return 0\n", encoding="utf-8")
    assert engine.main(["complexity", str(simple), "--max", "2"]) == 0
    assert engine.main(["complexity", str(branchy), "--max", "1"]) == 1
    assert engine.main(["complexity", str(branchy), "--max", "0"]) == 2


def test_cli_restore_integrity_failure_exits_four(tmp_path: Path) -> None:
    bogus = tmp_path / "bogus.tar.gz"
    bogus.write_bytes(b"not a tar")
    assert engine.main(["restore", str(bogus), "--verify-only"]) == 4


def test_cli_restore_missing_archive_is_usage_error(tmp_path: Path) -> None:
    assert engine.main(["restore", str(tmp_path / "missing.tar.gz")]) == 2


def test_cli_pipeline_exit_code_matches_verdict(
    tmp_path: Path,
    make_config: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(engine, "RepairConfig", type("Cfg", (), {"from_env": staticmethod(make_config)}))
    source = tmp_path / "typed.py"
    source.write_text(TYPED_SOURCE, encoding="utf-8")
    reports = tmp_path / "reports"
    assert engine.main(["pipeline", str(source), "--report-dir", str(reports)]) == 0
    assert any(reports.rglob("report.json"))


def test_parser_exposes_every_documented_command() -> None:
    parser = engine.build_parser()
    choices = next(action for action in parser._actions if action.dest == "command")  # noqa: SLF001
    assert set(choices.choices) == {
        "serve",
        "serve-http",
        "repair",
        "pipeline",
        "complexity",
        "health",
        "backup",
        "restore",
        "migrate",
        "demo",
    }

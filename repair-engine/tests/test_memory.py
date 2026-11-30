"""Experience memory: persistence, migrations, quarantine, eviction, outcomes, retrieval parity and concurrency."""

from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from conftest import engine


def _card(index: int, signature: str = "TYPE_MISMATCH MYPY missing annotation", outcome: str = "PENDING") -> object:
    return engine.ExperienceCard(
        card_id=f"card-{index}",
        symptom_signature=f"{signature} {index}",
        fingerprint=f"fp{index:04d}",
        root_cause=f"root cause {index}",
        fix_strategy="ruff_autofix",
        patch_digest=f"digest{index:04d}",
        verification_evidence="evidence",
        outcome=outcome,
    )


def test_cards_persist_and_reload(tmp_path: Path) -> None:
    path = tmp_path / "experience.jsonl"
    memory = engine.ExperienceMemory(path, use_vector_index=False)
    memory.add(_card(1))
    memory.add(_card(2))
    reloaded = engine.ExperienceMemory(path, use_vector_index=False)
    assert [card.card_id for card in reloaded.cards] == ["card-1", "card-2"]


def test_duplicate_signature_and_digest_is_not_stored_twice(tmp_path: Path) -> None:
    memory = engine.ExperienceMemory(tmp_path / "experience.jsonl", use_vector_index=False)
    first = memory.add(_card(1))
    duplicate = engine.ExperienceCard(**{**first.__dict__, "card_id": "other"})  # type: ignore[attr-defined]
    assert memory.add(duplicate).card_id == "card-1"
    assert len(memory.cards) == 1


def test_legacy_rows_are_migrated_not_silently_skipped(tmp_path: Path) -> None:
    path = tmp_path / "experience.jsonl"
    legacy = {"card_id": "old-1", "symptom_signature": "SYNTAX_ERROR RUFF old", "root_cause": "r"}
    path.write_text(json.dumps(legacy) + "\n", encoding="utf-8")
    memory = engine.ExperienceMemory(path, use_vector_index=False)
    assert [card.card_id for card in memory.cards] == ["old-1"]
    assert memory.cards[0].outcome == "UNKNOWN"


def test_unreadable_lines_are_quarantined_never_deleted(tmp_path: Path) -> None:
    path = tmp_path / "experience.jsonl"
    good = json.dumps(engine.asdict(_card(1)))
    path.write_text(good + "\n{not json\n", encoding="utf-8")
    memory = engine.ExperienceMemory(path, use_vector_index=False)
    assert len(memory.cards) == 1
    quarantine = memory.quarantine_path
    assert quarantine is not None and quarantine.exists()
    entry = json.loads(quarantine.read_text(encoding="utf-8").splitlines()[0])
    assert entry["line"] == 2
    assert entry["raw"] == "{not json"


def test_eviction_archives_oldest_card(tmp_path: Path) -> None:
    memory = engine.ExperienceMemory(tmp_path / "experience.jsonl", max_cards=2, use_vector_index=False)
    for index in range(3):
        memory.add(_card(index))
    assert [card.card_id for card in memory.cards] == ["card-1", "card-2"]
    archive = memory.archive_path
    assert archive is not None
    assert "card-0" in archive.read_text(encoding="utf-8")


def test_outcome_updates_persist(tmp_path: Path) -> None:
    path = tmp_path / "experience.jsonl"
    memory = engine.ExperienceMemory(path, use_vector_index=False)
    memory.add(_card(1))
    memory.update_outcome("card-1", "RESOLVED")
    assert engine.ExperienceMemory(path, use_vector_index=False).cards[0].outcome == "RESOLVED"


def test_unknown_outcome_is_rejected(tmp_path: Path) -> None:
    memory = engine.ExperienceMemory(tmp_path / "experience.jsonl", use_vector_index=False)
    memory.add(_card(1))
    try:
        memory.update_outcome("card-1", "MAYBE")
    except ValueError as exc:
        assert "unknown outcome" in str(exc)
    else:
        raise AssertionError("expected ValueError")


def test_resolved_cards_rank_above_unresolved_with_equal_overlap(tmp_path: Path) -> None:
    memory = engine.ExperienceMemory(tmp_path / "experience.jsonl", use_vector_index=False)
    memory.add(_card(1, outcome="UNRESOLVED"))
    memory.add(_card(2, outcome="RESOLVED"))
    hits = memory.retrieve("TYPE_MISMATCH MYPY missing annotation")
    assert hits and hits[0].card_id == "card-2"


def test_vector_index_and_lexical_retrieval_agree_on_top_hit(tmp_path: Path) -> None:
    if not engine.build_vector_index():
        return  # qdrant-client missing: the lexical path is the only path, already covered
    signatures = ["SYNTAX_ERROR RUFF invalid-syntax expected parameter", "LINT_VIOLATION RUFF trailing whitespace"]
    cards = [_card(index, signature=signatures[index % 2]) for index in range(10)]
    lexical = engine.ExperienceMemory(tmp_path / "lex.jsonl", use_vector_index=False)
    vectorised = engine.ExperienceMemory(tmp_path / "vec.jsonl", use_vector_index=True)
    assert vectorised.vector_index_enabled
    for card in cards:
        lexical.add(engine.ExperienceCard(**engine.asdict(card)))
        vectorised.add(engine.ExperienceCard(**engine.asdict(card)))
    query = "SYNTAX_ERROR RUFF invalid-syntax expected parameter"
    assert lexical.retrieve(query)[0].card_id == vectorised.retrieve(query)[0].card_id


def test_vector_index_follows_eviction(tmp_path: Path) -> None:
    if not engine.build_vector_index():
        return
    memory = engine.ExperienceMemory(tmp_path / "experience.jsonl", max_cards=2, use_vector_index=True)
    for index in range(4):
        memory.add(_card(index))
    assert len(memory.cards) == 2
    assert all(card.card_id in {"card-2", "card-3"} for card in memory.retrieve("TYPE_MISMATCH MYPY missing"))


def test_concurrent_writers_keep_every_card(tmp_path: Path) -> None:
    path = tmp_path / "experience.jsonl"
    memory = engine.ExperienceMemory(path, max_cards=500, use_vector_index=False)
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(lambda index: memory.add(_card(index)), range(40)))
    assert len(memory.cards) == 40
    lines = path.read_text(encoding="utf-8").splitlines()
    assert len(lines) == 40
    assert all(json.loads(line)["schema_version"] == engine.SCHEMA_VERSION for line in lines)


def test_stats_report_outcomes_and_schema(tmp_path: Path) -> None:
    memory = engine.ExperienceMemory(tmp_path / "experience.jsonl", use_vector_index=False)
    memory.add(_card(1, outcome="RESOLVED"))
    stats = memory.stats()
    assert stats["cards"] == 1
    assert stats["outcomes"] == {"RESOLVED": 1}
    assert stats["schema_version"] == engine.SCHEMA_VERSION
    assert stats["vector_index"] is False

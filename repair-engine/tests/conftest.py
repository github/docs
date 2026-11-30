"""Shared fixtures. Tests never touch the network, the user's home directory, or real API keys."""

from __future__ import annotations

import dataclasses
import hashlib
import importlib
import os
import sys
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest

ENGINE_DIR = Path(__file__).resolve().parents[1]
FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

os.environ["REPAIR_WEB_ENABLED"] = "0"
os.environ["REPAIR_MEMORY_PATH"] = "off"
os.environ["LOG_LEVEL"] = "CRITICAL"
os.environ["SEMGREP_CONFIG"] = str(FIXTURES_DIR / "semgrep-rules.yml")
for _name in ("ANTHROPIC_API_KEY", "REDIS_URL", "SENTRY_DSN", "REPAIR_API_KEY_SHA256S", "REPAIR_ALLOW_ANONYMOUS"):
    os.environ.pop(_name, None)

engine: Any = importlib.import_module("mcp_cumulative_repair_engine")
REAL_REPAIR_CONFIG: Any = engine.RepairConfig

TEST_API_KEY = "test-key-0123456789abcdef"
TEST_KEY_HASH = hashlib.sha256(TEST_API_KEY.encode("utf-8")).hexdigest()
TYPED_SOURCE = "def add(a: int, b: int) -> int:   \n    return a + b"  # trailing whitespace, no final newline
BROKEN_SOURCE = "def broken(:\n    return x\n"


@pytest.fixture
def make_config(tmp_path: Path) -> Callable[..., Any]:
    """Build an isolated RepairConfig. Each test gets its own memory, backup and report directories."""

    def _make(**overrides: Any) -> Any:
        values: dict[str, Any] = {
            "memory_path": tmp_path / "memory" / "experience.jsonl",
            "backup_dir": tmp_path / "backups",
            "report_dir": tmp_path / "reports",
            "web_enabled": False,
            "llm_api_key": None,
            "api_key_sha256": (TEST_KEY_HASH,),
            "allow_anonymous": False,
            "redis_url": None,
            "sentry_dsn": None,
        }
        values.update(overrides)
        return dataclasses.replace(REAL_REPAIR_CONFIG.from_env(), **values)

    return _make


@pytest.fixture
def orchestrator(make_config: Callable[..., Any]) -> Iterator[Any]:
    """Orchestrator with isolated memory, in-process cache and no LLM."""
    yield engine.CumulativeRepairOrchestrator(config=make_config())

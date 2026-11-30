"""Locust load profile for the repair API.

Run from repair-engine/ against a running `serve-http` instance (see QUICK_START.md):

    export REPAIR_LOAD_API_KEY='<the raw key whose SHA-256 is in REPAIR_API_KEY_SHA256S>'
    locust -f tests/load/locustfile.py --headless -u 10 -r 2 -t 60s --host http://127.0.0.1:8080

429 (rate limited) and 503 (overloaded) are the designed protective responses, so they count as
successes for the load scenario. Anything else that is not a documented status is a failure.
The raw key is read from the environment only and is never stored in this file.
"""

from __future__ import annotations

import os

from locust import HttpUser, between, task

TYPED_SOURCE = "def add(a: int, b: int) -> int:   \n    return a + b\n"
BROKEN_SOURCE = "def broken(:\n    return x\n"
EXPECTED_REPAIR_STATUSES = frozenset({"SUCCESS", "STALLED", "EXHAUSTED", "BUDGET_EXCEEDED"})


class RepairUser(HttpUser):
    """Mixed traffic: probes, a verified repair, and an unverified repair that exercises the STALLED path."""

    wait_time = between(0.5, 2.0)

    def on_start(self) -> None:
        api_key = os.environ.get("REPAIR_LOAD_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError("set REPAIR_LOAD_API_KEY to the raw API key (never commit it)")
        self.client.headers.update({"X-API-Key": api_key, "Content-Type": "application/json"})

    @task(2)
    def liveness(self) -> None:
        self.client.get("/healthz", name="GET /healthz")

    @task(1)
    def readiness(self) -> None:
        with self.client.get("/readyz", name="GET /readyz", catch_response=True) as response:
            if response.status_code not in (200, 503):
                response.failure(f"unexpected status {response.status_code}")

    @task(3)
    def verified_repair(self) -> None:
        self._repair(TYPED_SOURCE, "POST /v1/repair (verified)")

    @task(1)
    def unverified_repair(self) -> None:
        self._repair(BROKEN_SOURCE, "POST /v1/repair (stalled)")

    def _repair(self, artifact: str, name: str) -> None:
        with self.client.post(
            "/v1/repair",
            json={"artifact": artifact},
            name=name,
            catch_response=True,
        ) as response:
            if response.status_code in (429, 503):
                response.success()
                return
            if response.status_code != 200:
                response.failure(f"unexpected status {response.status_code}")
                return
            status = response.json().get("status")
            if status in EXPECTED_REPAIR_STATUSES:
                response.success()
            else:
                response.failure(f"unexpected repair status {status!r}")

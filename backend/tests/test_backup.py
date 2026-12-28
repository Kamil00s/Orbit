"""/api/health says whether the nightly backup still works."""

import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.domain import backup_state

NOW = datetime(2026, 3, 30, 12, tzinfo=UTC)


def test_the_newest_backup_counts() -> None:
    fresh, old = NOW - timedelta(days=1), NOW - timedelta(days=3)

    assert backup_state([], NOW) == "none"
    assert backup_state([old], NOW) == "old"
    assert backup_state([old, fresh, old], NOW) == "ok"


def test_health(client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    folder = tmp_path / "backups"
    monkeypatch.setattr(settings, "backups_folder", folder)
    assert client.get("/api/health").json()["backup"] == "none"  # not even a folder

    folder.mkdir()
    (folder / "unfinished.tmp").touch()
    assert client.get("/api/health").json()["backup"] == "none"

    file = folder / "orbit-2026-03-30_030000.dump"
    file.touch()
    assert client.get("/api/health").json()["backup"] == "ok"
    os.utime(file, (0, 0))  # as if it was made in 1970
    assert client.get("/api/health").json()["backup"] == "old"

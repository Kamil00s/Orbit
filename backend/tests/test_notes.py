"""Notes of events and tasks, and who can see them."""

from datetime import UTC, date, datetime
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.domain import IcsEntry, read_ics, to_ics
from tests.conftest import FRIEND

EVENT = {"type": "event", "title": "Dinner", "starts_at": "2026-11-27T18:00:00+01:00"}
TASK = {"type": "task", "title": "Pay"}
DAY = {"first_day": "2026-11-27", "last_day": "2026-11-27"}


@pytest.mark.parametrize("item", [EVENT, TASK])
def test_notes_are_optional_and_can_be_changed(client: TestClient, item: dict[str, Any]) -> None:
    created = client.post("/api/items", json=item).json()
    assert created["notes"] is None

    path = f"/api/items/{created['id']}"
    data = {**item, "notes": " line 1\nline 2 "}
    assert client.put(path, json=data).json()["notes"] == "line 1\nline 2"
    assert client.put(path, json=item).json()["notes"] is None


@pytest.mark.parametrize("notes", ["", "  ", "x" * 20_001])
def test_wrong_notes_are_rejected(client: TestClient, notes: str) -> None:
    assert client.post("/api/items", json={**TASK, "notes": notes}).status_code == 422


def test_task_keeps_its_notes_when_it_becomes_an_event(client: TestClient) -> None:
    item_id = client.post("/api/items", json={**TASK, "notes": "Account 12"}).json()["id"]

    changed = client.put(f"/api/items/{item_id}", json={**EVENT, "notes": "Account 12"}).json()

    assert (changed["type"], changed["notes"]) == ("event", "Account 12")


def test_guests_see_notes_but_people_who_only_look_do_not(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/shares", json={"username": FRIEND})
    client.post("/api/items", json={**EVENT, "notes": "Code 1234", "guest_ids": [2]})

    [invitation] = friend_client.get("/api/invitations").json()
    [seen] = friend_client.get("/api/shared-calendars/1/events", params=DAY).json()

    assert invitation["notes"] == "Code 1234"
    assert "notes" not in seen


def test_file_for_calendar_apps_can_be_read_back() -> None:
    notes = "a, b; c \\ d\n\nEND:VCALENDAR"
    now = datetime(2026, 11, 24, tzinfo=UTC)

    text = to_ics([IcsEntry("1", "x", date(2026, 11, 27), notes=notes)], now)

    [event] = read_ics(text, ZoneInfo("Europe/Warsaw"), now).events
    assert event.notes == notes

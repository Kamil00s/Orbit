"""Repeating events through the API: what is saved and what the calendar shows."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Item
from tests.conftest import FRIEND

WEEKLY = {"frequency": "weekly", "weekdays": [2]}
LECTURE = {
    "type": "event",
    "title": "Lecture",
    "starts_at": "2026-11-25T10:00:00+01:00",  # a Wednesday
    "ends_at": "2026-11-25T11:30:00+01:00",
    "repeat": WEEKLY,
}
RANGE = {"first_day": "2026-11-23", "last_day": "2026-12-20"}  # four Wednesdays


def create(client: TestClient, **changes: Any) -> int:
    response = client.post("/api/items", json={**LECTURE, **changes})
    assert response.status_code == 201
    item_id: int = response.json()["id"]
    return item_id


def shown(client: TestClient) -> list[str]:
    """What the calendar shows, as "12-02 Lecture"."""
    items = client.get("/api/items", params=RANGE).json()
    return sorted(f"{item['starts_at'][5:10]} {item['title']}" for item in items)


def occurrence(item_id: int, day: str, scope: str) -> str:
    return f"/api/items/{item_id}/occurrences/{day}?scope={scope}"


def moved(day: str, **changes: Any) -> dict[str, Any]:
    """The lecture on this day, as the form would send it."""
    times = {"starts_at": f"{day}T10:00:00+01:00", "ends_at": f"{day}T11:30:00+01:00"}
    return {**LECTURE, **times, **changes}


ALL = ["11-25 Lecture", "12-02 Lecture", "12-09 Lecture", "12-16 Lecture"]


def test_occurrences_are_shown_but_not_saved(client: TestClient, session: Session) -> None:
    item_id = create(client)

    items = client.get("/api/items", params=RANGE).json()

    assert shown(client) == ALL
    assert {item["id"] for item in items} == {item_id}
    assert [item["occurrence_day"] for item in items][1] == "2026-12-02"
    assert items[0]["repeat"] == {**WEEKLY, "interval": 1, "until": None}
    assert session.query(Item).count() == 1


def test_event_without_repeat_has_empty_fields(client: TestClient) -> None:
    create(client, repeat=None)

    [item] = client.get("/api/items", params=RANGE).json()

    assert item["repeat"] is None
    assert item["occurrence_day"] is None


@pytest.mark.parametrize(
    "data",
    [
        {**LECTURE, "repeat": {"frequency": "hourly"}},
        {**LECTURE, "repeat": {"frequency": "weekly"}},
        {**LECTURE, "repeat": {"frequency": "weekly", "weekdays": [3]}},  # starts on Wednesday
        {**LECTURE, "repeat": {**WEEKLY, "until": "2026-11-24"}},  # over before it starts
        {"title": "task", "repeat": {"frequency": "daily"}},  # only events repeat
    ],
)
def test_wrong_repeat_is_rejected(client: TestClient, data: dict[str, Any]) -> None:
    assert client.post("/api/items", json=data).status_code == 422


# --- deleting ---


def test_delete_only_this_one(client: TestClient) -> None:
    item_id = create(client)

    assert client.delete(occurrence(item_id, "2026-12-02", "this")).status_code == 204

    assert shown(client) == ["11-25 Lecture", "12-09 Lecture", "12-16 Lecture"]


def test_delete_this_and_all_future(client: TestClient) -> None:
    item_id = create(client)

    assert client.delete(occurrence(item_id, "2026-12-02", "following")).status_code == 204

    assert shown(client) == ["11-25 Lecture"]


def test_delete_from_the_first_one_removes_the_whole_series(
    client: TestClient, session: Session
) -> None:
    item_id = create(client)
    client.delete(occurrence(item_id, "2026-11-25", "this"))

    client.delete(occurrence(item_id, "2026-12-02", "following"))  # now this one is the first

    assert shown(client) == []
    assert session.query(Item).count() == 0


def test_deleting_the_future_takes_changed_occurrences_too(client: TestClient) -> None:
    item_id = create(client)
    client.put(occurrence(item_id, "2026-11-25", "this"), json=moved("2026-11-26"))
    client.put(occurrence(item_id, "2026-12-09", "this"), json=moved("2026-12-10"))

    client.delete(occurrence(item_id, "2026-12-02", "following"))

    assert shown(client) == ["11-26 Lecture"]  # the past stays as it was


# --- changing ---


def test_change_only_this_one(client: TestClient) -> None:
    item_id = create(client)

    changed = moved("2026-12-03", title="Moved")
    response = client.put(occurrence(item_id, "2026-12-02", "this"), json=changed)

    assert response.json()["repeat"] is None
    assert response.json()["id"] != item_id
    assert shown(client) == ["11-25 Lecture", "12-03 Moved", "12-09 Lecture", "12-16 Lecture"]


def test_change_this_and_all_future(client: TestClient) -> None:
    item_id = create(client)
    client.delete(occurrence(item_id, "2026-12-09", "this"))

    changed = moved("2026-12-02", title="New name")
    client.put(occurrence(item_id, "2026-12-02", "following"), json=changed)

    assert shown(client) == ["11-25 Lecture", "12-02 New name", "12-16 New name"]


def test_change_from_the_first_one_keeps_one_series(client: TestClient, session: Session) -> None:
    item_id = create(client)

    changed = moved("2026-11-25", title="New name")
    response = client.put(occurrence(item_id, "2026-11-25", "following"), json=changed)

    assert response.json()["id"] == item_id
    assert shown(client) == [text.replace("Lecture", "New name") for text in ALL]
    assert session.query(Item).count() == 1


def test_moving_the_future_to_another_weekday(client: TestClient) -> None:
    item_id = create(client)

    thursdays = moved("2026-12-03", repeat={"frequency": "weekly", "weekdays": [3]})
    client.put(occurrence(item_id, "2026-12-02", "following"), json=thursdays)

    assert shown(client) == ["11-25 Lecture", "12-03 Lecture", "12-10 Lecture", "12-17 Lecture"]


def test_changing_the_future_does_not_bring_back_a_changed_occurrence(client: TestClient) -> None:
    item_id = create(client)
    client.put(occurrence(item_id, "2026-12-09", "this"), json=moved("2026-12-10", title="Moved"))

    changed = moved("2026-12-02", title="New name")
    new_id = client.put(occurrence(item_id, "2026-12-02", "following"), json=changed).json()["id"]
    expected = ["11-25 Lecture", "12-02 New name", "12-10 Moved", "12-16 New name"]
    assert shown(client) == expected

    # and it still belongs to the series: deleting the future takes it as well
    client.delete(occurrence(new_id, "2026-12-02", "following"))
    assert shown(client) == ["11-25 Lecture"]


def test_stop_repeating_from_some_day(client: TestClient) -> None:
    item_id = create(client)

    changed = moved("2026-12-02", repeat=None)
    client.put(occurrence(item_id, "2026-12-02", "following"), json=changed)

    assert shown(client) == ["11-25 Lecture", "12-02 Lecture"]


def test_normal_event_can_start_repeating(client: TestClient) -> None:
    item_id = create(client, repeat=None)

    client.put(f"/api/items/{item_id}", json=LECTURE)

    assert shown(client) == ALL


def test_one_occurrence_can_become_a_task(client: TestClient) -> None:
    item_id = create(client)

    task = {"type": "task", "title": "Watch the recording"}
    client.put(occurrence(item_id, "2026-12-02", "this"), json=task)

    assert shown(client) == ["11-25 Lecture", "12-09 Lecture", "12-16 Lecture"]
    [saved] = client.get("/api/items/without-hours").json()
    assert saved["title"] == "Watch the recording"


@pytest.mark.parametrize("scope", ["this", "following"])
def test_day_when_it_does_not_happen_is_404(client: TestClient, scope: str) -> None:
    repeating = create(client)
    single = create(client, repeat=None)

    for path in (
        occurrence(repeating, "2026-12-03", scope),
        occurrence(single, "2026-11-25", scope),
        occurrence(999, "2026-11-25", scope),
    ):
        assert client.delete(path).status_code == 404
        assert client.put(path, json=LECTURE).status_code == 404


def test_unknown_scope_is_rejected(client: TestClient) -> None:
    item_id = create(client)

    assert client.delete(occurrence(item_id, "2026-12-02", "everything")).status_code == 422
    assert shown(client) == ALL


# --- other people ---


def test_viewer_sees_occurrences_but_cannot_touch_them(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = create(client)
    path = occurrence(item_id, "2026-12-02", "following")
    assert friend_client.delete(path).status_code == 404
    client.post("/api/shares", json={"username": FRIEND})

    seen = friend_client.get("/api/shared-calendars/1/events", params=RANGE).json()

    assert [event["occurrence_day"][5:] for event in seen] == ["11-25", "12-02", "12-09", "12-16"]
    assert friend_client.delete(path).status_code == 404
    assert friend_client.get("/api/items", params=RANGE).json() == []
    assert shown(client) == ALL

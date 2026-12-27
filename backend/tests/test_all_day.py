"""Events without hours: birthdays, holidays."""

from datetime import UTC, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from tests.conftest import FRIEND

BIRTHDAY = {
    "type": "event",
    "title": "Birthday",
    "starts_at": "2026-11-25T00:00:00+01:00",  # midnight in Poland, still the 24th in UTC
    "all_day": True,
}


def titles_on(client: TestClient, day: str) -> list[str]:
    params = {"first_day": day, "last_day": day}
    return [item["title"] for item in client.get("/api/items", params=params).json()]


def test_all_day_event_is_only_on_its_day(client: TestClient) -> None:
    response = client.post("/api/items", json=BIRTHDAY)

    assert response.status_code == 201
    assert (response.json()["all_day"], response.json()["ends_at"]) == (True, None)
    assert titles_on(client, "2026-11-24") == []
    assert titles_on(client, "2026-11-25") == ["Birthday"]
    assert titles_on(client, "2026-11-26") == []


def test_event_has_hours_unless_said_otherwise(client: TestClient) -> None:
    event = {"type": "event", "title": "Lecture", "starts_at": "2026-11-25T10:00:00+01:00"}

    assert client.post("/api/items", json=event).json()["all_day"] is False


@pytest.mark.parametrize(
    "data",
    [
        {**BIRTHDAY, "ends_at": "2026-11-25T10:00:00+01:00"},  # all day has no end hour
        {"type": "task", "title": "x", "all_day": True},  # only events have it
    ],
)
def test_wrong_all_day_is_rejected(client: TestClient, data: dict[str, Any]) -> None:
    assert client.post("/api/items", json=data).status_code == 422


def test_event_can_become_all_day_and_get_its_hours_back(client: TestClient) -> None:
    hours = {**BIRTHDAY, "all_day": False, "ends_at": "2026-11-25T02:00:00+01:00"}
    item_id = client.post("/api/items", json=hours).json()["id"]

    changed = client.put(f"/api/items/{item_id}", json=BIRTHDAY).json()
    assert (changed["all_day"], changed["ends_at"]) == (True, None)

    assert client.put(f"/api/items/{item_id}", json=hours).json()["all_day"] is False


def test_changed_into_a_task_it_is_not_all_day_anymore(client: TestClient) -> None:
    item_id = client.post("/api/items", json=BIRTHDAY).json()["id"]

    client.put(f"/api/items/{item_id}", json={"title": "Buy a gift"})
    back = client.put(f"/api/items/{item_id}", json={**BIRTHDAY, "all_day": False}).json()

    assert back["all_day"] is False


@pytest.mark.parametrize("sunday", ["2027-03-28", "2026-10-25"])  # 23 hours and 25 hours
def test_repeating_all_day_event_takes_one_day_also_at_clock_change(
    client: TestClient, sunday: str
) -> None:
    daily = {**BIRTHDAY, "starts_at": "2026-10-01T00:00:00+02:00", "repeat": {"frequency": "daily"}}
    client.post("/api/items", json=daily)

    params = {"first_day": sunday, "last_day": sunday}
    [event] = client.get("/api/items", params=params).json()

    assert (event["occurrence_day"], event["all_day"]) == (sunday, True)


def test_other_people_see_that_it_is_all_day(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/shares", json={"username": FRIEND})
    client.post("/api/items", json=BIRTHDAY)
    path = "/api/shared-calendars/1"
    suggestion = {key: value for key, value in BIRTHDAY.items() if key != "type"}
    assert friend_client.post(f"{path}/suggestions", json=suggestion).status_code == 201

    params = {"first_day": "2026-11-25", "last_day": "2026-11-25"}
    events = friend_client.get(f"{path}/events", params=params).json()

    assert [event["all_day"] for event in events] == [True, True]


def test_calendar_apps_get_a_date_without_an_hour(client: TestClient) -> None:
    warsaw = ZoneInfo("Europe/Warsaw")
    tomorrow = datetime.now(UTC).astimezone(warsaw).date() + timedelta(days=1)
    midnight = datetime.combine(tomorrow, time.min, warsaw)
    client.post("/api/items", json={**BIRTHDAY, "starts_at": midnight.isoformat()})

    text = client.get(client.post("/api/calendar-feed").json()["path"]).text

    assert f"DTSTART;VALUE=DATE:{tomorrow:%Y%m%d}\r\nSUMMARY:Birthday" in text

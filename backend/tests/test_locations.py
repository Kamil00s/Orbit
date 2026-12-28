"""Where an event happens, and the suggested locations."""

from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.domain import IcsEntry, most_common_locations, to_ics
from tests.conftest import FRIEND

EVENT = {"type": "event", "title": "Training", "starts_at": "2026-11-25T10:00:00+01:00"}
WEEK = {"first_day": "2026-11-23", "last_day": "2026-11-29"}
OWNER_ID = 1


def add(client: TestClient, **fields: Any) -> dict[str, Any]:
    response = client.post("/api/items", json={**EVENT, **fields})
    assert response.status_code == 201
    item: dict[str, Any] = response.json()
    return item


def suggested(client: TestClient) -> list[str]:
    locations: list[str] = client.get("/api/items/locations").json()
    return locations


# --- choosing the most frequent ones ---


def test_no_locations_yet() -> None:
    assert most_common_locations([]) == []


def test_most_frequent_first_and_the_newest_wins_a_tie() -> None:
    assert most_common_locations(["Cafe", "Office", "Gym", "Gym"]) == ["Gym", "Cafe", "Office"]


def test_letter_case_does_not_matter_and_the_newest_spelling_is_shown() -> None:
    assert most_common_locations(["Łódź", "Gym", "łódź"]) == ["Łódź", "Gym"]


def test_only_a_few_are_suggested() -> None:
    assert most_common_locations(["a", "b", "c"], limit=2) == ["a", "b"]
    assert len(most_common_locations([str(number) for number in range(20)])) == 5


# --- saving ---


def test_location_is_optional_and_trimmed(client: TestClient) -> None:
    assert add(client)["location"] is None
    assert add(client, location="  Gym ")["location"] == "Gym"


@pytest.mark.parametrize(
    "data",
    [
        {**EVENT, "location": "  "},
        {**EVENT, "location": "x" * 201},
        {"type": "task", "title": "x", "location": "Gym"},  # only events have it
    ],
)
def test_wrong_location_is_rejected(client: TestClient, data: dict[str, Any]) -> None:
    assert client.post("/api/items", json=data).status_code == 422


def test_location_can_be_changed_and_disappears_with_the_event(client: TestClient) -> None:
    path = f"/api/items/{add(client, location='Gym')['id']}"

    assert client.put(path, json={**EVENT, "location": "Pool"}).json()["location"] == "Pool"

    client.put(path, json={"type": "task", "title": "x"})
    assert suggested(client) == []  # a task doesn't keep a hidden location


def test_every_occurrence_has_the_location(client: TestClient) -> None:
    add(client, location="Gym", repeat={"frequency": "daily"})

    items = client.get("/api/items", params=WEEK).json()

    assert [item["location"] for item in items] == ["Gym"] * 5  # Wednesday to Sunday
    assert suggested(client) == ["Gym"]


# --- suggestions belong to one person ---


def test_suggested_locations(client: TestClient) -> None:
    assert suggested(client) == []
    for location in ("Gym", "Office", "gym", None):
        add(client, location=location)

    assert suggested(client) == ["gym", "Office"]


def test_other_people_do_not_get_my_locations(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/shares", json={"username": FRIEND})
    add(client, location="Gym")

    assert suggested(friend_client) == []


def test_suggested_locations_need_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/items/locations").status_code == 401


# --- other people and other apps ---


def test_suggested_event_has_its_location_on_both_sides(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/shares", json={"username": FRIEND})
    dinner = {"title": "Dinner", "starts_at": EVENT["starts_at"], "location": "Cafe"}
    shared = f"/api/shared-calendars/{OWNER_ID}"

    item_id = friend_client.post(f"{shared}/suggestions", json=dinner).json()["id"]

    assert friend_client.get(f"{shared}/events", params=WEEK).json()[0]["location"] == "Cafe"
    assert client.get("/api/suggestions").json()[0]["location"] == "Cafe"
    assert suggested(client) == []  # not accepted yet, so it is not the owner's place
    client.post(f"/api/suggestions/{item_id}/accept")
    assert suggested(client) == ["Cafe"]


def test_location_in_the_file_for_calendar_apps() -> None:
    entries = [
        IcsEntry("1", "x", date(2026, 11, 27), location="Main St 5, Lodz"),
        IcsEntry("2", "x", date(2026, 11, 27)),
    ]

    text = to_ics(entries, datetime(2026, 11, 24, tzinfo=UTC))

    assert "LOCATION:Main St 5\\, Lodz\r\n" in text
    assert text.count("LOCATION") == 1


@pytest.mark.parametrize("all_day", [False, True])
def test_link_has_the_location(client: TestClient, all_day: bool) -> None:
    midnight = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    add(client, starts_at=str(midnight), all_day=all_day, location="Gym")

    path = client.post("/api/calendar-feed").json()["path"]

    assert "LOCATION:Gym" in client.get(path).text

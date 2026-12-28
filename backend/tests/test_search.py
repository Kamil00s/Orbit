from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.domain import Occurrence, Repeat, Series

WARSAW = ZoneInfo("Europe/Warsaw")


def in_days(count: int) -> str:
    return (datetime.now(UTC) + timedelta(days=count)).isoformat()


def add(client: TestClient, **fields: object) -> int:
    response = client.post("/api/items", json=fields)
    assert response.status_code == 201
    return int(response.json()["id"])


def titles(client: TestClient, text: str) -> list[str]:
    response = client.post("/api/items/search", json={"text": text})
    assert response.status_code == 200
    return [item["title"] for item in response.json()]


def test_finds_in_the_title_location_and_notes(client: TestClient) -> None:
    add(client, title="Żółta farba")
    add(client, type="event", title="Party", starts_at=in_days(1), location="ul. Żółta 5")
    add(client, title="Shopping", notes="milk\nżółta papryka")
    add(client, title="Something else")

    assert sorted(titles(client, " ŻÓŁTA ")) == ["Party", "Shopping", "Żółta farba"]


def test_accents_dont_matter(client: TestClient) -> None:
    add(client, title="Łódź, źródło")
    add(client, title="lodz")

    assert sorted(titles(client, "lodz")) == ["lodz", "Łódź, źródło"]
    assert sorted(titles(client, "ŁÓDŹ")) == ["lodz", "Łódź, źródło"]


def test_the_closest_to_now_first(client: TestClient) -> None:
    add(client, type="event", title="x far", starts_at=in_days(300))
    add(client, type="event", title="x yesterday", starts_at=in_days(-1))
    add(client, title="x in a week", due_at=str(date.today() + timedelta(days=7)))
    add(client, title="x no day")

    assert titles(client, "x") == ["x no day", "x yesterday", "x in a week", "x far"]


def test_a_series_is_found_once_on_its_next_day(client: TestClient) -> None:
    start = datetime.now(UTC) - timedelta(days=10, hours=1)
    repeat = {"frequency": "daily"}
    add(client, type="event", title="Gym", starts_at=start.isoformat(), repeat=repeat)

    [found] = client.post("/api/items/search", json={"text": "gym"}).json()

    starts_at = datetime.fromisoformat(found["starts_at"])
    assert timedelta() < starts_at - datetime.now(UTC) < timedelta(days=1, hours=1)
    assert found["occurrence_day"] == str(starts_at.astimezone(WARSAW).date())


@pytest.mark.parametrize("text", ["%", "_", "\\"])
def test_special_characters_are_ordinary(client: TestClient, text: str) -> None:
    add(client, title="nothing special")
    add(client, title=f"100{text}")

    assert titles(client, text) == [f"100{text}"]


def test_other_people_are_private_until_i_accept(
    client: TestClient, friend_client: TestClient
) -> None:
    assert client.post("/api/shares", json={"username": "friend"}).status_code == 201
    friend = friend_client.get("/api/auth/me").json()["id"]
    add(client, title="secret task")
    event = add(
        client, type="event", title="secret party", starts_at=in_days(1), guest_ids=[friend]
    )
    assert titles(friend_client, "secret") == []

    assert friend_client.post(f"/api/invitations/{event}/accept").status_code == 204

    [found] = friend_client.post("/api/items/search", json={"text": "secret"}).json()
    assert (found["title"], found["invited_by"]["username"]) == ("secret party", "owner")


@pytest.mark.parametrize("text", ["", "  ", "x" * 201])
def test_wrong_text_is_rejected(client: TestClient, text: str) -> None:
    assert client.post("/api/items/search", json={"text": text}).status_code == 422


def test_search_needs_login(anon_client: TestClient) -> None:
    assert anon_client.post("/api/items/search", json={"text": "x"}).status_code == 401


# --- Series.nearest_to ---


def at_ten(month: int, day: int) -> datetime:
    return datetime(2026, month, day, 10, tzinfo=WARSAW)


def series(until: date | None = None, skipped: tuple[date, ...] = ()) -> Series:
    return Series(at_ten(3, 27), None, Repeat("daily", until=until), list(skipped), WARSAW)


def day_of(occurrence: Occurrence | None) -> date | None:
    return None if occurrence is None else occurrence.day


def test_nearest_is_the_next_one_also_after_the_clock_change() -> None:
    found = series(skipped=(date(2026, 3, 29),)).nearest_to(at_ten(3, 28) + timedelta(minutes=1))

    assert day_of(found) == date(2026, 3, 30)
    assert found is not None and found.starts_at == at_ten(3, 30)  # still ten o'clock


def test_nearest_of_a_finished_series_is_the_last_one() -> None:
    assert day_of(series(until=date(2026, 3, 31)).nearest_to(at_ten(5, 1))) == date(2026, 3, 31)


def test_nearest_of_a_series_with_everything_deleted() -> None:
    only_day = date(2026, 3, 27)

    assert series(until=only_day, skipped=(only_day,)).nearest_to(at_ten(5, 1)) is None

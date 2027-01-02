"""The countdown: what was chosen for it and is still ahead."""

from datetime import date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.domain import is_ahead, own_choice
from tests.conftest import FRIEND

WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 10, 25, 12, 0, tzinfo=WARSAW)  # the day when the clock goes back


def midnight(month: int, day: int) -> datetime:
    return datetime(2026, month, day, tzinfo=WARSAW)


# --- is it still ahead? ---


def test_event_with_hours_is_ahead_until_it_starts() -> None:
    later, earlier = NOW + timedelta(minutes=1), NOW - timedelta(minutes=1)

    assert is_ahead(later, None, False, NOW, WARSAW)
    assert not is_ahead(NOW, None, False, NOW, WARSAW)
    assert not is_ahead(earlier, later, False, NOW, WARSAW)


def test_all_day_event_is_ahead_until_its_last_day_ends() -> None:
    assert is_ahead(midnight(10, 25), None, True, NOW, WARSAW)
    assert not is_ahead(midnight(10, 24), None, True, NOW, WARSAW)
    assert is_ahead(midnight(10, 23), midnight(10, 26), True, NOW, WARSAW)
    assert not is_ahead(midnight(10, 23), midnight(10, 25), True, NOW, WARSAW)


def test_all_day_event_lasts_until_midnight_of_the_25_hour_day() -> None:
    late = datetime(2026, 10, 25, 23, 59, tzinfo=WARSAW)

    assert is_ahead(midnight(10, 25), None, True, late, WARSAW)
    assert not is_ahead(midnight(10, 25), None, True, midnight(10, 26), WARSAW)


# --- what to remember on an item ---


def test_only_a_choice_different_from_the_category_is_remembered() -> None:
    assert own_choice(pinned=True, category_pinned=False) is True
    assert own_choice(pinned=False, category_pinned=True) is False
    assert own_choice(pinned=True, category_pinned=True) is None
    assert own_choice(pinned=False, category_pinned=False) is None


# --- through the API ---


def today() -> date:
    return datetime.now(WARSAW).date()


def start_in(days: int) -> str:
    return datetime.combine(today() + timedelta(days=days), time(10), WARSAW).isoformat()


def add_event(client: TestClient, title: str, days: int, **fields: Any) -> int:
    event = {"type": "event", "title": title, "starts_at": start_in(days), **fields}
    item_id: int = client.post("/api/items", json=event).json()["id"]
    return item_id


def add_category(client: TestClient) -> int:
    response = client.post("/api/categories", json={"name": "Exam", "color": "red"})
    category_id: int = response.json()["id"]
    return category_id


def choose(client: TestClient, kind: str, one: int, chosen: bool = True) -> int:
    return client.put(f"/api/{kind}/{one}/countdown", json={"in_countdown": chosen}).status_code


def titles(client: TestClient) -> list[str]:
    return [item["title"] for item in client.get("/api/stats/countdown").json()]


def test_nothing_is_counted_down_until_chosen(client: TestClient) -> None:
    item_id = add_event(client, "Trip", 5)
    assert titles(client) == []

    assert choose(client, "items", item_id) == 204
    assert titles(client) == ["Trip"]

    choose(client, "items", item_id, chosen=False)
    assert titles(client) == []


def test_category_brings_everything_in_it_also_added_later(client: TestClient) -> None:
    category_id = add_category(client)
    add_event(client, "Physics", 9, category_id=category_id)
    add_event(client, "Dentist", 2)
    choose(client, "categories", category_id)
    add_event(client, "Calculus", 4, category_id=category_id)

    assert titles(client) == ["Calculus", "Physics"]
    [category] = client.get("/api/categories").json()
    assert category["in_countdown"] is True


def test_unpinned_category_takes_its_items_away_but_not_those_chosen_alone(
    client: TestClient,
) -> None:
    category_id = add_category(client)
    add_event(client, "Physics", 9, category_id=category_id)
    alone = add_event(client, "Calculus", 4, category_id=category_id)
    choose(client, "items", alone)
    choose(client, "categories", category_id)
    assert titles(client) == ["Calculus", "Physics"]

    choose(client, "categories", category_id, chosen=False)
    assert titles(client) == ["Calculus"]


def test_one_item_can_be_unpinned_from_a_pinned_category(client: TestClient) -> None:
    category_id = add_category(client)
    choose(client, "categories", category_id)
    physics = add_event(client, "Physics", 9, category_id=category_id)
    add_event(client, "Calculus", 4, category_id=category_id)

    choose(client, "items", physics, chosen=False)
    assert titles(client) == ["Calculus"]
    assert len(client.get("/api/items/without-hours").json()) == 0
    days = {"first_day": str(today()), "last_day": str(today() + timedelta(days=10))}
    assert len(client.get("/api/items", params=days).json()) == 2  # still in the calendar

    choose(client, "items", physics)
    assert titles(client) == ["Calculus", "Physics"]
    choose(client, "categories", category_id, chosen=False)
    assert titles(client) == []


def test_pinning_a_category_brings_back_what_was_unpinned(client: TestClient) -> None:
    category_id = add_category(client)
    choose(client, "categories", category_id)
    physics = add_event(client, "Physics", 9, category_id=category_id)
    choose(client, "items", physics, chosen=False)

    choose(client, "categories", category_id, chosen=False)
    assert titles(client) == []
    choose(client, "categories", category_id)
    assert titles(client) == ["Physics"]


def test_unpinning_a_changed_occurrence_unpins_the_whole_series(client: TestClient) -> None:
    item_id = add_event(client, "Match", 2, repeat={"frequency": "daily"})
    choose(client, "items", item_id)
    day = today() + timedelta(days=2)
    final = {"type": "event", "title": "Final", "starts_at": start_in(2)}
    url = f"/api/items/{item_id}/occurrences/{day}"
    changed = client.put(url, params={"scope": "this"}, json=final).json()["id"]

    choose(client, "items", changed, chosen=False)
    assert titles(client) == []


def test_past_items_done_tasks_and_tasks_without_a_day_are_left_out(client: TestClient) -> None:
    category_id = add_category(client)
    choose(client, "categories", category_id)
    add_event(client, "Past", -1, category_id=category_id)

    def add_task(title: str, days: int | None) -> int:
        due_at = None if days is None else str(today() + timedelta(days=days))
        task = {"title": title, "due_at": due_at, "category_id": category_id}
        item_id: int = client.post("/api/items", json=task).json()["id"]
        return item_id

    add_task("Someday", None)
    add_task("Late", -1)
    done = add_task("Done", 1)
    client.put(f"/api/items/{done}/completed", json={"completed": True})
    add_task("Report", 3)
    add_task("Today", 0)

    assert titles(client) == ["Today", "Report"]


def test_series_is_there_once_as_its_next_occurrence(client: TestClient) -> None:
    daily = {"frequency": "daily"}
    item_id = add_event(client, "Training", -3, repeat=daily)
    choose(client, "items", item_id)

    [item] = client.get("/api/stats/countdown").json()

    assert datetime.fromisoformat(item["starts_at"]) > datetime.now(WARSAW)
    assert item["occurrence_day"] is not None


def test_all_day_series_counts_today(client: TestClient) -> None:
    first = datetime.combine(today(), time.min, WARSAW).isoformat()
    repeat = {"frequency": "yearly"}
    item_id = add_event(client, "Birthday", 0, starts_at=first, all_day=True, repeat=repeat)
    choose(client, "items", item_id)

    [item] = client.get("/api/stats/countdown").json()
    assert item["occurrence_day"] == str(today())


def test_finished_series_is_left_out(client: TestClient) -> None:
    repeat = {"frequency": "daily", "until": str(today() - timedelta(days=1))}
    choose(client, "items", add_event(client, "Course", -3, repeat=repeat))

    assert titles(client) == []


def test_changed_occurrence_takes_the_place_of_its_series(client: TestClient) -> None:
    item_id = add_event(client, "Match", 2, repeat={"frequency": "daily"})
    choose(client, "items", item_id)
    day = today() + timedelta(days=2)
    final = {"type": "event", "title": "Final", "starts_at": start_in(2)}
    client.put(f"/api/items/{item_id}/occurrences/{day}", params={"scope": "this"}, json=final)

    assert titles(client) == ["Final"]


def test_editing_keeps_the_choice(client: TestClient) -> None:
    item_id = add_event(client, "Trip", 5)
    choose(client, "items", item_id)
    event = {"type": "event", "title": "Long trip", "starts_at": start_in(6)}
    client.put(f"/api/items/{item_id}", json=event)

    assert titles(client) == ["Long trip"]


def test_cannot_choose_what_belongs_to_someone_else(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id, category_id = add_event(client, "Trip", 5), add_category(client)

    assert choose(friend_client, "items", item_id) == 404
    assert choose(friend_client, "categories", category_id) == 404


def test_guest_does_not_see_the_choice_of_the_owner(
    client: TestClient, friend_client: TestClient
) -> None:
    friend_id = client.post("/api/shares", json={"username": FRIEND}).json()["user"]["id"]
    item_id = add_event(client, "Trip", 5, guest_ids=[friend_id])
    choose(client, "items", item_id)
    friend_client.post(f"/api/invitations/{item_id}/accept")

    days = {"first_day": str(today()), "last_day": str(today() + timedelta(days=7))}
    [event] = friend_client.get("/api/items", params=days).json()
    assert event["in_countdown"] is None
    assert titles(friend_client) == []


def test_countdown_needs_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/stats/countdown").status_code == 401

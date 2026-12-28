from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.domain import suggest_steps

TODAY = date(2026, 3, 20)


def add(client: TestClient, **fields: object) -> int:
    response = client.post("/api/items", json=fields)
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def tasks(client: TestClient) -> dict[str, dict[str, object]]:
    return {task["title"]: task for task in client.get("/api/items/without-hours").json()}


# --- steps ---


def test_steps_and_progress(client: TestClient) -> None:
    goal = add(client, title="Run again")
    add(client, title="No day", parent_id=goal)
    shoes = add(client, title="Buy shoes", parent_id=goal, due_at="2026-11-25")
    client.put(f"/api/items/{shoes}/completed", json={"completed": True})

    steps = client.get(f"/api/items/{goal}/steps").json()
    assert [step["title"] for step in steps] == ["Buy shoes", "No day"]
    assert steps[0]["parent"] == {"id": goal, "title": "Run again"}
    progress = [step["completed_at"] is not None for step in tasks(client)["Run again"]["steps"]]  # type: ignore[attr-defined]
    assert progress == [False, True]


def test_an_event_can_have_steps_and_guests_dont_see_them(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/shares", json={"username": "friend"})
    friend = friend_client.get("/api/auth/me").json()["id"]
    start = datetime.now(UTC) + timedelta(days=1)
    party = add(
        client, type="event", title="Party", starts_at=start.isoformat(), guest_ids=[friend]
    )
    add(client, title="Bake a cake", parent_id=party)
    friend_client.post(f"/api/invitations/{party}/accept")

    [mine] = client.post("/api/items/search", json={"text": "party"}).json()
    [theirs] = friend_client.post("/api/items/search", json={"text": "party"}).json()
    assert (len(mine["steps"]), theirs["steps"]) == (1, [])
    assert friend_client.get(f"/api/items/{party}/steps").status_code == 404


def test_editing_keeps_the_step_in_place_and_deleting_the_goal_keeps_steps(
    client: TestClient,
) -> None:
    goal = add(client, title="Goal")
    step = add(client, title="Step", parent_id=goal)

    assert client.put(f"/api/items/{step}", json={"title": "Better step"}).status_code == 200
    assert tasks(client)["Better step"]["parent"] == {"id": goal, "title": "Goal"}

    assert client.delete(f"/api/items/{goal}").status_code == 204
    assert tasks(client)["Better step"]["parent"] is None

    again = add(client, title="Goal")
    assert client.put(f"/api/items/{step}/parent", json={"parent_id": again}).status_code == 200
    assert len(client.get(f"/api/items/{again}/steps").json()) == 1


def test_a_step_that_becomes_an_event_is_not_a_step(client: TestClient) -> None:
    goal = add(client, title="Goal")
    step = add(client, title="Step", parent_id=goal)

    event = {"type": "event", "title": "Step", "starts_at": "2026-11-25T10:00:00Z"}
    assert client.put(f"/api/items/{step}", json=event).status_code == 200

    assert client.get(f"/api/items/{goal}/steps").json() == []


def test_only_one_level(client: TestClient) -> None:
    goal = add(client, title="Goal")
    step = add(client, title="Step", parent_id=goal)
    other = add(client, title="Other")

    deeper = client.post("/api/items", json={"title": "x", "parent_id": step})
    itself = client.put(f"/api/items/{other}/parent", json={"parent_id": other})
    with_steps = client.put(f"/api/items/{goal}/parent", json={"parent_id": other})

    assert [one.status_code for one in (deeper, itself, with_steps)] == [422, 422, 422]


def test_a_repeating_event_has_no_steps(client: TestClient) -> None:
    event = {"type": "event", "title": "Exam", "starts_at": "2026-11-25T10:00:00Z"}
    exam = add(client, **event)
    step = add(client, title="Read", parent_id=exam)

    repeating = {**event, "repeat": {"frequency": "daily"}}
    assert client.put(f"/api/items/{exam}", json=repeating).status_code == 200

    assert tasks(client)["Read"]["parent"] is None  # still on the list, as an ordinary task
    back = client.put(f"/api/items/{step}/parent", json={"parent_id": exam})
    assert back.status_code == 422


def test_not_under_someone_elses_item(client: TestClient, friend_client: TestClient) -> None:
    goal = add(client, title="Goal")
    mine = add(friend_client, title="Mine")

    created = friend_client.post("/api/items", json={"title": "x", "parent_id": goal})
    assert created.status_code == 404
    moved = friend_client.put(f"/api/items/{mine}/parent", json={"parent_id": goal})
    assert moved.status_code == 404


# --- undo after deleting one occurrence ---


def test_a_deleted_occurrence_comes_back(client: TestClient, friend_client: TestClient) -> None:
    event = {"type": "event", "title": "Gym", "starts_at": "2026-11-23T10:00:00Z"}
    gym = add(client, **event, repeat={"frequency": "daily"})
    week = {"first_day": "2026-11-23", "last_day": "2026-11-29"}
    day = f"/api/items/{gym}/occurrences/2026-11-25"

    client.delete(f"{day}?scope=this")
    client.delete(f"/api/items/{gym}/occurrences/2026-11-26?scope=this")
    assert len(client.get("/api/items", params=week).json()) == 5

    assert friend_client.post(f"{day}/restore").status_code == 404
    assert client.post(f"{day}/restore").status_code == 204
    days = [one["occurrence_day"] for one in client.get("/api/items", params=week).json()]
    assert "2026-11-25" in days
    assert "2026-11-26" not in days  # deleted separately, so it stays deleted


# --- steps before an exam ---


def test_steps_are_spread_until_the_day_before() -> None:
    # over the clock change on 29 March: only days are counted, so it doesn't matter
    steps = suggest_steps("Egzamin z analizy", None, date(2026, 4, 10), TODAY, "pl")

    assert [step.due_at for step in steps] == [
        date(2026, 3, 28),
        date(2026, 4, 4),
        date(2026, 4, 9),
    ]
    assert steps[-1].title == "Szybka powtórka"


@pytest.mark.parametrize(
    ("title", "category", "days", "count"),
    [
        ("Calculus", "Exam", 30, 3),  # the category is enough
        ("Kolokwium z fizyki", None, 4, 3),
        ("Exam", None, 3, 0),  # too close
        ("Exam", None, -5, 0),
        ("Dentist", None, 30, 0),
        ("Dentist", "Health", 30, 0),
    ],
)
def test_when_steps_are_suggested(
    title: str, category: str | None, days: int, count: int
) -> None:
    steps = suggest_steps(title, category, TODAY + timedelta(days=days), TODAY, "en")

    assert len(steps) == count
    assert all(TODAY < step.due_at < TODAY + timedelta(days=days) for step in steps)
    assert len({step.due_at for step in steps}) == count


def test_suggested_steps_save_nothing(client: TestClient) -> None:
    day = str(date.today() + timedelta(days=30))
    exam = add(client, title="Exam", due_at=day)
    no_day = add(client, title="Exam someday")

    assert len(client.get(f"/api/items/{exam}/suggested-steps?language=en").json()) == 3
    assert client.get(f"/api/items/{no_day}/suggested-steps?language=en").json() == []
    assert client.get(f"/api/items/{exam}/steps").json() == []

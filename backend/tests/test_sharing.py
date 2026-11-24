"""Two people on one server: `client` is the owner, `friend_client` is the other person."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models import Item, User
from tests.conftest import FRIEND, USERNAME

WEEK = {"first_day": "2026-11-23", "last_day": "2026-11-29"}
EVENT = {"type": "event", "title": "Lecture", "starts_at": "2026-11-25T10:00:00+01:00"}
SUGGESTION = {"title": "Dinner", "starts_at": "2026-11-27T18:00:00+01:00"}
OWNER_ID = 1
FRIEND_ID = 2


def share(client: TestClient) -> int:
    """The owner gives the friend access. Returns the id of the share."""
    response = client.post("/api/shares", json={"username": FRIEND})
    assert response.status_code == 201
    share_id: int = response.json()["id"]
    return share_id


def suggest(friend_client: TestClient) -> int:
    path = f"/api/shared-calendars/{OWNER_ID}/suggestions"
    response = friend_client.post(path, json=SUGGESTION)
    assert response.status_code == 201
    item_id: int = response.json()["id"]
    return item_id


def titles_in_week(client: TestClient) -> list[str]:
    return [item["title"] for item in client.get("/api/items", params=WEEK).json()]


def titles_seen_by(friend_client: TestClient) -> list[str]:
    path = f"/api/shared-calendars/{OWNER_ID}/events"
    return [item["title"] for item in friend_client.get(path, params=WEEK).json()]


# --- everyone has their own things ---


def test_without_sharing_nothing_is_visible(client: TestClient, friend_client: TestClient) -> None:
    client.post("/api/items", json=EVENT)
    client.post("/api/items", json={"title": "task"})
    client.post("/api/categories", json={"name": "Home", "color": "blue"})

    assert friend_client.get("/api/items", params=WEEK).json() == []
    assert friend_client.get("/api/items/without-hours").json() == []
    assert friend_client.get("/api/categories").json() == []


@pytest.mark.parametrize("is_shared", [False, True])  # sharing doesn't let anyone edit
def test_other_persons_item_cannot_be_changed(
    client: TestClient, friend_client: TestClient, is_shared: bool
) -> None:
    item_id = client.post("/api/items", json=EVENT).json()["id"]
    task_id = client.post("/api/items", json={"title": "task"}).json()["id"]
    if is_shared:
        share(client)

    assert friend_client.put(f"/api/items/{item_id}", json=EVENT).status_code == 404
    assert friend_client.delete(f"/api/items/{item_id}").status_code == 404
    done = {"completed": True}
    assert friend_client.put(f"/api/items/{task_id}/completed", json=done).status_code == 404
    assert titles_in_week(client) == ["Lecture"]


def test_other_persons_category_cannot_be_used_or_changed(
    client: TestClient, friend_client: TestClient
) -> None:
    category = {"name": "Home", "color": "blue"}
    category_id = client.post("/api/categories", json=category).json()["id"]

    data = {"title": "x", "category_id": category_id}
    assert friend_client.post("/api/items", json=data).status_code == 404
    path = f"/api/categories/{category_id}"
    assert friend_client.put(path, json=category).status_code == 404
    assert friend_client.delete(path).status_code == 404


# --- giving and taking access ---


def test_share_is_visible_on_both_sides(client: TestClient, friend_client: TestClient) -> None:
    share_id = share(client)

    given = client.get("/api/shares/given").json()
    received = friend_client.get("/api/shares/received").json()

    assert given == [{"id": share_id, "user": {"id": FRIEND_ID, "username": FRIEND}}]
    assert received == [{"id": share_id, "user": {"id": OWNER_ID, "username": USERNAME}}]
    assert client.get("/api/shares/received").json() == []  # one direction only


def test_wrong_shares_are_rejected(client: TestClient, friend_client: TestClient) -> None:
    share(client)

    for username, status in [("nobody", 404), (USERNAME, 422), (FRIEND, 409), ("  ", 422)]:
        assert client.post("/api/shares", json={"username": username}).status_code == status


def test_viewer_sees_events_but_nothing_without_an_hour(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/items", json=EVENT)
    for type in ("task", "exam"):
        client.post("/api/items", json={"type": type, "title": type, "due_at": "2026-11-25"})
    share(client)

    assert titles_seen_by(friend_client) == ["Lecture"]
    assert titles_in_week(friend_client) == []  # their own calendar stays empty


def test_viewer_does_not_see_categories(client: TestClient, friend_client: TestClient) -> None:
    category = client.post("/api/categories", json={"name": "Doctor", "color": "red"}).json()
    client.post("/api/items", json={**EVENT, "category_id": category["id"]})
    share(client)

    path = f"/api/shared-calendars/{OWNER_ID}/events"
    assert "Doctor" not in friend_client.get(path, params=WEEK).text


def test_empty_shared_calendar(client: TestClient, friend_client: TestClient) -> None:
    share(client)

    assert titles_seen_by(friend_client) == []


def test_calendar_not_shared_is_404(client: TestClient, friend_client: TestClient) -> None:
    share(client)  # owner -> friend; the other direction stays closed

    path = f"/api/shared-calendars/{FRIEND_ID}"
    assert client.get(f"{path}/events", params=WEEK).status_code == 404
    assert client.post(f"{path}/suggestions", json=SUGGESTION).status_code == 404


@pytest.mark.parametrize("who", ["owner", "viewer"])
def test_both_sides_can_end_sharing(
    client: TestClient, friend_client: TestClient, who: str
) -> None:
    share_id = share(client)
    person = client if who == "owner" else friend_client

    assert person.delete(f"/api/shares/{share_id}").status_code == 204

    path = f"/api/shared-calendars/{OWNER_ID}/events"
    assert friend_client.get(path, params=WEEK).status_code == 404


def test_ending_missing_share_is_404(client: TestClient) -> None:
    assert client.delete("/api/shares/123").status_code == 404


# --- suggestions ---


def test_suggestion_waits_outside_the_calendar(
    client: TestClient, friend_client: TestClient
) -> None:
    share(client)
    item_id = suggest(friend_client)

    assert titles_in_week(client) == []
    [suggestion] = client.get("/api/suggestions").json()
    assert suggestion["id"] == item_id
    assert suggestion["proposed_by"] == {"id": FRIEND_ID, "username": FRIEND}
    assert suggestion["ends_at"] is None
    assert titles_seen_by(friend_client) == ["Dinner"]  # the author sees that it waits


def test_waiting_suggestion_cannot_be_edited_as_a_normal_item(
    client: TestClient, friend_client: TestClient
) -> None:
    share(client)
    item_id = suggest(friend_client)

    for person in (client, friend_client):
        assert person.put(f"/api/items/{item_id}", json=EVENT).status_code == 404
        assert person.delete(f"/api/items/{item_id}").status_code == 404


def test_accepted_suggestion_becomes_owners_event(
    client: TestClient, friend_client: TestClient
) -> None:
    share(client)
    item_id = suggest(friend_client)

    response = client.post(f"/api/suggestions/{item_id}/accept")

    assert response.json()["proposed_by"] is None
    assert titles_in_week(client) == ["Dinner"]
    assert client.get("/api/suggestions").json() == []
    # the author can't take it back anymore, it belongs to the owner
    assert friend_client.delete(f"/api/suggestions/{item_id}").status_code == 404
    assert friend_client.delete(f"/api/items/{item_id}").status_code == 404
    assert client.delete(f"/api/items/{item_id}").status_code == 204


def test_author_cannot_accept_own_suggestion(
    client: TestClient, friend_client: TestClient
) -> None:
    share(client)
    item_id = suggest(friend_client)

    assert friend_client.post(f"/api/suggestions/{item_id}/accept").status_code == 404
    assert titles_in_week(client) == []


@pytest.mark.parametrize("who", ["owner", "author"])
def test_suggestion_can_be_declined_or_taken_back(
    client: TestClient, friend_client: TestClient, who: str
) -> None:
    share(client)
    item_id = suggest(friend_client)
    person = client if who == "owner" else friend_client

    assert person.delete(f"/api/suggestions/{item_id}").status_code == 204

    assert client.get("/api/suggestions").json() == []
    assert titles_seen_by(friend_client) == []
    assert client.post(f"/api/suggestions/{item_id}/accept").status_code == 404


def test_normal_event_cannot_be_deleted_as_a_suggestion(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = client.post("/api/items", json=EVENT).json()["id"]
    share(client)

    assert friend_client.delete(f"/api/suggestions/{item_id}").status_code == 404
    assert titles_in_week(client) == ["Lecture"]


@pytest.mark.parametrize(
    "extra",
    [
        {"starts_at": "2026-11-27T18:00:00"},  # no timezone
        {"ends_at": SUGGESTION["starts_at"]},  # ends when it starts
        {"category_id": 1},  # categories belong to the owner
        {"title": ""},
    ],
)
def test_wrong_suggestion_is_rejected(
    client: TestClient, friend_client: TestClient, extra: dict[str, object]
) -> None:
    share(client)

    path = f"/api/shared-calendars/{OWNER_ID}/suggestions"
    assert friend_client.post(path, json={**SUGGESTION, **extra}).status_code == 422


def test_deleting_the_author_does_not_accept_their_suggestion(
    client: TestClient, friend_client: TestClient, session: Session
) -> None:
    share(client)
    suggest(friend_client)

    session.execute(delete(User).where(User.id == FRIEND_ID))
    session.commit()

    assert session.query(Item).count() == 0

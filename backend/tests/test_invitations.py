"""Events for several people: `client` invites, `friend_client` is the guest."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Invitation
from tests.conftest import FRIEND, USERNAME

WEEK = {"first_day": "2026-11-23", "last_day": "2026-11-29"}
NEXT_WEEK = {"first_day": "2026-11-30", "last_day": "2026-12-06"}
OWNER_ID = 1
FRIEND_ID = 2
DINNER = {
    "type": "event",
    "title": "Dinner",
    "starts_at": "2026-11-25T18:00:00+01:00",  # Wednesday
    "guest_ids": [FRIEND_ID],
}
WEEKLY = {**DINNER, "repeat": {"frequency": "weekly", "weekdays": [2]}}


@pytest.fixture(autouse=True)
def shared_calendar(client: TestClient, friend_client: TestClient) -> None:
    """Only people who share a calendar can be invited, so every test starts with that."""
    assert client.post("/api/shares", json={"username": FRIEND}).status_code == 201


def invite(client: TestClient, event: dict[str, Any] = DINNER) -> int:
    response = client.post("/api/items", json=event)
    assert response.status_code == 201, response.text
    item_id: int = response.json()["id"]
    return item_id


def accept(friend_client: TestClient, item_id: int) -> None:
    assert friend_client.post(f"/api/invitations/{item_id}/accept").status_code == 204


def week(client: TestClient, days: dict[str, str] = WEEK) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = client.get("/api/items", params=days).json()
    return items


def waiting(client: TestClient) -> list[str]:
    return [event["title"] for event in client.get("/api/invitations").json()]


def status_seen_by_owner(client: TestClient) -> str:
    [event] = week(client)
    [guest] = event["guests"]
    status: str = guest["status"]
    return status


# --- inviting and answering ---


def test_event_without_guests(client: TestClient, friend_client: TestClient) -> None:
    invite(client, {key: value for key, value in DINNER.items() if key != "guest_ids"})

    [event] = week(client)
    assert (event["guests"], event["invited_by"]) == ([], None)
    assert waiting(friend_client) == []


def test_invitation_waits_outside_the_calendar(
    client: TestClient, friend_client: TestClient
) -> None:
    invite(client)

    [invitation] = friend_client.get("/api/invitations").json()
    assert invitation["title"] == "Dinner"
    assert invitation["invited_by"] == {"id": OWNER_ID, "username": USERNAME}
    assert week(friend_client) == []
    assert status_seen_by_owner(client) == "waiting"
    assert waiting(client) == []  # nobody invites themselves


def test_accepted_event_is_in_both_calendars(
    client: TestClient, friend_client: TestClient
) -> None:
    accept(friend_client, invite(client))

    [event] = week(friend_client)
    assert (event["title"], event["invited_by"]["username"]) == ("Dinner", USERNAME)
    assert waiting(friend_client) == []
    assert status_seen_by_owner(client) == "accepted"
    assert week(client)[0]["invited_by"] is None


def test_declined_event_disappears_for_the_guest(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = invite(client)

    assert friend_client.delete(f"/api/invitations/{item_id}").status_code == 204

    assert (waiting(friend_client), week(friend_client)) == ([], [])
    assert status_seen_by_owner(client) == "declined"
    assert friend_client.post(f"/api/invitations/{item_id}/accept").status_code == 404


def test_guest_can_leave_after_accepting(client: TestClient, friend_client: TestClient) -> None:
    item_id = invite(client)
    accept(friend_client, item_id)

    assert friend_client.delete(f"/api/invitations/{item_id}").status_code == 204

    assert week(friend_client) == []
    assert len(week(client)) == 1


# --- who can do what ---


def test_guest_cannot_change_or_delete_the_event(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = invite(client)
    accept(friend_client, item_id)

    assert friend_client.put(f"/api/items/{item_id}", json=DINNER).status_code == 404
    assert friend_client.delete(f"/api/items/{item_id}").status_code == 404
    assert len(week(client)) == 1


def test_category_stays_private(client: TestClient, friend_client: TestClient) -> None:
    category = client.post("/api/categories", json={"name": "Secret", "color": "red"}).json()
    item_id = invite(client, {**DINNER, "category_id": category["id"]})

    assert "Secret" not in friend_client.get("/api/invitations").text
    accept(friend_client, item_id)
    assert week(friend_client)[0]["category"] is None
    assert week(client)[0]["category"]["name"] == "Secret"


@pytest.mark.parametrize("guest_id", [OWNER_ID, 999])  # myself, nobody
def test_wrong_guests_are_rejected(client: TestClient, guest_id: int) -> None:
    event = {**DINNER, "guest_ids": [guest_id]}

    assert client.post("/api/items", json=event).status_code == 422
    assert week(client) == []


def test_a_stranger_cannot_be_invited_but_a_guest_can_stay(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = invite(client)
    [share] = client.get("/api/shares/given").json()
    client.delete(f"/api/shares/{share['id']}")

    changed = {**DINNER, "title": "Supper"}
    assert client.put(f"/api/items/{item_id}", json=changed).status_code == 200  # was invited
    assert client.post("/api/items", json=DINNER).status_code == 422


def test_the_one_who_only_looks_can_invite_too(
    client: TestClient, friend_client: TestClient
) -> None:
    invite(friend_client, {**DINNER, "guest_ids": [OWNER_ID]})

    assert waiting(client) == ["Dinner"]


def test_a_task_has_no_guests(client: TestClient) -> None:
    task = {"title": "x", "guest_ids": [FRIEND_ID]}

    assert client.post("/api/items", json=task).status_code == 422


def test_answering_someone_elses_invitation_is_404(client: TestClient) -> None:
    item_id = invite(client)

    assert client.post(f"/api/invitations/{item_id}/accept").status_code == 404
    assert client.delete(f"/api/invitations/{item_id}").status_code == 404


def test_invitations_need_login(anon_client: TestClient) -> None:
    anon_client.cookies.clear()

    assert anon_client.get("/api/invitations").status_code == 401


# --- changes made by the owner ---


def test_guest_sees_changes_and_stays_accepted(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = invite(client)
    accept(friend_client, item_id)

    changed = {**DINNER, "title": "Supper", "guest_ids": [FRIEND_ID, FRIEND_ID]}
    assert client.put(f"/api/items/{item_id}", json=changed).status_code == 200

    assert [event["title"] for event in week(friend_client)] == ["Supper"]
    assert status_seen_by_owner(client) == "accepted"


@pytest.mark.parametrize(
    "changed",
    [
        {**DINNER, "guest_ids": []},
        {"type": "task", "title": "Dinner", "due_at": "2026-11-25"},  # tasks are private
    ],
)
def test_guest_taken_off_the_list_loses_the_event(
    client: TestClient, friend_client: TestClient, changed: dict[str, Any]
) -> None:
    item_id = invite(client)
    accept(friend_client, item_id)

    assert client.put(f"/api/items/{item_id}", json=changed).status_code == 200

    assert week(friend_client) == []


def test_deleting_the_event_deletes_invitations(
    client: TestClient, friend_client: TestClient, session: Session
) -> None:
    item_id = invite(client)
    accept(friend_client, item_id)

    assert client.delete(f"/api/items/{item_id}").status_code == 204

    assert week(friend_client) == []
    assert session.scalar(select(func.count()).select_from(Invitation)) == 0


# --- repeating events ---


def test_one_answer_is_for_the_whole_series(
    client: TestClient, friend_client: TestClient
) -> None:
    accept(friend_client, invite(client, WEEKLY))

    for days, day in [(WEEK, "2026-11-25"), (NEXT_WEEK, "2026-12-02")]:
        [event] = week(friend_client, days)
        assert (event["occurrence_day"], event["invited_by"]["id"]) == (day, OWNER_ID)


def test_series_keeps_its_hour_for_the_guest_after_the_clock_change(
    client: TestClient, friend_client: TestClient
) -> None:
    summer = {**WEEKLY, "starts_at": "2026-10-21T18:00:00+02:00"}
    accept(friend_client, invite(client, summer))

    [event] = week(friend_client, {"first_day": "2026-10-26", "last_day": "2026-11-01"})
    assert event["starts_at"] == "2026-10-28T17:00:00Z"  # still 18:00 in Poland


@pytest.mark.parametrize("scope", ["this", "following"])
def test_changed_occurrence_keeps_the_answer(
    client: TestClient, friend_client: TestClient, scope: str
) -> None:
    item_id = invite(client, WEEKLY)
    accept(friend_client, item_id)

    path = f"/api/items/{item_id}/occurrences/2026-12-02?scope={scope}"
    changed = {**WEEKLY, "title": "Supper", "starts_at": "2026-12-02T19:00:00+01:00"}
    assert client.put(path, json=changed).status_code == 200

    assert [event["title"] for event in week(friend_client, NEXT_WEEK)] == ["Supper"]
    assert [event["title"] for event in week(friend_client)] == ["Dinner"]
    assert waiting(friend_client) == []


def test_leaving_a_series_leaves_its_changed_occurrences_too(
    client: TestClient, friend_client: TestClient
) -> None:
    item_id = invite(client, WEEKLY)
    accept(friend_client, item_id)
    path = f"/api/items/{item_id}/occurrences/2026-12-02?scope=this"
    client.put(path, json={**DINNER, "starts_at": "2026-12-02T19:00:00+01:00"})

    friend_client.delete(f"/api/invitations/{item_id}")

    assert (week(friend_client), week(friend_client, NEXT_WEEK)) == ([], [])


# --- together with looking at shared calendars ---


def test_guests_are_not_shown_to_people_who_only_look(
    client: TestClient, friend_client: TestClient
) -> None:
    invite(client)

    [event] = friend_client.get(f"/api/shared-calendars/{OWNER_ID}/events", params=WEEK).json()
    assert "guests" not in event

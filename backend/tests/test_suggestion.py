"""One task a day from those without a day."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import repository
from app.domain import pick_for_today
from app.schemas import TaskCreate
from app.service import ItemNotFound, ItemService

WARSAW = ZoneInfo("Europe/Warsaw")


class Clock:
    """Tasks are created now, so the test looks at them from the following days."""

    def __init__(self) -> None:
        self.days = 0

    def now(self) -> datetime:
        return datetime.now(UTC) + timedelta(days=self.days)


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def service(session: Session, user: None, clock: Clock) -> ItemService:
    owner = repository.get_user_by_username(session, "owner")
    assert owner is not None
    return ItemService(session, owner, WARSAW, clock.now)


def test_the_same_all_day_and_different_on_other_days() -> None:
    ids = list(range(1, 30))
    day = date(2026, 3, 29)

    assert pick_for_today(ids, day) == pick_for_today(list(reversed(ids)), day)
    assert len({pick_for_today(ids, day + timedelta(days=count)) for count in range(20)}) > 5
    assert pick_for_today([], day) is None


def test_what_can_be_suggested(service: ItemService, clock: Clock) -> None:
    good = service.create_item(TaskCreate(title="Learn risotto"))
    service.create_item(TaskCreate(title="With a day", due_at=date(2030, 1, 1)))
    service.create_item(TaskCreate(title="A step", parent_id=good.id))
    done = service.create_item(TaskCreate(title="Done"))
    service.set_completed(done.id, True)

    assert service.suggestion() is None  # added today: no need to remind yet
    clock.days = 1
    assert service.suggestion() is good


def test_not_now_hides_it_for_two_weeks(service: ItemService, clock: Clock) -> None:
    item = service.create_item(TaskCreate(title="x"))
    clock.days = 1

    service.answer_suggestion(item.id, "later")

    seen = []
    for day in (1, 2, 14, 15):
        clock.days = day
        seen.append(service.suggestion() is item)
    assert seen == [False, False, False, True]


def test_today_and_never(service: ItemService, clock: Clock) -> None:
    first = service.create_item(TaskCreate(title="first"))
    second = service.create_item(TaskCreate(title="second"))
    clock.days = 1

    service.answer_suggestion(first.id, "today")
    assert first.due_at == clock.now().astimezone(WARSAW).date()
    assert service.suggestion() is None  # one a day, although the second one waits

    clock.days = 2
    assert service.suggestion() is second
    service.answer_suggestion(second.id, "never")
    with pytest.raises(ItemNotFound):
        service.answer_suggestion(second.id, "later")


def test_api(client: TestClient, friend_client: TestClient) -> None:
    assert client.get("/api/items/suggestion").json() is None
    item = client.post("/api/items", json={"title": "x"}).json()["id"]
    answer = {"answer": "later"}

    assert friend_client.post(f"/api/items/{item}/suggestion", json=answer).status_code == 404
    assert client.post(f"/api/items/{item}/suggestion", json=answer).status_code == 204
    assert client.post(f"/api/items/{item}/suggestion", json={"answer": "x"}).status_code == 422


# --- export ---


def test_export_has_everything_of_mine(client: TestClient, friend_client: TestClient) -> None:
    category = client.post("/api/categories", json={"name": "Home", "color": "blue"}).json()["id"]
    client.post("/api/items", json={"title": "Task", "notes": "n", "category_id": category})
    event = {"type": "event", "title": "Gym", "starts_at": "2026-11-24T10:00:00Z"}
    client.post("/api/items", json={**event, "repeat": {"frequency": "daily"}})
    friend_client.post("/api/items", json={"title": "Not mine"})

    response = client.get("/api/export")

    assert "orbit.json" in response.headers["Content-Disposition"]
    saved = response.json()
    assert (saved["username"], saved["categories"][0]["name"]) == ("owner", "Home")
    assert [item["title"] for item in saved["items"]] == ["Task", "Gym"]
    assert saved["items"][0]["category_id"] == category
    assert saved["items"][1]["rrule"] == "FREQ=DAILY;INTERVAL=1"


def test_export_needs_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/export").status_code == 401

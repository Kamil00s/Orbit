import pytest
from fastapi.testclient import TestClient

WEEK = {"first_day": "2026-11-23", "last_day": "2026-11-29"}
EVENT = {"type": "event", "title": "Wykład", "starts_at": "2026-11-25T10:00:00+01:00"}


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_list_is_empty_on_empty_calendar(client: TestClient) -> None:
    for path in ("/api/items", "/api/items/undated"):
        response = client.get(path, params=WEEK)

        assert response.status_code == 200
        assert response.json() == []


def test_create_with_only_title_defaults_to_task(client: TestClient) -> None:
    response = client.post("/api/items", json={"title": "Zadzwonić do dziekanatu"})

    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "Zadzwonić do dziekanatu"
    assert body["type"] == "task"
    assert isinstance(body["id"], int)


def test_create_with_type(client: TestClient) -> None:
    response = client.post("/api/items", json={"title": "Analiza", "type": "exam"})

    assert response.status_code == 201
    assert response.json()["type"] == "exam"


def test_empty_title_is_rejected(client: TestClient) -> None:
    response = client.post("/api/items", json={"title": ""})

    assert response.status_code == 422


def test_missing_title_is_rejected(client: TestClient) -> None:
    response = client.post("/api/items", json={})

    assert response.status_code == 422


def test_unknown_type_is_rejected(client: TestClient) -> None:
    response = client.post("/api/items", json={"title": "x", "type": "meeting"})

    assert response.status_code == 422


def test_event_needs_only_title_and_start(client: TestClient) -> None:
    response = client.post("/api/items", json=EVENT)

    assert response.status_code == 201
    body = response.json()
    assert body["starts_at"] == "2026-11-25T09:00:00Z"  # sent as Polish time, kept in UTC
    assert body["ends_at"] is None  # the app never makes up an end by itself (CLAUDE.md, rule 1)


@pytest.mark.parametrize(
    "data",
    [
        {"type": "event", "title": "bez godziny"},
        {**EVENT, "starts_at": "2026-11-25T10:00:00"},  # no timezone: when exactly is it?
        {**EVENT, "ends_at": "2026-11-25T09:00:00+01:00"},  # ends before it starts
        {**EVENT, "ends_at": EVENT["starts_at"]},  # ends when it starts
        {**EVENT, "type": "task"},  # a task can't have an hour
        {**EVENT, "due_at": "2026-11-25"},  # an event has no due date
    ],
)
def test_wrong_time_fields_are_rejected(client: TestClient, data: dict[str, str]) -> None:
    assert client.post("/api/items", json=data).status_code == 422


@pytest.mark.parametrize("type", ["task", "deadline", "exam", "goal", "spark", "habit", "note"])
def test_every_day_type_works_with_and_without_a_day(client: TestClient, type: str) -> None:
    without_day = client.post("/api/items", json={"type": type, "title": "x"})
    with_day = client.post("/api/items", json={"type": type, "title": "x", "due_at": "2026-11-25"})

    assert without_day.json()["due_at"] is None
    assert with_day.json()["due_at"] == "2026-11-25"
    assert "starts_at" not in with_day.json()


def test_week_shows_events_and_due_items_but_not_undated(client: TestClient) -> None:
    client.post("/api/items", json=EVENT)
    client.post("/api/items", json={"title": "Legitymacja", "due_at": "2026-11-27"})
    client.post("/api/items", json={"title": "Dziekanat"})

    week = client.get("/api/items", params=WEEK).json()
    undated = client.get("/api/items/undated").json()

    assert [item["title"] for item in week] == ["Wykład", "Legitymacja"]
    assert [item["title"] for item in undated] == ["Dziekanat"]


def test_event_just_after_local_midnight_belongs_to_the_new_day(client: TestClient) -> None:
    # 00:30 on Monday in Poland is still Sunday in UTC
    client.post("/api/items", json={**EVENT, "starts_at": "2026-11-23T00:30:00+01:00"})

    assert len(client.get("/api/items", params=WEEK).json()) == 1


def test_week_with_days_in_wrong_order_is_rejected(client: TestClient) -> None:
    params = {"first_day": "2026-11-29", "last_day": "2026-11-23"}

    assert client.get("/api/items", params=params).status_code == 422


def test_undated_items_are_in_creation_order(client: TestClient) -> None:
    client.post("/api/items", json={"title": "pierwszy"})
    client.post("/api/items", json={"title": "drugi"})

    titles = [item["title"] for item in client.get("/api/items/undated").json()]

    assert titles == ["pierwszy", "drugi"]


def test_delete_removes_the_item(client: TestClient) -> None:
    item_id = client.post("/api/items", json={"title": "x"}).json()["id"]

    assert client.delete(f"/api/items/{item_id}").status_code == 204
    assert client.get("/api/items/undated").json() == []


def test_delete_of_missing_item_is_404(client: TestClient) -> None:
    response = client.delete("/api/items/123")

    assert response.status_code == 404
    assert response.json() == {"detail": "Nie ma takiego elementu"}

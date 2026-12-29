"""An AI agent with a key: it can look and add, nothing more."""

import json
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.main import app
from app.models import User
from app.routes import AGENT_ENDPOINTS, AGENT_GUIDE

DAYS = {"first_day": "2027-01-11", "last_day": "2027-01-17"}


def new_key(client: TestClient) -> dict[str, str]:
    """The person makes a key in the app; this is the header that their agent sends."""
    return {"Authorization": f"Bearer {client.post('/api/agent-key').json()['key']}"}


@pytest.fixture
def headers(client: TestClient) -> dict[str, str]:
    headers = new_key(client)
    client.cookies.clear()  # from now on only the key lets us in
    return headers


def test_agent_adds_with_only_a_title_and_reads(
    anon_client: TestClient, headers: dict[str, str]
) -> None:
    added = anon_client.post("/api/items", json={"title": "Buy milk"}, headers=headers)

    assert added.status_code == 201
    tasks = anon_client.get("/api/items/without-hours", headers=headers).json()
    assert [task["title"] for task in tasks] == ["Buy milk"]
    assert anon_client.get("/api/items", params=DAYS, headers=headers).json() == []
    assert anon_client.get("/api/categories", headers=headers).status_code == 200


def test_every_example_from_the_guide_works(
    anon_client: TestClient, headers: dict[str, str]
) -> None:
    # examples are indented by four spaces and may take several lines
    examples = re.findall(r"^    (\{.*?\})$", AGENT_GUIDE.read_text(), re.MULTILINE | re.DOTALL)

    assert len(examples) == 4
    for example in examples:
        response = anon_client.post("/api/items", json=json.loads(example), headers=headers)
        assert response.status_code == 201, response.text
    shown = anon_client.get("/api/items", params=DAYS, headers=headers).json()
    assert {item["title"] for item in shown} == {"Buy milk", "Dentist", "Holiday", "Yoga"}


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("PUT", "/api/items/1"),
        ("DELETE", "/api/items/1"),
        ("PUT", "/api/items/1/completed"),
        ("POST", "/api/items/import"),
        ("POST", "/api/categories"),
        ("GET", "/api/export"),
        ("POST", "/api/shares"),
        ("GET", "/api/calendar-feed"),
        ("POST", "/api/calendar-feed"),
        ("GET", "/api/auth/me"),
        ("GET", "/api/agent-key"),
        ("POST", "/api/agent-key"),
        ("DELETE", "/api/agent-key"),
    ],
)
def test_agent_cannot_do_the_rest(
    anon_client: TestClient, headers: dict[str, str], method: str, path: str
) -> None:
    assert anon_client.request(method, path, headers=headers).status_code == 403


def test_agent_endpoints_exist() -> None:
    """A typo in the list would quietly close an endpoint."""
    paths = app.openapi()["paths"]
    for method, path in AGENT_ENDPOINTS:
        assert method.lower() in paths[path]


def test_wrong_old_and_turned_off_keys(client: TestClient) -> None:
    def status(headers: dict[str, str]) -> int:
        return client.get("/api/categories", headers=headers).status_code

    assert client.get("/api/agent-key").json() == {"is_on": False}
    assert status({"Authorization": "Bearer nonsense"}) == 401
    old, new = new_key(client), new_key(client)
    assert (status(old), status(new)) == (401, 200)
    assert client.get("/api/agent-key").json() == {"is_on": True}

    assert client.delete("/api/agent-key").status_code == 204
    assert status(new) == 401
    assert client.get("/api/agent-key").json() == {"is_on": False}


def test_key_requires_login(anon_client: TestClient) -> None:
    for method in ("GET", "POST", "DELETE"):
        assert anon_client.request(method, "/api/agent-key").status_code == 401


def test_agent_sees_only_its_person(client: TestClient, friend_client: TestClient) -> None:
    friend_client.post("/api/items", json={"title": "Private"})

    assert client.get("/api/items/without-hours", headers=new_key(client)).json() == []
    friends = friend_client.get("/api/items/without-hours", headers=new_key(friend_client)).json()
    assert [task["title"] for task in friends] == ["Private"]


def test_key_is_not_kept_in_the_database(client: TestClient, session: Session) -> None:
    key = client.post("/api/agent-key").json()["key"]

    assert session.scalars(select(User.agent_key_hash)).one() not in (None, key)


def test_guide_is_open_and_knows_the_timezone(anon_client: TestClient) -> None:
    response = anon_client.get("/api/agent-guide")

    assert response.status_code == 200
    assert "Europe/Warsaw" in response.text
    assert "{timezone}" not in response.text

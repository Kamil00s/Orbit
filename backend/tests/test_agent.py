"""AI agents with keys: each can do only what its key allows."""

import json
import re
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.main import app
from app.models import AgentKey
from app.routes import AGENT_ENDPOINTS, AGENT_GUIDE

ALL = ["read", "add", "change", "delete"]
DAYS = {"first_day": "2027-01-11", "last_day": "2027-01-17"}


def new_key(client: TestClient, permissions: list[str], name: str = "Muse") -> dict[str, str]:
    """The person makes a key in the app; this is the header that their agent sends."""
    data = {"name": name, "permissions": permissions}
    response = client.post("/api/agent-keys", json=data)
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['key']}"}


def test_agent_adds_with_only_a_title_and_reads(client: TestClient) -> None:
    headers = new_key(client, ["read", "add"])
    client.cookies.clear()  # from now on only the key lets us in

    assert client.post("/api/items", json={"title": "Milk"}, headers=headers).status_code == 201
    tasks = client.get("/api/items/without-hours", headers=headers).json()
    assert [task["title"] for task in tasks] == ["Milk"]
    assert client.get("/api/items", params=DAYS, headers=headers).json() == []


def test_every_example_from_the_guide_works(client: TestClient) -> None:
    headers = new_key(client, ["read", "add"])
    # examples are indented by four spaces and may take several lines
    examples = re.findall(r"^    (\{.*?\})$", AGENT_GUIDE.read_text(), re.MULTILINE | re.DOTALL)

    assert len(examples) == 4
    for example in examples:
        response = client.post("/api/items", json=json.loads(example), headers=headers)
        assert response.status_code == 201, response.text
    shown = client.get("/api/items", params=DAYS, headers=headers).json()
    assert {item["title"] for item in shown} == {"Buy milk", "Dentist", "Holiday", "Yoga"}


def test_agent_changes_ticks_and_deletes(client: TestClient) -> None:
    headers = new_key(client, ["change", "delete"])
    address = f"/api/items/{client.post('/api/items', json={'title': 'Milk'}).json()['id']}"

    changed = client.put(address, json={"title": "Oat milk"}, headers=headers)
    assert changed.json()["title"] == "Oat milk"
    ticked = client.put(f"{address}/completed", json={"completed": True}, headers=headers)
    assert ticked.json()["completed_at"] is not None
    assert client.delete(address, headers=headers).status_code == 204
    assert client.get("/api/items/without-hours").json() == []


@pytest.mark.parametrize("permission", ALL)
def test_one_permission_opens_only_its_addresses(client: TestClient, permission: str) -> None:
    headers = new_key(client, [permission])

    for (method, address), needed in AGENT_ENDPOINTS.items():
        path = address.replace("{item_id}", "999").replace("{day}", "2027-01-13")
        status = client.request(method, path, headers=headers).status_code
        # allowed: it gets further, to "no such item" or "data is missing"
        assert (status == 403) == (needed != permission), (method, address, status)


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/api/items/import"),
        ("POST", "/api/categories"),
        ("GET", "/api/export"),
        ("POST", "/api/shares"),
        ("POST", "/api/calendar-feed"),
        ("GET", "/api/auth/me"),
        ("GET", "/api/agent-keys"),
        ("POST", "/api/agent-keys"),
        ("PUT", "/api/agent-keys/1"),
        ("DELETE", "/api/agent-keys/1"),
    ],
)
def test_the_rest_is_closed_even_with_all_permissions(
    client: TestClient, method: str, path: str
) -> None:
    headers = new_key(client, ALL)

    assert client.request(method, path, headers=headers).status_code == 403


def test_agent_endpoints_exist() -> None:
    """A typo in the list would quietly close an endpoint."""
    paths = app.openapi()["paths"]
    for method, path in AGENT_ENDPOINTS:
        assert method.lower() in paths[path]


def test_several_agents_and_cutting_off_one(client: TestClient) -> None:
    def status(headers: dict[str, str]) -> int:
        return client.get("/api/categories", headers=headers).status_code

    assert client.get("/api/agent-keys").json() == []
    muse, claude = new_key(client, ["read"], "Muse"), new_key(client, ALL, "Claude")
    assert (status(muse), status(claude)) == (200, 200)
    keys = client.get("/api/agent-keys").json()
    shown = [(key["name"], key["permissions"]) for key in keys]
    assert shown == [("Muse", ["read"]), ("Claude", ALL)]

    assert client.delete(f"/api/agent-keys/{keys[0]['id']}").status_code == 204
    assert (status(muse), status(claude)) == (401, 200)


def test_changing_permissions_works_at_once_with_the_same_key(client: TestClient) -> None:
    headers = new_key(client, ["read"])
    key = client.get("/api/agent-keys").json()[0]
    assert key["last_used_at"] is None

    data = {"name": "Helper", "permissions": ["add"]}
    changed = client.put(f"/api/agent-keys/{key['id']}", json=data).json()

    assert (changed["name"], changed["permissions"]) == ("Helper", ["add"])
    assert client.get("/api/categories", headers=headers).status_code == 403
    assert client.post("/api/items", json={"title": "x"}, headers=headers).status_code == 201
    assert client.get("/api/agent-keys").json()[0]["last_used_at"] is not None


@pytest.mark.parametrize(
    "data",
    [
        {"name": " ", "permissions": ["read"]},
        {"name": "Muse", "permissions": []},
        {"name": "Muse", "permissions": ["everything"]},
    ],
)
def test_bad_key_data_is_rejected(client: TestClient, data: dict[str, Any]) -> None:
    assert client.post("/api/agent-keys", json=data).status_code == 422


def test_keys_are_private(client: TestClient, friend_client: TestClient) -> None:
    friend_client.post("/api/items", json={"title": "Private"})
    headers = new_key(client, ALL)
    address = f"/api/agent-keys/{client.get('/api/agent-keys').json()[0]['id']}"

    assert client.get("/api/items/without-hours", headers=headers).json() == []
    assert friend_client.get("/api/agent-keys").json() == []
    data = {"name": "Mine now", "permissions": ALL}
    assert friend_client.put(address, json=data).status_code == 404
    assert friend_client.delete(address).status_code == 404


def test_without_login_or_with_a_made_up_key(anon_client: TestClient) -> None:
    assert anon_client.get("/api/agent-keys").status_code == 401
    headers = {"Authorization": "Bearer nonsense"}
    assert anon_client.get("/api/categories", headers=headers).status_code == 401


def test_key_is_not_kept_in_the_database(client: TestClient, session: Session) -> None:
    headers = new_key(client, ["read"])

    assert session.scalars(select(AgentKey.key_hash)).one() not in headers["Authorization"]


def test_guide_is_open_and_knows_the_timezone(anon_client: TestClient) -> None:
    response = anon_client.get("/api/agent-guide")

    assert response.status_code == 200
    assert "Europe/Warsaw" in response.text
    assert "{timezone}" not in response.text

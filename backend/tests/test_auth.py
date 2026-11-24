from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import repository
from app.models import UserSession
from app.routes import SESSION_COOKIE
from app.service import hash_token
from tests.conftest import PASSWORD, USERNAME


def login(client: TestClient, password: str = PASSWORD, username: str = USERNAME) -> int:
    response = client.post("/api/auth/login", json={"username": username, "password": password})
    return response.status_code


def test_login_sets_http_only_cookie(anon_client: TestClient, user: None) -> None:
    response = anon_client.post(
        "/api/auth/login", json={"username": USERNAME, "password": PASSWORD}
    )

    assert response.status_code == 204
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{SESSION_COOKIE}=")
    assert "HttpOnly" in cookie


def test_me_returns_logged_in_user(client: TestClient) -> None:
    response = client.get("/api/auth/me")

    assert response.status_code == 200
    assert response.json() == {"id": 1, "username": USERNAME}


def test_me_without_login_is_401(anon_client: TestClient) -> None:
    assert anon_client.get("/api/auth/me").status_code == 401


def test_items_require_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/items").status_code == 401
    assert anon_client.get("/api/items/without-hours").status_code == 401
    assert anon_client.put("/api/items/1/completed", json={"completed": True}).status_code == 401
    assert anon_client.put("/api/items/1", json={"title": "x"}).status_code == 401
    assert anon_client.delete("/api/items/1").status_code == 401
    assert anon_client.post("/api/items", json={"title": "x"}).status_code == 401


def test_categories_require_login(anon_client: TestClient) -> None:
    data = {"name": "x", "color": "blue"}
    assert anon_client.get("/api/categories").status_code == 401
    assert anon_client.post("/api/categories", json=data).status_code == 401
    assert anon_client.put("/api/categories/1", json=data).status_code == 401
    assert anon_client.delete("/api/categories/1").status_code == 401


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/shares/given"),
        ("GET", "/api/shares/received"),
        ("POST", "/api/shares"),
        ("DELETE", "/api/shares/1"),
        ("GET", "/api/shared-calendars/1/events"),
        ("POST", "/api/shared-calendars/1/suggestions"),
        ("GET", "/api/suggestions"),
        ("POST", "/api/suggestions/1/accept"),
        ("DELETE", "/api/suggestions/1"),
    ],
)
def test_sharing_requires_login(anon_client: TestClient, method: str, path: str) -> None:
    assert anon_client.request(method, path).status_code == 401


def test_wrong_password_is_401(anon_client: TestClient, user: None) -> None:
    assert login(anon_client, password="wrong") == 401


def test_unknown_user_gets_same_answer_as_wrong_password(
    anon_client: TestClient, user: None
) -> None:
    response = anon_client.post("/api/auth/login", json={"username": "nobody", "password": "x"})

    assert response.status_code == 401
    assert response.json() == {"detail": "Wrong username or password"}


def test_login_without_any_user_is_401(anon_client: TestClient) -> None:
    assert login(anon_client) == 401


def test_fake_cookie_is_401(anon_client: TestClient) -> None:
    anon_client.cookies.set(SESSION_COOKIE, "made-up-token")

    assert anon_client.get("/api/auth/me").status_code == 401


def test_logout_ends_session(client: TestClient) -> None:
    token = client.cookies[SESSION_COOKIE]

    assert client.post("/api/auth/logout").status_code == 204

    client.cookies.set(SESSION_COOKIE, token)  # even if someone kept the old cookie...
    assert client.get("/api/auth/me").status_code == 401  # ...the session no longer exists


def test_logout_without_login_is_fine(anon_client: TestClient) -> None:
    assert anon_client.post("/api/auth/logout").status_code == 204


def test_too_many_failures_block_even_correct_password(
    anon_client: TestClient, user: None
) -> None:
    for _ in range(5):
        assert login(anon_client, password="wrong") == 401

    assert login(anon_client) == 429


def test_expired_session_is_401(anon_client: TestClient, user: None, session: Session) -> None:
    owner = repository.get_user_by_username(session, USERNAME)
    assert owner is not None
    token = "expired-token"
    yesterday = datetime.now(UTC) - timedelta(days=1)
    repository.add_user_session(session, owner.id, hash_token(token), expires_at=yesterday)
    session.commit()
    anon_client.cookies.set(SESSION_COOKIE, token)

    assert anon_client.get("/api/auth/me").status_code == 401


def test_database_stores_only_token_hash(client: TestClient, session: Session) -> None:
    token = client.cookies[SESSION_COOKIE]

    stored = session.scalars(select(UserSession)).one()

    assert stored.token_hash == hash_token(token)
    assert token not in stored.token_hash

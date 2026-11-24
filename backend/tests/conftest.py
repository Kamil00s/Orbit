"""Shared test setup. pytest loads this file automatically.

Tests run on a real Postgres (CLAUDE.md), in a separate database `orbit_test`
inside the same container, so they never touch your real data.
"""

from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, make_url, text
from sqlalchemy.orm import Session

import app.models  # noqa: F401  # registers every table in Base.metadata
from app.config import settings
from app.db import Base, get_session
from app.domain import LoginLimiter
from app.main import app
from app.routes import get_login_limiter
from app.service import AuthService

TEST_DB_NAME = "orbit_test"
TEST_DATABASE_URL = make_url(settings.database_url).set(database=TEST_DB_NAME)


def create_test_database() -> None:
    """Creates `orbit_test` if it doesn't exist yet. CREATE DATABASE needs autocommit."""
    admin_engine = create_engine(settings.database_url, isolation_level="AUTOCOMMIT")
    with admin_engine.connect() as connection:
        exists = connection.scalar(
            text("SELECT 1 FROM pg_database WHERE datname = :name"), {"name": TEST_DB_NAME}
        )
        if not exists:
            connection.execute(text(f"CREATE DATABASE {TEST_DB_NAME}"))
    admin_engine.dispose()


# A fixture is something a test asks for by naming it as an argument.
# scope="session": built once for the whole test run, not for every test.
@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    create_test_database()
    engine = create_engine(TEST_DATABASE_URL)
    Base.metadata.drop_all(engine)  # start from clean tables matching the current models
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def session(engine: Engine) -> Iterator[Session]:
    """A fresh session per test. Afterwards every table is emptied, so tests stay independent.

    CASCADE: also empties all tables that point to users, and all our tables do.
    """
    with Session(engine) as session:
        yield session
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE users RESTART IDENTITY CASCADE"))


USERNAME = "owner"
PASSWORD = "correct-horse-battery"


@pytest.fixture
def user(session: Session) -> None:
    """Creates the test user in the database."""
    AuthService(session, LoginLimiter(), now=lambda: datetime.now(UTC)).set_user(USERNAME, PASSWORD)


@pytest.fixture
def anon_client(session: Session) -> Iterator[TestClient]:
    """Calls the API without starting a server, not logged in. Uses the test database session."""
    app.dependency_overrides[get_session] = lambda: session
    # a fresh limiter per test, so failed logins in one test don't block the next one
    limiter = LoginLimiter()
    app.dependency_overrides[get_login_limiter] = lambda: limiter
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


FRIEND = "friend"


@pytest.fixture
def friend_client(client: TestClient, session: Session) -> Iterator[TestClient]:
    """A second person, logged in on their own browser (own cookies)."""
    AuthService(session, LoginLimiter(), now=lambda: datetime.now(UTC)).set_user(FRIEND, PASSWORD)
    with TestClient(app) as friend:
        credentials = {"username": FRIEND, "password": PASSWORD}
        assert friend.post("/api/auth/login", json=credentials).status_code == 204
        yield friend


@pytest.fixture
def client(anon_client: TestClient, user: None) -> TestClient:
    """Logged-in client: the session cookie from /login is kept and sent with every request."""
    credentials = {"username": USERNAME, "password": PASSWORD}
    response = anon_client.post("/api/auth/login", json=credentials)
    assert response.status_code == 204
    return anon_client

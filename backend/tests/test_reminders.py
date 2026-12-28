"""When a reminder comes and what it says. Sending is replaced with writing to a list."""

import json
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import repository
from app.domain import Language, day_reminders, event_reminder, reminder_text
from app.models import PushDevice, PushKeys, User
from app.routes import get_notification_service
from app.service import NotificationService, ReminderService

WARSAW = ZoneInfo("Europe/Warsaw")


def local(day: int, hour: int, minute: int = 0, month: int = 11) -> datetime:
    return datetime(2026, month, day, hour, minute, tzinfo=WARSAW)


# --- domain ---


@pytest.mark.parametrize(
    ("starts_at", "minutes", "expected"),
    [
        (local(24, 18), 30, local(24, 17, 30)),
        (local(24, 18), 1440, local(23, 18)),
        (local(24, 7, 30), 30, local(24, 7)),  # the night has just ended
        (local(24, 7), 30, local(23, 22)),  # would come at 6:30 -> the evening before
        (local(24, 22, 30), 30, local(24, 22)),
        (local(24, 23, 30), 30, local(24, 22)),  # 23:00 -> the same evening
        (local(24, 0, 10), 30, local(23, 22)),  # over midnight
    ],
)
def test_event_reminder(starts_at: datetime, minutes: int, expected: datetime) -> None:
    assert event_reminder(starts_at, minutes, WARSAW) == expected


def test_quiet_night_of_the_clock_change() -> None:
    # on 29 March 2026 the clock goes from 2:00 to 3:00; 22:00 the evening before is winter time
    reminder = event_reminder(local(29, 5, month=3), 60, WARSAW)

    assert reminder == datetime(2026, 3, 28, 21, tzinfo=UTC)


def test_day_reminders_are_at_nine_also_across_the_clock_change() -> None:
    before, same_day = day_reminders(date(2026, 3, 29), WARSAW)

    assert (before, same_day) == (local(28, 9, month=3), local(29, 9, month=3))
    assert same_day - before == timedelta(hours=23)


@pytest.mark.parametrize(
    ("day", "hour", "location", "language", "text"),
    [
        (24, time(18), None, "en", "Today, 18:00"),
        (25, time(9, 5), "Kraków", "pl", "Jutro, 09:05 · Kraków"),
        (25, None, None, "en", "Tomorrow"),
        (26, None, None, "pl", "26.11"),
    ],
)
def test_text(
    day: int, hour: time | None, location: str | None, language: Language, text: str
) -> None:
    shown = reminder_text(date(2026, 11, day), hour, location, date(2026, 11, 24), language)

    assert shown == text


# --- the whole thing, with a clock moved by hand ---


class Phone:
    """Pretends to be the push service: remembers what came."""

    def __init__(self) -> None:
        self.messages: list[tuple[str, str]] = []
        self.is_gone = False

    def send(self, device: PushDevice, message: str, keys: PushKeys) -> bool:
        content = json.loads(message)
        self.messages.append((content["title"], content["body"]))
        return not self.is_gone


DEVICE = {
    "endpoint": "https://push.example/1",
    "p256dh": "key",
    "auth": "secret",
    "language": "en",
}


@pytest.fixture
def phone(client: TestClient) -> Phone:
    assert client.put("/api/notifications/device", json=DEVICE).status_code == 204
    return Phone()


def check(session: Session, phone: Phone, now: datetime) -> list[tuple[str, str]]:
    """The worker looks once, at this moment. Returns what has just come."""
    phone.messages.clear()
    ReminderService(session, WARSAW, now=lambda: now, send=phone.send).send_due()
    return list(phone.messages)


def add(client: TestClient, **fields: object) -> int:
    response = client.post("/api/items", json=fields)
    assert response.status_code == 201
    return int(response.json()["id"])


def test_event_comes_once_at_the_right_moment(
    client: TestClient, session: Session, phone: Phone
) -> None:
    add(client, type="event", title="Gym", starts_at=local(24, 18).isoformat(), location="Main 5")

    assert check(session, phone, local(24, 17, 29)) == []  # the first look only starts the clock
    assert check(session, phone, local(24, 17, 30)) == []  # its moment is the start of the next
    assert check(session, phone, local(24, 17, 31)) == [("Gym", "Today, 18:00 · Main 5")]
    assert check(session, phone, local(24, 17, 32)) == []


def test_repeating_event_comes_every_time(
    client: TestClient, session: Session, phone: Phone
) -> None:
    start = local(20, 18).isoformat()
    add(client, type="event", title="Gym", starts_at=start, repeat={"frequency": "daily"})

    for day in (24, 25):
        check(session, phone, local(day, 17, 20))
        assert check(session, phone, local(day, 17, 40)) == [("Gym", "Today, 18:00")]


def test_task_and_all_day_event_come_in_the_morning(
    client: TestClient, session: Session, phone: Phone
) -> None:
    add(client, title="Report", due_at="2026-11-25")
    add(client, type="event", title="Birthday", starts_at=local(25, 0).isoformat(), all_day=True)
    done = add(client, title="Done already", due_at="2026-11-25")
    client.put(f"/api/items/{done}/completed", json={"completed": True})
    add(client, title="No day")

    check(session, phone, local(24, 8, 59))
    assert sorted(check(session, phone, local(24, 9, 1))) == [
        ("Birthday", "Tomorrow"),
        ("Report", "Tomorrow"),
    ]
    check(session, phone, local(25, 8, 59))
    assert sorted(check(session, phone, local(25, 9, 1))) == [
        ("Birthday", "Today"),
        ("Report", "Today"),
    ]


def test_early_event_a_day_before_comes_two_evenings_earlier(
    client: TestClient, session: Session, phone: Phone
) -> None:
    client.put("/api/notifications", json={"reminder_minutes": 1440})
    add(client, type="event", title="Flight", starts_at=local(26, 6).isoformat())

    check(session, phone, local(24, 21, 59))
    assert check(session, phone, local(24, 22, 1)) == [("Flight", "26.11, 06:00")]


def test_no_reminders_before_events(client: TestClient, session: Session, phone: Phone) -> None:
    client.put("/api/notifications", json={"reminder_minutes": None})
    add(client, type="event", title="Gym", starts_at=local(24, 18).isoformat())

    check(session, phone, local(24, 17, 20))
    assert check(session, phone, local(24, 17, 40)) == []


def test_after_a_long_break_only_what_still_matters(
    client: TestClient, session: Session, phone: Phone
) -> None:
    add(client, type="event", title="Over", starts_at=local(24, 12).isoformat())
    add(client, type="event", title="Started", starts_at=local(24, 17, 40).isoformat())
    add(client, type="event", title="Ahead", starts_at=local(24, 18).isoformat())
    check(session, phone, local(20, 10))

    assert check(session, phone, local(24, 17, 50)) == [("Ahead", "Today, 18:00")]


def test_guest_is_reminded_only_after_accepting(
    client: TestClient, friend_client: TestClient, session: Session
) -> None:
    phone = Phone()
    friend_client.put("/api/notifications/device", json=DEVICE)
    client.post("/api/shares", json={"username": "friend"})
    friend = friend_client.get("/api/auth/me").json()["id"]
    start = local(24, 18).isoformat()
    party = add(client, type="event", title="Party", starts_at=start, guest_ids=[friend])
    add(client, type="event", title="Private", starts_at=start)
    check(session, phone, local(24, 17, 20))
    assert check(session, phone, local(24, 17, 35)) == []

    friend_client.post(f"/api/invitations/{party}/accept")
    session.execute(User.__table__.update().values(reminded_until=local(24, 17, 20)))

    assert check(session, phone, local(24, 17, 35)) == [("Party", "Today, 18:00")]


def test_a_device_that_is_gone_is_forgotten(
    client: TestClient, session: Session, phone: Phone
) -> None:
    add(client, title="Report", due_at="2026-11-25")
    phone.is_gone = True
    check(session, phone, local(24, 8, 59))
    check(session, phone, local(24, 9, 1))

    assert repository.list_users_with_devices(session) == []


# --- API ---


def test_settings(client: TestClient) -> None:
    settings = client.get("/api/notifications").json()
    assert settings["reminder_minutes"] == 30
    assert len(settings["public_key"]) == 87  # 65 bytes in base64: what browsers expect
    assert client.get("/api/notifications").json() == settings  # the keys are made only once

    assert client.put("/api/notifications", json={"reminder_minutes": 60}).status_code == 204
    assert client.get("/api/notifications").json()["reminder_minutes"] == 60
    assert client.put("/api/notifications", json={"reminder_minutes": 7}).status_code == 422


def test_the_same_browser_belongs_to_whoever_uses_it_now(
    client: TestClient, friend_client: TestClient, session: Session
) -> None:
    client.put("/api/notifications/device", json=DEVICE)
    friend_client.put("/api/notifications/device", json={**DEVICE, "language": "pl"})

    [user] = repository.list_users_with_devices(session)
    [device] = repository.list_push_devices(session, user.id)
    assert (user.username, device.language) == ("friend", "pl")


def test_test_message_goes_only_to_my_devices(
    client: TestClient, friend_client: TestClient, session: Session
) -> None:
    client.put("/api/notifications/device", json=DEVICE)
    other = {**DEVICE, "endpoint": "https://push.example/2", "language": "pl"}
    friend_client.put("/api/notifications/device", json=other)
    phone = Phone()
    friend = repository.get_user_by_username(session, "friend")
    assert friend is not None

    NotificationService(session, friend, phone.send).send_test()

    assert phone.messages == [("Orbit", "Powiadomienia działają.")]
    assert get_notification_service(session, friend).user is friend


def test_only_https_addresses(client: TestClient) -> None:
    wrong = {**DEVICE, "endpoint": "http://localhost:5432"}

    assert client.put("/api/notifications/device", json=wrong).status_code == 422


def test_needs_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/notifications").status_code == 401
    assert anon_client.put("/api/notifications/device", json=DEVICE).status_code == 401

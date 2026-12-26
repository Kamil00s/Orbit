"""The calendar as a file for Apple Calendar and other apps."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.domain import IcsEntry, to_ics
from tests.conftest import FRIEND

WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 11, 24, 12, 0, tzinfo=WARSAW)


def lines_of(*entries: IcsEntry) -> list[str]:
    return to_ics(list(entries), NOW).split("\r\n")


# --- the file itself ---


def test_empty_calendar_is_still_a_correct_file() -> None:
    lines = lines_of()

    assert (lines[0], lines[-2], lines[-1]) == ("BEGIN:VCALENDAR", "END:VCALENDAR", "")
    assert "BEGIN:VEVENT" not in lines


def test_event_is_written_in_utc_on_both_sides_of_the_clock_change() -> None:
    summer = IcsEntry("1", "x", datetime(2026, 10, 24, 10, 0, tzinfo=WARSAW))
    winter = IcsEntry("2", "x", datetime(2026, 10, 26, 10, 0, tzinfo=WARSAW))

    assert "DTSTART:20261024T080000Z" in lines_of(summer)
    assert "DTSTART:20261026T090000Z" in lines_of(winter)


def test_end_over_midnight_and_no_end() -> None:
    start = datetime(2026, 11, 24, 22, 0, tzinfo=UTC)

    party = IcsEntry("1", "x", start, end=start + timedelta(hours=3))

    assert "DTEND:20261125T010000Z" in lines_of(party)
    assert not any(line.startswith("DTEND") for line in lines_of(IcsEntry("1", "x", start)))


def test_a_day_without_an_hour_is_all_day() -> None:
    assert "DTSTART;VALUE=DATE:20261127" in lines_of(IcsEntry("1", "x", date(2026, 11, 27)))


def test_special_characters_in_the_title() -> None:
    title = "a, b; c \\ d\r\nEND:VCALENDAR"

    lines = lines_of(IcsEntry("1", title, date(2026, 11, 27)))

    assert "SUMMARY:a\\, b\\; c \\\\ d END:VCALENDAR" in lines
    assert lines.count("END:VCALENDAR") == 1  # a title can't end the file


def test_long_title_is_folded_and_can_be_put_back() -> None:
    title = "zażółć gęślą jaźń " * 20

    text = to_ics([IcsEntry("1", title, date(2026, 11, 27))], NOW)

    assert all(len(line.encode()) <= 75 for line in text.split("\r\n"))
    assert f"SUMMARY:{title.strip()}\r\n" in text.replace("\r\n ", "")


# --- the link ---


def make_link(client: TestClient) -> str:
    path: str = client.post("/api/calendar-feed").json()["path"]
    return path


def in_days(days: int) -> datetime:
    """The link shows the time around today, so these tests can't use fixed dates."""
    return datetime.now(UTC).replace(microsecond=0) + timedelta(days=days)


def test_link_works_without_login_until_it_is_turned_off(client: TestClient) -> None:
    assert client.get("/api/calendar-feed").json() == {"path": None}
    path = make_link(client)
    assert client.get("/api/calendar-feed").json() == {"path": path}

    client.cookies.clear()
    response = client.get(path)

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/calendar")


def test_new_link_replaces_the_old_one_and_turning_off_ends_it(client: TestClient) -> None:
    old = make_link(client)
    new = make_link(client)
    assert (client.get(old).status_code, client.get(new).status_code) == (404, 200)

    assert client.delete("/api/calendar-feed").status_code == 204
    assert client.get(new).status_code == 404


def test_managing_the_link_needs_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/calendar-feed").status_code == 401
    assert anon_client.post("/api/calendar-feed").status_code == 401
    assert anon_client.delete("/api/calendar-feed").status_code == 401
    for token in ("wrong", "None", "null"):
        assert anon_client.get(f"/api/calendar-feed/{token}.ics").status_code == 404


def test_file_has_events_and_open_tasks_with_a_day(client: TestClient) -> None:
    day = str(in_days(1).date())
    client.post(
        "/api/items", json={"type": "event", "title": "Lecture", "starts_at": str(in_days(1))}
    )
    client.post("/api/items", json={"title": "Pay rent", "due_at": day})
    client.post("/api/items", json={"title": "Someday"})
    done = client.post("/api/items", json={"title": "Finished", "due_at": day}).json()["id"]
    client.put(f"/api/items/{done}/completed", json={"completed": True})

    text = client.get(make_link(client)).text

    assert "SUMMARY:Lecture" in text and "SUMMARY:Pay rent" in text
    assert "Someday" not in text and "Finished" not in text


def test_every_day_of_a_series_has_its_own_uid(client: TestClient) -> None:
    repeat = {"frequency": "daily", "until": str(in_days(5).date())}
    event = {"type": "event", "title": "Gym", "starts_at": str(in_days(1)), "repeat": repeat}
    item_id = client.post("/api/items", json=event).json()["id"]

    text = client.get(make_link(client)).text
    uids = {line for line in text.split("\r\n") if line.startswith(f"UID:{item_id}-")}

    assert len(uids) == text.count("BEGIN:VEVENT") >= 4


def test_file_has_accepted_events_but_nothing_else_of_other_people(
    client: TestClient, friend_client: TestClient
) -> None:
    client.post("/api/shares", json={"username": FRIEND})
    event = {"type": "event", "starts_at": str(in_days(1))}
    client.post("/api/items", json={**event, "title": "Private"})
    invited = {**event, "title": "Dinner", "guest_ids": [2]}
    item_id = client.post("/api/items", json=invited).json()["id"]
    path = make_link(friend_client)
    assert "BEGIN:VEVENT" not in friend_client.get(path).text  # not accepted yet

    friend_client.post(f"/api/invitations/{item_id}/accept")

    text = friend_client.get(path).text
    assert "SUMMARY:Dinner" in text and "Private" not in text

"""Events from a file made by Apple Calendar or another app."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.domain import ImportedEvent, ImportedTask, Repeat, SkippedEvent, read_ics

WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 11, 24, 12, 0, tzinfo=UTC)


def calendar(*entries: str) -> str:
    """A file with these entries. Each is the inside of one VEVENT, one property in a line."""
    events = [f"BEGIN:VEVENT\n{entry.strip()}\nEND:VEVENT" for entry in entries]
    lines = "\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", *events, "END:VCALENDAR"])
    return lines.replace("\n", "\r\n") + "\r\n"


def read(text: str) -> tuple[list[ImportedEvent], list[ImportedTask], list[SkippedEvent]]:
    file = read_ics(text, WARSAW, NOW)
    return file.events, file.tasks, file.skipped


def read_one(entry: str) -> ImportedEvent:
    events, _, skipped = read(calendar(entry))
    assert skipped == []
    [event] = events
    return event


def split(*entries: str) -> tuple[list[str], list[ImportedEvent]]:
    """Titles of the series that were split, and the separate events."""
    file = read_ics(calendar(*entries), WARSAW, NOW)
    assert file.skipped == []
    return file.split, file.events


def local_starts(events: list[ImportedEvent]) -> list[str]:
    return [f"{event.starts_at.astimezone(WARSAW):%Y-%m-%d %H:%M}" for event in events]


# --- reading one event ---


def test_event_with_hours() -> None:
    event = read_one(
        "UID:abc\nSUMMARY:Lunch\\, with Ola\n"
        "DTSTART;TZID=Europe/Warsaw:20261124T130000\nDTEND;TZID=Europe/Warsaw:20261124T140000"
    )

    assert event == ImportedEvent(
        uid="abc",
        title="Lunch, with Ola",
        starts_at=datetime(2026, 11, 24, 12, 0, tzinfo=UTC),
        ends_at=datetime(2026, 11, 24, 13, 0, tzinfo=UTC),
        all_day=False,
        repeat=None,
    )


def test_only_a_start_is_enough() -> None:
    event = read_one("DTSTART:20261124T120000Z")

    assert (event.title, event.ends_at, event.repeat) == ("Untitled", None, None)
    assert event.uid != ""


def test_time_without_a_timezone_is_local() -> None:
    assert read_one("UID:1\nDTSTART:20260701T100000").starts_at.hour == 8


def test_duration_instead_of_an_end_and_over_midnight() -> None:
    event = read_one("UID:1\nDTSTART:20261124T223000Z\nDURATION:PT2H")

    assert event.ends_at == datetime(2026, 11, 25, 0, 30, tzinfo=UTC)


def test_all_day_starts_at_local_midnight() -> None:
    event = read_one("UID:1\nDTSTART;VALUE=DATE:20261124\nDTEND;VALUE=DATE:20261125")

    assert event.starts_at == datetime(2026, 11, 23, 23, 0, tzinfo=UTC)
    assert (event.all_day, event.ends_at, event.repeat) == (True, None, None)


def test_several_whole_days_are_one_event_also_over_the_clock_change() -> None:
    event = read_one("UID:1\nDTSTART;VALUE=DATE:20261023\nDTEND;VALUE=DATE:20261027")

    assert (event.all_day, event.repeat) == (True, None)
    assert event.starts_at == datetime(2026, 10, 22, 22, 0, tzinfo=UTC)
    assert event.ends_at == datetime(2026, 10, 26, 23, 0, tzinfo=UTC)  # midnight in winter time


def test_empty_calendar() -> None:
    assert read(calendar()) == ([], [], [])


@pytest.mark.parametrize("text", ["", "hello", "{}", "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n"])
def test_not_a_calendar(text: str) -> None:
    with pytest.raises(ValueError):
        read(text)


@pytest.mark.parametrize(
    "entry",
    [
        "DTSTART:garbage",
        "SUMMARY:x",
        "DTSTART:20261124T120000Z\nRRULE:FREQ=FOO",
        "DTSTART:20261124T120000Z\nRECURRENCE-ID:garbage",
    ],
)
def test_damaged_entry_does_not_stop_the_others(entry: str) -> None:
    events, _, skipped = read(calendar(entry, "UID:2\nDTSTART:20261124T120000Z"))

    assert [event.uid for event in events] == ["2"]
    assert [one.reason for one in skipped] == ["This entry is damaged"]


def test_cancelled_event_is_reported() -> None:
    entry = "UID:1\nSUMMARY:Gym\nDTSTART:20261124T120000Z\nSTATUS:CANCELLED"

    _, _, skipped = read(calendar(entry))

    assert skipped == [SkippedEvent("Gym", date(2026, 11, 24), "It was cancelled")]


# --- repeating ---

MONDAY = "UID:1\nDTSTART;TZID=Europe/Warsaw:20260907T100000\nRRULE:"


@pytest.mark.parametrize(
    ("rule", "expected"),
    [
        ("FREQ=DAILY", Repeat("daily")),
        ("FREQ=WEEKLY", Repeat("weekly", weekdays=(0,))),
        ("FREQ=WEEKLY;INTERVAL=2;BYDAY=WE,MO", Repeat("weekly", 2, (0, 2))),
        ("FREQ=MONTHLY;BYMONTHDAY=7", Repeat("monthly")),
        ("FREQ=YEARLY;BYMONTH=9", Repeat("yearly")),
        # an end: a moment in UTC, a plain date, or a number of times
        ("FREQ=DAILY;UNTIL=20260910T080000Z", Repeat("daily", until=date(2026, 9, 10))),
        ("FREQ=DAILY;UNTIL=20260910T075959Z", Repeat("daily", until=date(2026, 9, 9))),
        ("FREQ=DAILY;UNTIL=20260910", Repeat("daily", until=date(2026, 9, 10))),
        ("FREQ=WEEKLY;COUNT=10", Repeat("weekly", weekdays=(0,), until=date(2026, 11, 9))),
    ],
)
def test_repeat_that_orbit_knows(rule: str, expected: Repeat) -> None:
    assert read_one(MONDAY + rule).repeat == expected


# --- repeating in a way Orbit can't keep: separate events ---


@pytest.mark.parametrize(
    ("rule", "second", "count"),
    [
        ("FREQ=MONTHLY;BYDAY=1MO", "2026-10-05 10:00", 27),  # the first Monday of a month
        ("FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=3", "2026-09-30 10:00", 4),
        ("FREQ=DAILY;INTERVAL=100", "2026-12-16 10:00", 9),
        ("FREQ=WEEKLY;BYDAY=TU;COUNT=2", "2026-09-08 10:00", 3),  # and its own first day
        ("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,SU;WKST=SU;COUNT=4", "2026-09-20 10:00", 4),
        ("FREQ=DAILY;COUNT=2\nRDATE:20270101T100000Z", "2026-09-08 10:00", 3),
        ("FREQ=HOURLY;COUNT=5", "2026-09-07 11:00", 5),
    ],
)
def test_unknown_repeat_becomes_separate_events(rule: str, second: str, count: int) -> None:
    titles, events = split(MONDAY + rule + "\nSUMMARY:Rent\nLOCATION:Bank")

    assert titles == ["Rent"]
    assert local_starts(events)[:2] == ["2026-09-07 10:00", second]
    assert len({event.uid for event in events}) == count
    assert {(event.location, event.repeat) for event in events} == {("Bank", None)}
    assert events[-1].starts_at < NOW + timedelta(days=731)  # endless ones stop in two years


def test_separate_events_keep_the_hour_and_length_over_the_clock_change() -> None:
    _, events = split(MONDAY + "FREQ=MONTHLY;BYDAY=1MO\nDURATION:PT90M")

    assert {start[-5:] for start in local_starts(events)} == {"10:00"}
    assert {event.ends_at - event.starts_at for event in events if event.ends_at} == {
        timedelta(minutes=90)
    }


def test_timezone_that_changes_the_clock_on_other_days() -> None:
    _, events = split("UID:1\nDTSTART;TZID=America/New_York:20261019T100000\nRRULE:FREQ=WEEKLY")

    # between 25 October and 1 November the difference is 5 hours instead of 6
    assert [start[-5:] for start in local_starts(events)[:3]] == ["16:00", "15:00", "16:00"]


def test_several_days_that_repeat() -> None:
    entry = "UID:1\nDTSTART;VALUE=DATE:20261023\nDTEND;VALUE=DATE:20261025\nRRULE:FREQ=YEARLY"

    event = read_one(entry)

    assert event.repeat == Repeat("yearly")
    assert event.ends_at == datetime(2026, 10, 24, 22, 0, tzinfo=UTC)


def test_several_days_split_into_separate_events_keep_whole_days() -> None:
    # every last Saturday of a month, two days: in October the clock changes in between
    entry = "UID:1\nDTSTART;VALUE=DATE:20260926\nDTEND;VALUE=DATE:20260928\nRRULE:"

    _, events = split(entry + "FREQ=MONTHLY;BYDAY=-1SA;COUNT=2")

    ends = [event.ends_at.astimezone(WARSAW) for event in events if event.ends_at]
    assert [f"{end:%Y-%m-%d %H:%M}" for end in ends] == ["2026-09-28 00:00", "2026-11-02 00:00"]


def test_deleted_and_changed_days_of_a_split_series() -> None:
    series = MONDAY + "FREQ=MONTHLY;BYDAY=1MO;COUNT=5\nEXDATE:20261005T080000Z"
    moved = "UID:1\nRECURRENCE-ID:20261102T090000Z\nDTSTART:20261103T090000Z\nRRULE:FREQ=DAILY"
    cancelled = "UID:1\nRECURRENCE-ID:20261207T090000Z\nDTSTART:20261207T090000Z\nSTATUS:CANCELLED"

    _, events = split(moved, series, cancelled)

    assert sorted(local_starts(events)) == [
        "2026-09-07 10:00",
        "2026-11-03 10:00",
        "2027-01-04 10:00",
    ]


def test_series_that_starts_in_the_far_future() -> None:
    _, events = split("UID:1\nDTSTART:20350101T100000Z\nRRULE:FREQ=MONTHLY;BYDAY=1MO")

    assert len(events) == 24  # two years from its own start, not from now


def test_too_many_separate_events() -> None:
    file = read_ics(calendar(MONDAY + "FREQ=MINUTELY"), WARSAW, NOW)

    assert (file.events, file.split) == ([], [])
    assert [one.reason for one in file.skipped] == ["It repeats too many times"]


def test_birthday_without_a_year_as_apple_writes_it() -> None:
    event = read_one("UID:1\nDTSTART;VALUE=DATE:16040512\nRRULE:FREQ=YEARLY")

    assert (event.all_day, event.repeat) == (True, Repeat("yearly"))
    assert event.starts_at.astimezone(WARSAW).date() == date(1604, 5, 12)


def test_deleted_day_is_the_local_one() -> None:
    entry = (
        "UID:1\nDTSTART;TZID=Europe/Warsaw:20260907T003000\nRRULE:FREQ=DAILY\n"
        "EXDATE:20260908T223000Z"  # 00:30 on the 9th in Warsaw
    )

    assert read_one(entry).skipped_days == [date(2026, 9, 9)]


def test_changed_and_cancelled_occurrences() -> None:
    moved = "UID:1\nRECURRENCE-ID:20260914T080000Z\nDTSTART:20260915T080000Z\nSUMMARY:Moved"
    cancelled = (
        "UID:1\nRECURRENCE-ID:20260921T080000Z\nDTSTART:20260921T080000Z\nSTATUS:CANCELLED"
    )

    # the order in the file doesn't matter
    [event], _, skipped = read(calendar(moved, MONDAY + "FREQ=WEEKLY", cancelled))

    assert event.skipped_days == [date(2026, 9, 14), date(2026, 9, 21)]
    assert [change.title for change in event.changes] == ["Moved"]
    assert skipped == []


def test_changed_occurrence_without_its_series_in_the_file() -> None:
    moved = "UID:1\nRECURRENCE-ID:20260914T080000Z\nDTSTART:20260915T080000Z"

    [event], _, _ = read(calendar(moved))

    assert event.uid == "1/2026-09-14"


# --- notes ---


@pytest.mark.parametrize(
    ("lines", "expected"),
    [
        ("DESCRIPTION:", None),
        ("DESCRIPTION:Room 5\\nTake a laptop", "Room 5\nTake a laptop"),
        ("DESCRIPTION:2 < 3 & 5 > 4", "2 < 3 & 5 > 4"),
        ("DESCRIPTION:<b>Tom &amp\\; Ola</b><br>Room 5", "Tom & Ola\nRoom 5"),
        ('DESCRIPTION:<a href="https://a.pl">Join</a>', "Join (https://a.pl)"),
        ('DESCRIPTION:<a href="https://a.pl">https://a.pl</a>', "https://a.pl"),
        ("URL:https://a.pl", "https://a.pl"),
        ("DESCRIPTION:See https://a.pl\nURL:https://a.pl", "See https://a.pl"),
        (
            "DESCRIPTION:x\nATTENDEE;CN=Ola K:mailto:ola@a.pl\nATTENDEE:mailto:jan@a.pl",
            "x\n\nGuests: Ola K, jan@a.pl",
        ),
    ],
)
def test_notes(lines: str, expected: str | None) -> None:
    assert read_one("UID:1\nDTSTART:20261124T120000Z\n" + lines).notes == expected
    [task] = read(tasks_file("UID:1\n" + lines))[1]
    assert task.notes == expected


def test_very_long_notes_are_cut() -> None:
    notes = read_one("UID:1\nDTSTART:20261124T120000Z\nDESCRIPTION:" + "x" * 30_000).notes

    assert notes == "x" * 20_000


def test_location_and_category() -> None:
    event = read_one(
        "UID:1\nDTSTART:20261124T120000Z\n"
        "LOCATION:Cafe\\n Main St 1\\, Warsaw\nCATEGORIES:Work,Home"
    )

    assert (event.location, event.category) == ("Cafe Main St 1, Warsaw", "Work")


def test_empty_and_very_long_location() -> None:
    empty = read_one("UID:1\nDTSTART:20261124T120000Z\nLOCATION:\nCATEGORIES:")
    long = read_one("UID:1\nDTSTART:20261124T120000Z\nLOCATION:" + "x" * 300)

    assert (empty.location, empty.category) == (None, None)
    assert long.location == "x" * 200


# --- tasks ---


def tasks_file(*entries: str) -> str:
    return calendar(*entries).replace("VEVENT", "VTODO")


@pytest.mark.parametrize(
    ("entry", "expected"),
    [
        ("UID:1", ImportedTask("1", "Untitled", None, False, None)),
        (
            "UID:1\nSUMMARY:Pay\nDUE;VALUE=DATE:20261127\nCATEGORIES:Home",
            ImportedTask("1", "Pay", date(2026, 11, 27), False, None, "Home"),
        ),
        # 23:30 in UTC is already the next day in Warsaw
        (
            "UID:1\nDUE:20261126T233000Z",
            ImportedTask("1", "Untitled", date(2026, 11, 27), False, None),
        ),
        ("UID:1\nSTATUS:COMPLETED", ImportedTask("1", "Untitled", None, True, None)),
        (
            "UID:1\nCOMPLETED:20261124T100000Z",
            ImportedTask("1", "Untitled", None, True, datetime(2026, 11, 24, 10, tzinfo=UTC)),
        ),
    ],
)
def test_task(entry: str, expected: ImportedTask) -> None:
    assert read(tasks_file(entry)) == ([], [expected], [])


@pytest.mark.parametrize(
    ("entry", "reason"),
    [
        ("STATUS:CANCELLED", "It was cancelled"),
        ("DUE:20261127T100000Z\nRRULE:FREQ=DAILY", "Tasks don't repeat in Orbit"),
    ],
)
def test_task_that_can_not_be_imported(entry: str, reason: str) -> None:
    _, tasks, [skipped] = read(tasks_file(entry))

    assert (tasks, skipped.reason) == ([], reason)


# --- the whole way: API and database ---

LUNCH = "UID:lunch\nSUMMARY:Lunch\nDTSTART:20260908T100000Z"


def send(client: TestClient, content: str, category_id: int | None = None) -> dict[str, object]:
    body = {"content": content, "category_id": category_id}
    response = client.post("/api/items/import", json=body)
    assert response.status_code == 200, response.text
    return response.json()  # type: ignore[no-any-return]


def titles(client: TestClient, first_day: str, last_day: str) -> list[str]:
    params = {"first_day": first_day, "last_day": last_day}
    return sorted(item["title"] for item in client.get("/api/items", params=params).json())


def test_import_shows_in_the_calendar_and_can_be_repeated(client: TestClient) -> None:
    file = calendar(LUNCH, LUNCH, "SUMMARY:Broken")

    first = send(client, file)
    second = send(client, file)

    broken = {"title": "Broken", "day": None, "reason": "This entry is damaged"}
    assert first == {"added": 1, "already_there": 1, "skipped": [broken], "split": []}
    assert second == {"added": 0, "already_there": 2, "skipped": [broken], "split": []}
    assert titles(client, "2026-09-07", "2026-09-13") == ["Lunch"]


def test_changed_occurrence_replaces_the_original_one(client: TestClient) -> None:
    moved = "UID:1\nRECURRENCE-ID:20260914T080000Z\nDTSTART:20260915T080000Z\nSUMMARY:Moved"
    file = calendar(MONDAY + "FREQ=WEEKLY\nSUMMARY:Class", moved)

    send(client, file)
    send(client, file)

    assert titles(client, "2026-09-07", "2026-09-13") == ["Class"]
    assert titles(client, "2026-09-14", "2026-09-20") == ["Moved"]
    # deleting "this and following" must take the moved one too: it belongs to the series
    [first] = client.get(
        "/api/items", params={"first_day": "2026-09-07", "last_day": "2026-09-07"}
    ).json()
    address = f"/api/items/{first['id']}/occurrences/2026-09-07?scope=following"
    assert client.delete(address).status_code == 204
    assert titles(client, "2026-09-01", "2026-12-31") == []


def test_category_is_set_and_must_be_mine(client: TestClient, friend_client: TestClient) -> None:
    category = client.post("/api/categories", json={"name": "Old", "color": "blue"}).json()

    send(client, calendar(LUNCH), category["id"])

    params = {"first_day": "2026-09-08", "last_day": "2026-09-08"}
    [lunch] = client.get("/api/items", params=params).json()
    assert lunch["category"]["name"] == "Old"
    body = {"content": calendar(LUNCH), "category_id": category["id"]}
    assert friend_client.post("/api/items/import", json=body).status_code == 404


def test_everyone_imports_to_their_own_calendar(
    client: TestClient, friend_client: TestClient
) -> None:
    send(client, calendar(LUNCH))

    assert titles(friend_client, "2026-09-01", "2026-09-30") == []
    assert send(friend_client, calendar(LUNCH))["added"] == 1


def test_wrong_file_and_not_logged_in(client: TestClient) -> None:
    response = client.post("/api/items/import", json={"content": "hello"})
    assert response.status_code == 422
    assert "not a calendar file" in response.json()["detail"]

    client.cookies.clear()
    assert client.post("/api/items/import", json={"content": calendar()}).status_code == 401


def test_tasks_and_locations_are_saved(client: TestClient) -> None:
    done = "UID:done\nSUMMARY:Done\nSTATUS:COMPLETED"
    file = tasks_file("UID:pay\nSUMMARY:Pay\nDUE;VALUE=DATE:20260910", done)

    assert send(client, file)["added"] == 2
    assert send(client, file) == {"added": 0, "already_there": 2, "skipped": [], "split": []}
    send(client, calendar(LUNCH + "\nLOCATION:Cafe"))

    tasks = {task["title"]: task for task in client.get("/api/items/without-hours").json()}
    assert (tasks["Pay"]["due_at"], tasks["Pay"]["completed_at"]) == ("2026-09-10", None)
    assert tasks["Done"]["completed_at"] is not None
    assert client.get("/api/items/locations").json() == ["Cafe"]


def test_event_and_task_with_the_same_uid(client: TestClient) -> None:
    both = calendar(LUNCH, "UID:lunch\nSUMMARY:Task")
    start = both.rindex("BEGIN:VEVENT")
    file = both[:start] + both[start:].replace("VEVENT", "VTODO")

    assert send(client, file) == {"added": 1, "already_there": 1, "skipped": [], "split": []}


def test_categories_from_the_file(client: TestClient) -> None:
    def category(name: str) -> dict[str, object]:
        body = {"name": name, "color": "blue"}
        return client.post("/api/categories", json=body).json()  # type: ignore[no-any-return]

    work, chosen = category("Work"), category("Old")
    entry = "DTSTART:20260908T100000Z"
    file = calendar(
        f"UID:1\nSUMMARY:Mine\n{entry}\nCATEGORIES:work",
        f"UID:2\nSUMMARY:New\n{entry}\nCATEGORIES:Sport",
        f"UID:3\nSUMMARY:New too\n{entry}\nCATEGORIES:SPORT",
        f"UID:4\nSUMMARY:None\n{entry}",
    )

    send(client, file, int(str(chosen["id"])))

    params = {"first_day": "2026-09-08", "last_day": "2026-09-08"}
    items = client.get("/api/items", params=params).json()
    names = {item["title"]: item["category"]["name"] for item in items}
    assert names == {"Mine": work["name"], "New": "Sport", "New too": "Sport", "None": "Old"}
    assert [one["name"] for one in client.get("/api/categories").json()] == ["Old", "Sport", "Work"]


def test_split_series_and_notes_are_saved_once(client: TestClient) -> None:
    rent = MONDAY + "FREQ=MONTHLY;BYDAY=1MO;COUNT=3\nSUMMARY:Rent\nDESCRIPTION:Account 12"

    first, second = send(client, calendar(rent)), send(client, calendar(rent))

    assert first == {"added": 3, "already_there": 0, "skipped": [], "split": ["Rent"]}
    assert second == {"added": 0, "already_there": 3, "skipped": [], "split": ["Rent"]}
    params = {"first_day": "2026-10-05", "last_day": "2026-10-05"}
    [item] = client.get("/api/items", params=params).json()
    assert (item["title"], item["notes"], item["repeat"]) == ("Rent", "Account 12", None)

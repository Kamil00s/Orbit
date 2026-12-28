from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.domain import QuickAdd, Repeat, parse_quick_add

WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 11, 24, 12, 0, tzinfo=WARSAW)  # Tuesday, noon


def parse(text: str, now: datetime = NOW) -> QuickAdd:
    return parse_quick_add(text, now, WARSAW)


def local(month: int, day: int, hour: int, minute: int = 0, year: int = 2026) -> datetime:
    return datetime(year, month, day, hour, minute, tzinfo=WARSAW)


# --- the four examples from SPEC.md ---


def test_event_with_a_date_and_an_hour() -> None:
    parsed = parse("egzamin z analizy 12 lutego 9:00")

    assert parsed == QuickAdd("event", "egzamin z analizy", starts_at=local(2, 12, 9, year=2027))


def test_task_with_a_day() -> None:
    parsed = parse("odnowić legitymację do piątku")

    assert parsed == QuickAdd("task", "odnowić legitymację", due_at=date(2026, 11, 27))


def test_repeating_event() -> None:
    assert parse("pn śr pt 7:00 siłownia") == QuickAdd(
        "event",
        "siłownia",
        starts_at=local(11, 25, 7),
        repeat=Repeat("weekly", weekdays=(0, 2, 4)),
    )


def test_text_alone_is_a_task_without_a_day() -> None:
    assert parse("zadzwonić do dziekanatu") == QuickAdd("task", "zadzwonić do dziekanatu")


# --- days ---


@pytest.mark.parametrize(
    ("text", "day"),
    [
        ("dziś x", date(2026, 11, 24)),
        ("x na jutro", date(2026, 11, 25)),
        ("X Jutro", date(2026, 11, 25)),
        ("x do jutra", date(2026, 11, 25)),
        ("pojutrze x", date(2026, 11, 26)),
        ("x za tydzień", date(2026, 12, 1)),
        ("x za 3 dni", date(2026, 11, 27)),
        ("x za 2 tygodnie", date(2026, 12, 8)),
        ("x we wtorek", date(2026, 11, 24)),  # today is Tuesday
        ("x w poniedziałek", date(2026, 11, 30)),
        ("nd x", date(2026, 11, 29)),
        ("x 24 listopada", date(2026, 11, 24)),  # still this year
        ("x 23 listopada", date(2027, 11, 23)),  # already over -> next year
        ("x do 3 stycznia 2028", date(2028, 1, 3)),
        ("x 03.12", date(2026, 12, 3)),
        ("x 3.12.2029", date(2029, 12, 3)),
    ],
)
def test_days(text: str, day: date) -> None:
    parsed = parse(text)

    assert parsed.due_at == day
    assert parsed.title.lower() == "x"
    assert parsed.type == "task"


@pytest.mark.parametrize(
    "text",
    [
        "x 31 lutego",  # no such day
        "x 29.02.2027",
        "x 12.13",
        "kupić 1.5 kg mąki",
        "kupić 10-12 jajek",  # no day and no "od": a number of things, not hours
        "x 2026-10-12",
        "x 10-25",
        "optyk",  # "pt" inside a word
        "pn śr pt siłownia",  # several days but no hour: a task can't repeat
    ],
)
def test_not_understood_text_stays_in_the_title(text: str) -> None:
    if text.startswith("pn"):
        assert parse(text).title.endswith("siłownia")
        assert parse(text).starts_at is None
    else:
        assert parse(text) == QuickAdd("task", text)


def test_only_a_day_is_also_a_title() -> None:
    assert parse("jutro") == QuickAdd("task", "jutro", due_at=date(2026, 11, 25))


# --- hours ---


@pytest.mark.parametrize(
    ("text", "start", "end"),
    [
        ("x jutro 9:00", local(11, 25, 9), None),
        ("x jutro o 9:05", local(11, 25, 9, 5), None),
        ("x jutro o 17", local(11, 25, 17), None),
        ("x jutro 9:00-10:30", local(11, 25, 9), local(11, 25, 10, 30)),
        ("x jutro od 9:00 do 10:30", local(11, 25, 9), local(11, 25, 10, 30)),
        ("x jutro 22:00–1:00", local(11, 25, 22), local(11, 26, 1)),
        ("x jutro 10-12", local(11, 25, 10), local(11, 25, 12)),
        ("x pt 10 – 12", local(11, 27, 10), local(11, 27, 12)),
        ("x od 13 do 15", local(11, 24, 13), local(11, 24, 15)),  # "od" is enough, no day needed
        ("x jutro o 10-12", local(11, 25, 10), local(11, 25, 12)),
        ("x jutro 9:30-11", local(11, 25, 9, 30), local(11, 25, 11)),
        ("x jutro 10-11:30", local(11, 25, 10), local(11, 25, 11, 30)),
        ("x jutro 22-1", local(11, 25, 22), local(11, 26, 1)),  # over midnight
        ("x 12 lutego 10-12", local(2, 12, 10, year=2027), local(2, 12, 12, year=2027)),
        ("x 13:00", local(11, 24, 13), None),  # no day, the hour is still ahead
        ("x 11:00", local(11, 25, 11), None),  # no day, the hour has passed
        ("x wt 13:00", local(11, 24, 13), None),
        ("x wt 11:00", local(12, 1, 11), None),
        ("x 1 lipca 10:00", local(7, 1, 10, year=2027), None),  # summer time
    ],
)
def test_hours(text: str, start: datetime, end: datetime | None) -> None:
    parsed = parse(text)

    assert (parsed.type, parsed.title) == ("event", "x")
    assert (parsed.starts_at, parsed.ends_at) == (start, end)
    assert parsed.due_at is None and parsed.repeat is None


@pytest.mark.parametrize("text", ["x 25:00", "x 9:75", "x 1:2:3", "x 123:00"])
def test_wrong_hours_stay_in_the_title(text: str) -> None:
    assert parse(text) == QuickAdd("task", text)


def test_days_of_a_month_are_not_hours() -> None:
    assert parse("x 10-12 lutego").starts_at is None
    assert parse("x jutro 9:00 do 12 lutego").ends_at is None


def test_repeating_with_short_hours() -> None:
    parsed = parse("pn śr 10-12 x")

    assert parsed.repeat == Repeat("weekly", weekdays=(0, 2))
    assert (parsed.starts_at, parsed.ends_at) == (local(11, 25, 10), local(11, 25, 12))


def test_hours_across_the_clock_change_still_end_after_the_start() -> None:
    parsed = parse("x 2:30-3:15", now=datetime(2026, 3, 29, 0, 30, tzinfo=WARSAW))

    assert parsed.starts_at is not None and parsed.ends_at is not None
    assert parsed.starts_at < parsed.ends_at


def test_day_is_counted_in_the_users_timezone() -> None:
    just_after_midnight = datetime(2026, 11, 24, 23, 30, tzinfo=UTC)  # the 25th in Poland

    assert parse("x dziś", now=just_after_midnight).due_at == date(2026, 11, 25)


# --- repeating ---


@pytest.mark.parametrize(
    ("text", "repeat", "start"),
    [
        ("codziennie 8:00 x", Repeat("daily"), local(11, 25, 8)),
        ("x co środę 10:00", Repeat("weekly", weekdays=(2,)), local(11, 25, 10)),
        ("x co wtorek 11:00", Repeat("weekly", weekdays=(1,)), local(12, 1, 11)),
        ("wt, czw 18:00 x", Repeat("weekly", weekdays=(1, 3)), local(11, 24, 18)),
        ("x wtorki i czwartki 18:00", Repeat("weekly", weekdays=(1, 3)), local(11, 24, 18)),
        ("x pt pn pt 7:00", Repeat("weekly", weekdays=(0, 4)), local(11, 27, 7)),
    ],
)
def test_repeating(text: str, repeat: Repeat, start: datetime) -> None:
    assert parse(text) == QuickAdd("event", "x", starts_at=start, repeat=repeat)


# --- API ---


@pytest.mark.parametrize(
    ("text", "type"),
    [
        ("x", "task"),
        ("egzamin 12 lutego", "task"),
        ("pn śr pt 7:00 x", "event"),
        ("x jutro 9:00-10:00", "event"),
    ],
)
def test_answer_can_be_sent_back_to_create_the_item(
    client: TestClient, text: str, type: str
) -> None:
    draft = client.post("/api/items/quick-add", json={"text": text})
    assert draft.status_code == 200
    assert client.get("/api/items/without-hours").json() == []  # nothing is saved yet

    created = client.post("/api/items", json=draft.json())

    assert created.status_code == 201
    assert created.json()["type"] == type


@pytest.mark.parametrize("text", ["", "   ", "x" * 501])
def test_wrong_text_is_rejected(client: TestClient, text: str) -> None:
    assert client.post("/api/items/quick-add", json={"text": text}).status_code == 422


def test_quick_add_needs_login(anon_client: TestClient) -> None:
    assert anon_client.post("/api/items/quick-add", json={"text": "x"}).status_code == 401


# --- English: the same sentences ---


@pytest.mark.parametrize(
    ("text", "day"),
    [
        ("x today", date(2026, 11, 24)),
        ("x for tomorrow", date(2026, 11, 25)),
        ("x the day after tomorrow", date(2026, 11, 26)),
        ("x by Friday", date(2026, 11, 27)),
        ("x on mon", date(2026, 11, 30)),
        ("x in 3 days", date(2026, 11, 27)),
        ("x in a week", date(2026, 12, 1)),
        ("x 12 February", date(2027, 2, 12)),
        ("x on the 3rd of May", None),  # "the" is not understood, but nothing gets lost
        ("x 3rd of May", date(2027, 5, 3)),
        ("x Feb 12th, 2028", date(2028, 2, 12)),
        ("February 12 x", date(2027, 2, 12)),
    ],
)
def test_days_in_english(text: str, day: date | None) -> None:
    parsed = parse(text)

    if day is not None:
        assert (parsed.type, parsed.title, parsed.due_at) == ("task", "x", day)
    else:
        assert parsed.title == "x on the"


@pytest.mark.parametrize(
    ("text", "start", "end"),
    [
        ("x tomorrow 9:00", local(11, 25, 9), None),
        ("x tomorrow at 17", local(11, 25, 17), None),
        ("x tomorrow from 10 to 12", local(11, 25, 10), local(11, 25, 12)),
        ("x tomorrow 9am", local(11, 25, 9), None),
        ("x tomorrow at 9:30 PM", local(11, 25, 21, 30), None),
        ("x tomorrow 5-6:30pm", local(11, 25, 17), local(11, 25, 18, 30)),
        ("x tomorrow 11-1pm", local(11, 25, 11), local(11, 25, 13)),
        ("x tomorrow 10am to 12pm", local(11, 25, 10), local(11, 25, 12)),
        ("x tomorrow 12am", local(11, 25, 0), None),
        ("x February 12 10-12", local(2, 12, 10, year=2027), local(2, 12, 12, year=2027)),
    ],
)
def test_hours_in_english(text: str, start: datetime, end: datetime | None) -> None:
    assert parse(text) == QuickAdd("event", "x", starts_at=start, ends_at=end)


@pytest.mark.parametrize(
    ("text", "repeat", "start"),
    [
        ("Mon Wed Fri 7:00 x", Repeat("weekly", weekdays=(0, 2, 4)), local(11, 25, 7)),
        ("x every Wednesday 10:00", Repeat("weekly", weekdays=(2,)), local(11, 25, 10)),
        ("x Tuesdays and Thursdays 6pm", Repeat("weekly", weekdays=(1, 3)), local(11, 24, 18)),
        ("daily 8:00 x", Repeat("daily"), local(11, 25, 8)),
    ],
)
def test_repeating_in_english(text: str, repeat: Repeat, start: datetime) -> None:
    assert parse(text) == QuickAdd("event", "x", starts_at=start, repeat=repeat)


@pytest.mark.parametrize("text", ["buy 10 to 12 eggs", "monitor", "x 13pm", "I am here", "x may"])
def test_english_words_that_are_not_a_time(text: str) -> None:
    assert parse(text) == QuickAdd("task", text)


def test_only_an_hour_is_a_title_as_it_was_typed() -> None:
    assert parse("5pm").title == "5pm"

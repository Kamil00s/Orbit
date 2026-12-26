"""Statistics: how many times something happened."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.domain import STATS_WEEKS, Activity, Visit, count_activities, stats_first_day

WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 11, 25, 12, 0, tzinfo=WARSAW)  # Wednesday


def gym(month: int, day: int, hour: int = 7) -> Visit:
    return Visit("Gym", datetime(2026, month, day, hour, 0, tzinfo=WARSAW))


def count(*visits: Visit) -> list[Activity]:
    return count_activities(list(visits), NOW, WARSAW)


# --- counting ---


def test_empty_calendar_has_no_activities() -> None:
    assert count() == []


def test_something_done_once_is_not_an_activity_yet() -> None:
    assert count(gym(11, 23)) == []


def test_counts_this_week_this_month_and_all() -> None:
    [activity] = count(gym(10, 30), gym(11, 2), gym(11, 23), gym(11, 25))

    assert (activity.this_week, activity.this_month, activity.total) == (2, 3, 4)
    assert len(activity.weeks) == STATS_WEEKS
    assert activity.weeks[-1].first_day == date(2026, 11, 23)
    assert activity.weeks[-1].days == [1, 0, 1, 0, 0, 0, 0]


def test_the_future_does_not_count_even_later_today() -> None:
    [activity] = count(gym(11, 23), gym(11, 25, hour=12), gym(11, 25, hour=13), gym(11, 27))

    assert activity.total == 2


def test_the_oldest_day_counts_and_the_day_before_does_not() -> None:
    first = stats_first_day(NOW.date())
    assert (first.weekday(), first) == (0, date(2025, 12, 1))
    oldest = Visit("Gym", datetime(2025, 12, 1, 0, 0, tzinfo=WARSAW))
    too_old = Visit("Gym", datetime(2025, 11, 30, 23, 59, tzinfo=WARSAW))

    [activity] = count(too_old, oldest, gym(11, 23))

    assert activity.total == 2
    assert activity.weeks[0].days == [1, 0, 0, 0, 0, 0, 0]


def test_same_title_in_different_letters_is_one_activity_and_the_newest_gives_the_look() -> None:
    old = Visit(" gym ", datetime(2026, 11, 2, 7, 0, tzinfo=WARSAW), "blue")
    new = Visit("Gym", datetime(2026, 11, 9, 7, 0, tzinfo=WARSAW), "green")

    [activity] = count(new, old)

    assert (activity.title, activity.color, activity.total) == ("Gym", "green", 2)


def test_most_frequent_first() -> None:
    pool = [Visit("Pool", datetime(2026, 11, day, 7, 0, tzinfo=WARSAW)) for day in (3, 10, 17)]

    assert [one.title for one in count(gym(11, 2), gym(11, 9), *pool)] == ["Pool", "Gym"]


def test_day_is_local_around_midnight_and_both_clock_changes() -> None:
    # 22:30 UTC: in summer it is already the next day in Warsaw, in winter not yet
    summer = Visit("Gym", datetime(2026, 10, 24, 22, 30, tzinfo=UTC))  # Sunday 25 X, 0:30
    winter = Visit("Gym", datetime(2026, 10, 25, 22, 30, tzinfo=UTC))  # Sunday 25 X, 23:30
    spring = Visit("Gym", datetime(2026, 3, 29, 22, 30, tzinfo=UTC))  # Monday 30 III, 0:30

    [activity] = count(summer, winter, spring)
    weeks = {week.first_day: week.days for week in activity.weeks}

    assert weeks[date(2026, 10, 19)] == [0, 0, 0, 0, 0, 0, 2]
    assert weeks[date(2026, 3, 30)] == [1, 0, 0, 0, 0, 0, 0]


# --- weeks in a row ---


def test_empty_current_week_does_not_break_the_row() -> None:
    [activity] = count(gym(11, 9), gym(11, 16))

    assert (activity.this_week, activity.weeks_in_a_row) == (0, 2)


def test_an_empty_week_breaks_the_row() -> None:
    [activity] = count(gym(11, 2), gym(11, 16), gym(11, 23))
    assert activity.weeks_in_a_row == 2

    [long_ago] = count(gym(10, 5), gym(10, 12))
    assert long_ago.weeks_in_a_row == 0


def test_every_week_filled() -> None:
    [activity] = count(*[
        Visit("Gym", datetime(2026, 11, 23, 7, 0, tzinfo=WARSAW) - timedelta(weeks=weeks))
        for weeks in range(STATS_WEEKS)
    ])
    assert activity.weeks_in_a_row == STATS_WEEKS


# --- through the API ---


def days_ago(days: int) -> str:
    return (datetime.now(UTC) - timedelta(days=days)).isoformat()


def test_series_counts_every_past_occurrence_except_deleted(client: TestClient) -> None:
    daily = {"frequency": "daily"}
    event = {"type": "event", "title": "Gym", "starts_at": days_ago(9), "repeat": daily}
    item_id = client.post("/api/items", json=event).json()["id"]
    client.post("/api/items", json={"title": "Gym", "due_at": days_ago(1)[:10]})  # a task: no

    [before] = client.get("/api/stats/activities").json()
    skipped = (datetime.now(WARSAW) - timedelta(days=3)).date()
    client.delete(f"/api/items/{item_id}/occurrences/{skipped}", params={"scope": "this"})
    [after] = client.get("/api/stats/activities").json()

    assert (before["total"], after["total"]) == (10, 9)
    assert (after["color"], len(after["weeks"])) == (None, STATS_WEEKS)


def test_everyone_sees_only_their_own(client: TestClient, friend_client: TestClient) -> None:
    for days in (2, 1):
        client.post(
            "/api/items", json={"type": "event", "title": "Gym", "starts_at": days_ago(days)}
        )

    assert len(client.get("/api/stats/activities").json()) == 1
    assert friend_client.get("/api/stats/activities").json() == []


def test_stats_need_login(anon_client: TestClient) -> None:
    assert anon_client.get("/api/stats/activities").status_code == 401

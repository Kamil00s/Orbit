"""Pure logic: no database, no network, current time comes in as an argument."""

import re
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, time, timedelta
from html import unescape
from random import Random
from typing import Literal, get_args
from zoneinfo import ZoneInfo

from dateutil.rrule import rrule, rruleset, rrulestr
from icalendar import Calendar, Event, Todo, vRecur

Language = Literal["en", "pl"]  # of the page; texts made here are written in it


@dataclass(frozen=True, order=True)
class TimeSlot:
    """A piece of time from `start` (included) to `end` (not included)."""

    start: datetime
    end: datetime

    def __post_init__(self) -> None:  # runs right after creation, so a wrong slot can't exist
        if self.end <= self.start:
            raise ValueError("the end must be after the start")

    def __contains__(self, moment: datetime) -> bool:  # lets us write: moment in slot
        return self.start <= moment < self.end

    def __str__(self) -> str:
        return f"{self.start:%H:%M}–{self.end:%H:%M}"


def slot_for_days(first_day: date, last_day: date, timezone: ZoneInfo) -> TimeSlot:
    """Whole days (both included) as one slot: midnight to midnight in the user's timezone.

    Not `start + 7 * 24h`: in the week of a clock change the days add up to 167 or 169 hours.
    We add days to the calendar date and only then ask what moment that midnight is, in UTC.
    """
    day_after = last_day + timedelta(days=1)
    return TimeSlot(
        start=datetime.combine(first_day, time.min, tzinfo=timezone).astimezone(UTC),
        end=datetime.combine(day_after, time.min, tzinfo=timezone).astimezone(UTC),
    )


# --- repeating events ---

Frequency = Literal["daily", "weekly", "monthly", "yearly"]
FREQUENCIES: tuple[Frequency, ...] = get_args(Frequency)  # the same words as a normal tuple
WEEKDAY_CODES = ("MO", "TU", "WE", "TH", "FR", "SA", "SU")  # as RRULE calls them


@dataclass(frozen=True)
class Repeat:
    """How an event repeats: "every 2 weeks on Monday and Wednesday, until 31 January"."""

    frequency: Frequency
    interval: int = 1  # 2 = every second day / week / month / year
    weekdays: tuple[int, ...] = ()  # 0 = Monday; only for weekly
    until: date | None = None  # the last day, included; empty = forever

    def __post_init__(self) -> None:
        if not 1 <= self.interval <= 99:
            raise ValueError("the interval must be between 1 and 99")
        if (self.frequency == "weekly") != (len(self.weekdays) > 0):
            raise ValueError("weekly needs weekdays, other frequencies can't have them")
        if any(weekday not in range(7) for weekday in self.weekdays):
            raise ValueError("weekdays are numbers from 0 (Monday) to 6 (Sunday)")

    def __str__(self) -> str:
        """As an RRULE, the standard text that calendars use. This is what the database keeps."""
        parts = [f"FREQ={self.frequency.upper()}", f"INTERVAL={self.interval}"]
        if self.weekdays:
            parts.append("BYDAY=" + ",".join(WEEKDAY_CODES[day] for day in self.weekdays))
        if self.until is not None:
            parts.append(f"UNTIL={self.until:%Y%m%d}T235959")
        return ";".join(parts)

    def allows_start_on(self, day: date) -> bool:
        """The first occurrence must fit the rule, otherwise it would never be shown."""
        fits_weekday = not self.weekdays or day.weekday() in self.weekdays
        return fits_weekday and (self.until is None or day <= self.until)


def parse_repeat(rrule: str) -> Repeat:
    """The opposite of str(repeat). Reads only texts made by Repeat, not any RRULE."""
    parts = dict(part.split("=") for part in rrule.split(";"))  # {"FREQ": "WEEKLY", ...}
    [frequency] = [name for name in FREQUENCIES if name.upper() == parts["FREQ"]]
    codes = parts["BYDAY"].split(",") if "BYDAY" in parts else []
    until = parts.get("UNTIL")
    return Repeat(
        frequency=frequency,
        interval=int(parts["INTERVAL"]),
        weekdays=tuple(WEEKDAY_CODES.index(code) for code in codes),
        until=datetime.strptime(until[:8], "%Y%m%d").date() if until else None,
    )


@dataclass(frozen=True)
class Occurrence:
    """One time when a repeating event happens. `day` is its name: at most one a day exists."""

    day: date
    starts_at: datetime
    ends_at: datetime | None

    def overlaps(self, slot: TimeSlot) -> bool:
        if self.starts_at in slot:
            return True
        # started earlier, still lasts
        return (
            self.ends_at is not None and self.starts_at < slot.start and self.ends_at > slot.start
        )


def moved_end(
    starts_at: datetime,
    ends_at: datetime | None,
    new_start: datetime,
    all_day: bool,
    timezone: ZoneInfo,
) -> datetime | None:
    """When the event ends if it begins at new_start instead of starts_at."""
    if ends_at is None:
        return None
    if not all_day:
        # The same length every time. Not "the same end hour": at night of the clock change
        # the end could land before the start.
        return new_start + (ends_at - starts_at)
    # Whole days are counted in days, not hours: a day with a clock change has 23 or 25 hours
    days = ends_at.astimezone(timezone).date() - starts_at.astimezone(timezone).date()
    end_day = new_start.astimezone(timezone).date() + days
    return datetime.combine(end_day, time.min, timezone).astimezone(UTC)


@dataclass(frozen=True)
class Series:
    """A repeating event. Its occurrences are never saved: we work them out when asked."""

    starts_at: datetime  # the first occurrence
    ends_at: datetime | None
    repeat: Repeat
    skipped_days: list[date]  # occurrences that were deleted or changed on their own
    timezone: ZoneInfo
    all_day: bool = False

    def occurrences_in(self, slot: TimeSlot) -> list[Occurrence]:
        """Occurrences that overlap with the slot, also those that started before it."""
        duration = self.ends_at - self.starts_at if self.ends_at is not None else timedelta()
        first_day = (slot.start - duration).astimezone(self.timezone).date()
        last_day = slot.end.astimezone(self.timezone).date()
        return [
            occurrence
            for occurrence in self._between(first_day, last_day)
            if occurrence.overlaps(slot)
        ]

    def occurrence_on(self, day: date) -> Occurrence | None:
        found = self._between(day, day)
        return found[0] if found else None

    def nearest_to(self, now: datetime) -> Occurrence | None:
        """The next occurrence, or the last one when the series is over."""
        local_now = now.astimezone(self.timezone).replace(tzinfo=None)
        for moment in self._rule().xafter(local_now, inc=True):
            if moment.date() not in self.skipped_days:
                return self._occurrence(moment)
        first_day = self.starts_at.astimezone(self.timezone).date()
        past = self._between(first_day, local_now.date())
        return past[-1] if past else None

    def has_occurrence_before(self, day: date) -> bool:
        first_day = self.starts_at.astimezone(self.timezone).date()
        return len(self._between(first_day, day - timedelta(days=1))) > 0

    def _rule(self) -> rrule | rruleset:
        # The rule is worked out on the clock on the wall (no timezone), and only then we ask
        # what moment that is. That's why 10:00 stays 10:00 after the clock change.
        local_start = self.starts_at.astimezone(self.timezone).replace(tzinfo=None)
        return rrulestr(str(self.repeat), dtstart=local_start)

    def _between(self, first_day: date, last_day: date) -> list[Occurrence]:
        moments = self._rule().between(
            datetime.combine(first_day, time.min),
            datetime.combine(last_day, time.max),
            inc=True,  # include the edges
        )
        return [
            self._occurrence(moment) for moment in moments if moment.date() not in self.skipped_days
        ]

    def _occurrence(self, local_start: datetime) -> Occurrence:
        starts_at = local_start.replace(tzinfo=self.timezone).astimezone(UTC)
        ends_at = moved_end(self.starts_at, self.ends_at, starts_at, self.all_day, self.timezone)
        return Occurrence(day=local_start.date(), starts_at=starts_at, ends_at=ends_at)


# --- countdown ---


def own_choice(pinned: bool, category_pinned: bool) -> bool | None:
    """What to remember on an item. None = nothing, it's the same as its category, so later
    the item follows the category again."""
    return None if pinned == category_pinned else pinned


def is_ahead(
    starts_at: datetime, ends_at: datetime | None, all_day: bool, now: datetime, timezone: ZoneInfo
) -> bool:
    """Is there still something to count down to? An event with hours: until it starts.
    An all-day one starts at midnight, but it stays until its last day ends."""
    if not all_day:
        return starts_at > now
    today = now.astimezone(timezone).date()
    if ends_at is None:
        return starts_at.astimezone(timezone).date() >= today
    return ends_at > now  # the midnight that ends the last day


# --- quick add: "egzamin z analizy 12 lutego" -> an event or a task, and when ---

# Polish and English words together: a sentence can be in either, whatever language the page has.
ENGLISH_MONTHS = (  # from January
    "january|jan",
    "february|feb",
    "march|mar",
    "april|apr",
    "may",
    "june|jun",
    "july|jul",
    "august|aug",
    "september|sept|sep",
    "october|oct",
    "november|nov",
    "december|dec",
)
POLISH_MONTHS = (
    "stycznia lutego marca kwietnia maja czerwca "
    "lipca sierpnia września października listopada grudnia"
).split()
MONTHS = [f"{pl}|{en}" for pl, en in zip(POLISH_MONTHS, ENGLISH_MONTHS, strict=True)]
WEEKDAYS = (  # from Monday; every form that people write
    "pn|pon|poniedziałek|poniedziałku|poniedziałki|monday|mondays|mon",
    "wt|wtorek|wtorku|wtorki|tuesday|tuesdays|tues|tue",
    "śr|środa|środę|środy|wednesday|wednesdays|wed",
    "czw|czwartek|czwartku|czwartki|thursday|thursdays|thurs|thu",
    "pt|piątek|piątku|piątki|friday|fridays|fri",
    "sob|sobota|sobotę|soboty|saturday|saturdays|sat",
    "nd|ndz|niedziela|niedzielę|niedzieli|niedziele|sunday|sundays|sun",
)
RELATIVE_DAYS = {"dziś": 0, "dzisiaj": 0, "jutro": 1, "jutra": 1, "pojutrze": 2}
RELATIVE_DAYS |= {"today": 0, "tomorrow": 1, "the day after tomorrow": 2, "day after tomorrow": 2}
QuickAddType = Literal["event", "task"]

# Regular expressions: patterns of text. (?:...) groups without remembering, (...) remembers,
# \b and (?!\w) = the word starts/ends here, so "pt" is not found inside "optyk".
CLOCK = r"([01]?\d|2[0-3]):([0-5]\d)"
HOUR = r"([01]?\d|2[0-3])(?::([0-5]\d))?"  # like CLOCK, but ":30" may be missing
MONTH = f"(?:{'|'.join(MONTHS)})"
# after an end hour: not a longer number, and not a date ("9:00 do 12 lutego", "10-12.02")
NOT_A_DATE = rf"(?![\w:]|[.-]\d| {MONTH}(?!\w))"
WEEKDAY = f"(?:{'|'.join(WEEKDAYS)})"
# "do piątku", "on Friday": the small word goes away with the day
PREFIX = r"\b(?:(?:do|na|w|we|on|by|for|until|till|this) )?"
AT = "(?:o|od|at|from)"
HOUR_RANGE = re.compile(  # "9:00-10:30", "10-12", "od 10 do 12", "from 10 to 12"
    rf"(?<![\w:.-])(?:{AT} )?{HOUR} ?(?:-|–|do|to) ?{HOUR}{NOT_A_DATE}", re.I
)
ONE_HOUR = re.compile(rf"(?<![\d:])(?:\b{AT} )?{CLOCK}(?![\d:])", re.I)  # "9:00", "o 9:00"
FULL_HOUR = re.compile(r"\b(?:o|at) ([01]?\d|2[0-3])(?![\w:.])", re.I)  # "o 17", "at 17"
HOUR_12 = r"(1[0-2]|0?[1-9])((?::[0-5]\d)?)"  # an hour on a clock with only 12 of them
AM_PM = re.compile(rf"(?<![\w:.]){HOUR_12} ?(am|pm)(?!\w)", re.I)  # "9am", "9:30 pm"
AM_PM_RANGE = re.compile(  # the start of "5-6pm": its am/pm is written only at the end
    rf"(?<![\w:.-]){HOUR_12} ?(?:-|–|to) ?(?={HOUR_12} ?(am|pm)(?!\w))", re.I
)
DATE_IN_WORDS = re.compile(  # "12 lutego 2027", "12th of February"
    rf"{PREFIX}(\d{{1,2}})(?:st|nd|rd|th)? (?:of )?({MONTH})(?: (\d{{4}}))?(?!\w)", re.I
)
MONTH_FIRST = re.compile(  # "February 12", "Feb 12th, 2027"
    rf"{PREFIX}({'|'.join(ENGLISH_MONTHS)}) (\d{{1,2}})(?:st|nd|rd|th)?(?:,? (\d{{4}}))?(?![\w:])",
    re.I,
)
DATE_IN_NUMBERS = re.compile(rf"{PREFIX}(\d{{1,2}})\.(\d{{2}})(?:\.(\d{{4}}))?(?![\w.])", re.I)
RELATIVE_DAY = re.compile(rf"{PREFIX}({'|'.join(RELATIVE_DAYS)})(?!\w)", re.I)
ONE_DAY = ("dzień", "dni", "day", "days")
IN_SOME_TIME = re.compile(  # "za 3 dni", "in a week"
    rf"\b(?:za|in) (?:(\d{{1,3}}|a) )?({'|'.join(ONE_DAY)}|tydzień|tygodnie|tygodni|weeks?)(?!\w)",
    re.I,
)
ONE_WEEKDAY = re.compile(rf"{PREFIX}({WEEKDAY})(?!\w)", re.I)
EVERY_DAY = re.compile(r"\b(?:codziennie|every day|daily)(?!\w)", re.I)
NEXT_WEEKDAY = rf"(?:,? (?:(?:i|and) )?{WEEKDAY})"  # " śr", ", śr", " i środy"
EVERY_WEEKDAY = re.compile(  # "co środę" or at least two days: "pn śr pt", "wtorki i czwartki"
    rf"\b(?:(?:co|every) {WEEKDAY}{NEXT_WEEKDAY}*|{WEEKDAY}{NEXT_WEEKDAY}+)(?!\w)", re.I
)
ANY_DAY = (
    DATE_IN_WORDS,
    MONTH_FIRST,
    DATE_IN_NUMBERS,
    RELATIVE_DAY,
    IN_SOME_TIME,
    ONE_WEEKDAY,
    EVERY_DAY,
)


@dataclass(frozen=True)
class QuickAdd:
    """What we understood from one sentence. Either an hour (event), or at most a day."""

    type: QuickAddType
    title: str
    due_at: date | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    repeat: Repeat | None = None


def parse_quick_add(text: str, now: datetime, timezone: ZoneInfo) -> QuickAdd:
    """Cuts the recognized pieces (hours, then days) out of the text; what stays is the title.

    Anything not understood just stays in the title, so nothing the user typed gets lost.
    """
    text = " ".join(text.split())  # single spaces, so the patterns stay simple
    today = now.astimezone(timezone).date()

    hours, rest = find_hours(without_am_pm(text))
    if hours is None:
        day, rest = find_day(text, today, earliest=today)
        return QuickAdd(type="task", title=clean_title(rest, text), due_at=day)

    start, end = hours
    is_still_ahead = datetime.combine(today, start, timezone) > now
    earliest = today if is_still_ahead else today + timedelta(days=1)
    repeat, rest = find_repeat(rest)
    if repeat is not None:
        day = next_weekday(earliest, repeat.weekdays or tuple(range(7)))
    else:
        day, rest = find_day(rest, today, earliest)

    starts_at = datetime.combine(day or earliest, start, timezone).astimezone(UTC)
    ends_at = None
    if end is not None:
        ends_at = datetime.combine(day or earliest, end, timezone).astimezone(UTC)
        if ends_at <= starts_at:  # 22:00-1:00 ends on the next day
            next_day = (day or earliest) + timedelta(days=1)
            ends_at = datetime.combine(next_day, end, timezone).astimezone(UTC)
    return QuickAdd("event", clean_title(rest, text), None, starts_at, ends_at, repeat)


def cut(pattern: re.Pattern[str], text: str) -> tuple[re.Match[str] | None, str]:
    """Finds the pattern and returns it together with the text without it."""
    match = pattern.search(text)
    if match is None:
        return None, text
    return match, " ".join((text[: match.start()] + " " + text[match.end() :]).split())


def without_am_pm(text: str) -> str:
    """Rewrites the 12-hour clock, so the rest of the code sees only one: "5-6:30pm" ->
    "17:00-18:30"."""

    def add_half(match: re.Match[str]) -> str:
        hour, minutes, end_hour, _, half = match.groups()
        # 11-1pm: the start can't be later than the end, so it's in the other half of the day
        if int(hour) % 12 > int(end_hour) % 12:
            half = "am" if half.lower() == "pm" else "pm"
        return f"{hour}{minutes}{half}-"

    def to_24_hours(match: re.Match[str]) -> str:
        hour = int(match[1]) % 12 + (12 if match[3].lower() == "pm" else 0)  # 12am is midnight
        return f"{hour}{match[2] or ':00'}"

    return AM_PM.sub(to_24_hours, AM_PM_RANGE.sub(add_half, text))


def clean_title(rest: str, text: str) -> str:
    return rest.strip(" ,.-–") or text  # only "jutro" was typed -> better than no title


def find_hours(text: str) -> tuple[tuple[time, time | None] | None, str]:
    match, rest = cut(HOUR_RANGE, text)
    if match is not None and is_surely_hours(match[0], rest):
        hour, minute, end_hour, end_minute = match.groups()  # minutes not typed are None
        start = time(int(hour), int(minute or 0))
        return (start, time(int(end_hour), int(end_minute or 0))), rest
    match, rest = cut(ONE_HOUR, text)
    if match is not None:
        return (time(int(match[1]), int(match[2])), None), rest
    match, rest = cut(FULL_HOUR, text)
    if match is not None:
        return (time(int(match[1])), None), rest
    return None, text


def is_surely_hours(hours: str, rest: str) -> bool:
    """Just "10-12" can also be a number of things: "kupić 10-12 jajek".

    It means hours when written with minutes or after a word like "od", or when there's also a day.
    """
    if ":" in hours or not hours[0].isdigit():
        return True
    return any(pattern.search(rest) for pattern in ANY_DAY)


def find_repeat(text: str) -> tuple[Repeat | None, str]:
    match, rest = cut(EVERY_DAY, text)
    if match is not None:
        return Repeat("daily"), rest
    match, rest = cut(EVERY_WEEKDAY, text)
    if match is not None:
        words = re.findall(rf"\b{WEEKDAY}(?!\w)", match[0], re.I)
        weekdays = sorted({position(word, WEEKDAYS) for word in words})  # a set: no duplicates
        return Repeat("weekly", weekdays=tuple(weekdays)), rest
    return None, text


def find_day(text: str, today: date, earliest: date) -> tuple[date | None, str]:
    """`earliest` matters for weekdays: at 10:00 on Tuesday "wt 9:00" is the next Tuesday."""
    match, rest = cut(DATE_IN_WORDS, text)
    if match is not None:
        day = make_date(match[3], position(match[2], MONTHS) + 1, int(match[1]), today)
        return day, (text if day is None else rest)  # "31 lutego" stays in the title
    match, rest = cut(MONTH_FIRST, text)
    if match is not None:
        day = make_date(match[3], position(match[1], ENGLISH_MONTHS) + 1, int(match[2]), today)
        return day, (text if day is None else rest)
    match, rest = cut(DATE_IN_NUMBERS, text)
    if match is not None:
        day = make_date(match[3], int(match[2]), int(match[1]), today)
        return day, (text if day is None else rest)
    match, rest = cut(RELATIVE_DAY, text)
    if match is not None:
        return today + timedelta(days=RELATIVE_DAYS[match[1].lower()]), rest
    match, rest = cut(IN_SOME_TIME, text)
    if match is not None:
        days_in_unit = 1 if match[2].lower() in ONE_DAY else 7
        count = int(match[1]) if match[1] and match[1].isdigit() else 1  # "in a week", "za tydzień"
        return today + timedelta(days=count * days_in_unit), rest
    match, rest = cut(ONE_WEEKDAY, text)
    if match is not None:
        return next_weekday(earliest, (position(match[1], WEEKDAYS),)), rest
    return None, text


def make_date(year: str | None, month: int, day: int, today: date) -> date | None:
    """Without a year: the nearest such day, today or later. None when there's no such day."""
    try:
        if year is not None:
            return date(int(year), month, day)
        this_year = date(today.year, month, day)
        return this_year if this_year >= today else date(today.year + 1, month, day)
    except ValueError:
        return None


def position(word: str, names: Sequence[str]) -> int:
    """Which month or weekday this word means, counted from 0."""
    [number] = [index for index, forms in enumerate(names) if word.lower() in forms.split("|")]
    return number


def next_weekday(earliest: date, weekdays: tuple[int, ...]) -> date:
    """The nearest day, `earliest` included, that is one of these weekdays."""
    next_week = [earliest + timedelta(days=count) for count in range(7)]
    return next(day for day in next_week if day.weekday() in weekdays)


# --- exams: steps of getting ready ---

EXAM = re.compile(
    r"\b(egzamin\w*|kolokwi\w*|sprawdzian\w*|zaliczeni\w*|matur\w*|exams?|midterms?|finals?)\b",
    re.I,
)
# What to do, and after what part of the remaining time it should be done
EXAM_STEPS: dict[Language, list[tuple[str, float]]] = {
    "en": [("First read-through", 0.4), ("Practice problems", 0.75), ("Quick review", 1)],
    "pl": [("Pierwsze przejście materiału", 0.4), ("Zadania", 0.75), ("Szybka powtórka", 1)],
}


@dataclass(frozen=True)
class SuggestedStep:
    title: str
    due_at: date


def suggest_steps(
    title: str, category: str | None, day: date, today: date, language: Language
) -> list[SuggestedStep]:
    """Steps before an exam, each with a day. Empty when it's not an exam or it's too close."""
    if EXAM.search(f"{title} {category or ''}") is None:
        return []
    days_to_use = (day - today).days - 1  # the last step is the day before the exam
    if days_to_use < len(EXAM_STEPS[language]):
        return []
    return [
        SuggestedStep(name, today + timedelta(days=round(days_to_use * part)))
        for name, part in EXAM_STEPS[language]
    ]


# --- one task a day from those without a day ---

ASK_AGAIN_AFTER = timedelta(days=14)


def pick_for_today(item_ids: list[int], today: date) -> int | None:
    """A random one, but the same all day long. Every item draws a number that depends on the day
    and the lowest wins, so adding or deleting another item rarely changes the choice."""
    return min(item_ids, key=lambda item_id: Random(f"{today} {item_id}").random(), default=None)


# --- reminders: when a notification comes and what it says ---

NIGHT_FROM = time(22)
NIGHT_TO = time(7)
MORNING = time(9)
REMINDER_WORDS: dict[Language, dict[int, str]] = {  # how many days from today
    "en": {0: "Today", 1: "Tomorrow"},
    "pl": {0: "Dziś", 1: "Jutro"},
}


def event_reminder(starts_at: datetime, minutes_before: int, timezone: ZoneInfo) -> datetime:
    """Some time before the event. At night it's quiet: what would come then, comes at 22:00."""
    moment = starts_at - timedelta(minutes=minutes_before)
    local = moment.astimezone(timezone)
    if NIGHT_TO <= local.time() < NIGHT_FROM:
        return moment
    evening = local.date() if local.time() >= NIGHT_FROM else local.date() - timedelta(days=1)
    return datetime.combine(evening, NIGHT_FROM, timezone).astimezone(UTC)


def day_reminders(day: date, timezone: ZoneInfo) -> list[datetime]:
    """For things without an hour: in the morning, the day before and on that day."""
    return [
        datetime.combine(one, MORNING, timezone).astimezone(UTC)
        for one in (day - timedelta(days=1), day)
    ]


def reminder_text(
    day: date, hour: time | None, location: str | None, today: date, language: Language
) -> str:
    """The second line of a notification, under the title: "Tomorrow, 18:00 · Gym"."""
    words = REMINDER_WORDS[language]
    text = words.get((day - today).days, f"{day:%d.%m}")
    if hour is not None:
        text += f", {hour:%H:%M}"
    return text if location is None else f"{text} · {location}"


# --- backup ---

BackupState = Literal["ok", "old", "none"]


def backup_state(saved_at: list[datetime], now: datetime) -> BackupState:
    """Backups are made every night, so none in the last two days means that something broke."""
    if not saved_at:
        return "none"
    return "ok" if now - max(saved_at) <= timedelta(days=2) else "old"


# --- search ---

WITHOUT_ACCENTS = str.maketrans("ąćęłńóśźż", "acelnoszz")


def simplify(text: str) -> str:
    """Small letters without Polish accents, so "lodz" finds "Łódź"."""
    return text.lower().translate(WITHOUT_ACCENTS)


# --- statistics: how many times something happened ---

STATS_WEEKS = 52  # how far back we count, with the current week as the last one


@dataclass(frozen=True)
class Visit:
    """One event seen as "I was there": the gym on Monday at 7:00."""

    title: str
    starts_at: datetime
    color: str | None = None  # of its category


@dataclass(frozen=True)
class Week:
    first_day: date  # Monday
    days: list[int]  # seven numbers: how many times on Monday, Tuesday...

    def __len__(self) -> int:  # lets us write: len(week)
        return sum(self.days)


@dataclass(frozen=True)
class Activity:
    """Everything with the same title, counted. Always has STATS_WEEKS weeks, also empty ones."""

    title: str
    color: str | None
    this_month: int
    weeks: list[Week]  # the oldest first

    @property
    def total(self) -> int:
        return sum(len(week) for week in self.weeks)

    @property
    def this_week(self) -> int:
        return len(self.weeks[-1])

    @property
    def weeks_in_a_row(self) -> int:
        """The current week isn't over, so when it's still empty it doesn't break the row."""
        weeks = self.weeks if self.this_week > 0 else self.weeks[:-1]
        count = 0
        for week in reversed(weeks):
            if len(week) == 0:
                break
            count += 1
        return count


def stats_first_day(today: date) -> date:
    """Monday of the oldest week that we count."""
    monday = today - timedelta(days=today.weekday())
    return monday - timedelta(weeks=STATS_WEEKS - 1)


def count_activities(visits: list[Visit], now: datetime, timezone: ZoneInfo) -> list[Activity]:
    """Groups visits by title ("Gym" and "gym" are the same), the most frequent first.

    We don't ask "were you there?": an event that has begun and is still in the calendar
    counts. Something that happened only once is not an activity yet.
    """
    today = now.astimezone(timezone).date()
    first_day = stats_first_day(today)
    groups: dict[str, list[Visit]] = {}
    for visit in sorted(visits, key=lambda visit: visit.starts_at):
        day = visit.starts_at.astimezone(timezone).date()
        if visit.starts_at <= now and day >= first_day:
            groups.setdefault(visit.title.strip().lower(), []).append(visit)

    activities = []
    for group in groups.values():
        if len(group) < 2:
            continue
        days = [visit.starts_at.astimezone(timezone).date() for visit in group]
        activities.append(
            Activity(
                title=group[-1].title.strip(),  # the newest one decides about the look
                color=group[-1].color,
                this_month=sum((day.year, day.month) == (today.year, today.month) for day in days),
                weeks=count_by_week(days, first_day),
            )
        )
    return sorted(activities, key=lambda activity: (-activity.total, activity.title))


def count_by_week(days: list[date], first_day: date) -> list[Week]:
    counts = [[0] * 7 for _ in range(STATS_WEEKS)]
    for day in days:
        week, weekday = divmod((day - first_day).days, 7)  # 15 days later = week 2, weekday 1
        counts[week][weekday] += 1
    return [
        Week(first_day + timedelta(weeks=index), week_counts)
        for index, week_counts in enumerate(counts)
    ]


# --- suggested locations ---


def most_common_locations(locations: list[str], limit: int = 5) -> list[str]:
    """The most frequent ones first. "Gym" and "gym" are the same place.

    `locations`: the newest first. The newest spelling is shown, and wins when there is a tie.
    """
    counts = Counter(location.lower() for location in locations)
    spelling: dict[str, str] = {}
    for location in locations:
        spelling.setdefault(location.lower(), location)  # keeps the first one, so the newest
    return [spelling[key] for key, _count in counts.most_common(limit)]


# --- which category a title belongs to ---

SHORT_WORD = 4  # letters; a word this short must be written exactly like the category


def find_category(title: str, categories: dict[int, str]) -> int | None:
    """The category whose name is in the title: "egzamin z analizy" -> "Egzamin".

    `categories`: id -> name. When several fit, the longest name wins: it says the most.
    """
    for category_id, name in sorted(categories.items(), key=lambda one: -len(one[1])):
        words = r"\s+".join(any_ending(word) for word in name.split())
        if re.search(rf"(?<!\w){words}(?!\w)", title, re.I):  # whole words only
            return category_id
    return None


def any_ending(word: str) -> str:
    """A pattern for the word in other forms: "Siłownia" is also found in "na siłownię".

    Polish words change at the end, so the last letter is replaced by up to three others.
    """
    if len(word) <= SHORT_WORD:
        return re.escape(word)  # escape: "C++" are ordinary characters here, not a pattern
    return re.escape(word[:-1]) + r"\w{0,3}"


def suggest_categories(
    title: str, categories: dict[int, str], history: list[tuple[str, int]], limit: int = 3
) -> list[int]:
    """Ids of the best categories: named in the title, then used for the same title before,
    then the most used ones.

    `history`: title and category of everything that has one, the newest first.
    """
    named = find_category(title, categories)
    same_title = [used for old_title, used in history if old_title.lower() == title.lower()]
    most_used = [used for used, _count in Counter(used for _title, used in history).most_common()]
    best = ([] if named is None else [named]) + same_title + most_used
    return list(dict.fromkeys(best))[:limit]  # dict.fromkeys: no repetitions, order stays


# --- addresses found while typing ---


@dataclass(frozen=True)
class Place:
    """An address, a street or a city. The search gives only the parts that it knows."""

    name: str = ""  # of a city, a street, a restaurant...
    street: str = ""
    housenumber: str = ""
    city: str = ""
    country: str = ""

    def __str__(self) -> str:
        # small villages have no street names, only numbers: "Wola 12"
        address = self.street
        if self.housenumber != "":
            address = f"{self.street or self.city} {self.housenumber}"
        parts = [self.name, address, self.city, self.country]
        # dict.fromkeys = without repetitions, in the same order
        return ", ".join(dict.fromkeys(part for part in parts if part != ""))


# --- ICS: the calendar as a text file that Apple Calendar and others can read ---


@dataclass(frozen=True)
class IcsEntry:
    """One thing in the file. `start` with an hour = an event, a plain date = all day."""

    uid: str  # the same in every download, so the calendar app updates it instead of adding a copy
    title: str
    start: datetime | date
    end: datetime | date | None = None  # for all day: the day after the last one
    location: str | None = None
    notes: str | None = None


def to_ics(entries: list[IcsEntry], now: datetime) -> str:
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Orbit//Orbit//EN",  # which program made the file; required
        "X-WR-CALNAME:Orbit",  # the name shown in the calendar app
        "REFRESH-INTERVAL;VALUE=DURATION:PT1H",  # please ask again in an hour (only a hint)
    ]
    for entry in entries:
        lines += [
            "BEGIN:VEVENT",
            f"UID:{entry.uid}",
            f"DTSTAMP:{ics_moment(now)}",
            f"DTSTART{ics_time(entry.start)}",
        ]
        if entry.end is not None:
            lines.append(f"DTEND{ics_time(entry.end)}")
        if entry.location is not None:
            lines.append(f"LOCATION:{ics_text(entry.location)}")
        if entry.notes is not None:
            # in the file a new line is written as two characters: \\ and n
            notes = "\\n".join(ics_text(line) for line in entry.notes.splitlines())
            lines.append(f"DESCRIPTION:{notes}")
        lines += [f"SUMMARY:{ics_text(entry.title)}", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    # The standard wants Windows line endings, also after the last line
    return "".join(fold(line) + "\r\n" for line in lines)


def ics_moment(moment: datetime) -> str:
    return f"{moment.astimezone(UTC):%Y%m%dT%H%M%SZ}"  # Z = UTC; the phone shows local time


def ics_time(value: datetime | date) -> str:
    # datetime is a kind of date in Python, so it has to be checked first
    if isinstance(value, datetime):
        return f":{ics_moment(value)}"
    return f";VALUE=DATE:{value:%Y%m%d}"


def ics_text(text: str) -> str:
    """Characters that mean something in the file get a backslash. Split and join turn a new
    line into a space: otherwise a title could add its own lines to the file."""
    one_line = " ".join(text.split())
    return one_line.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")


def fold(line: str) -> str:
    """The standard allows 75 bytes in a line. A longer one goes on in the next line,
    after a space. Bytes, not letters: "ż" takes two."""
    parts = [""]
    for letter in line:
        if len((parts[-1] + letter).encode()) > 74:  # one byte is left for the space
            parts.append("")
        parts[-1] += letter
    return "\r\n ".join(parts)


# --- import: events and tasks from a file made by Apple Calendar or another app ---

CHECKED_TIME = timedelta(days=3653)  # ten years: how far we compare a repeat rule from the file
NO_TITLE = "Untitled"
DAMAGED = "This entry is damaged"
# as in the database
LONGEST_TITLE = 500
LONGEST_LOCATION = 200
LONGEST_CATEGORY = 100
LONGEST_NOTES = 20_000
SPLIT_AHEAD = timedelta(days=730)  # two years: how far we write out what can't be a series
MOST_SEPARATE = 5000  # events made from one series; more would only slow the calendar down


@dataclass(frozen=True)
class ImportedEvent:
    """One event from the file, already in the shape Orbit can keep."""

    uid: str  # the same in every export, so we know what was imported before
    title: str
    starts_at: datetime
    ends_at: datetime | None
    all_day: bool
    repeat: Repeat | None
    location: str | None = None
    notes: str | None = None
    category: str | None = None  # its name in the file
    skipped_days: list[date] = field(default_factory=list)
    # occurrences changed on their own; in Orbit they are separate items
    changes: list["ImportedEvent"] = field(default_factory=list)


@dataclass(frozen=True)
class ImportedTask:
    """One task from the file. Tasks have no hour in Orbit, so only the day stays."""

    uid: str
    title: str
    due_at: date | None
    is_done: bool
    completed_at: datetime | None  # can be empty also when it's done: not every app writes it
    category: str | None = None
    notes: str | None = None


@dataclass(frozen=True)
class SkippedEvent:
    """An event or a task we didn't import. The user sees it with the reason."""

    title: str
    day: date | None  # empty when even the day can't be read
    reason: str


@dataclass(frozen=True)
class CalendarFile:
    """Everything we read from the file."""

    events: list[ImportedEvent]
    tasks: list[ImportedTask]
    skipped: list[SkippedEvent]
    split: list[str]  # titles of series written out as separate events


class CannotImport(Exception):
    """Orbit has no way to keep this event. The text is the reason shown to the user."""


class CannotRepeat(Exception):
    """Orbit can't keep this event as a series, but it can keep each time separately."""


def read_ics(text: str, timezone: ZoneInfo, now: datetime) -> CalendarFile:
    """Everything from the file: what can be imported, and what can't. ValueError = not a
    calendar file at all."""
    calendars = Calendar.from_ical(text, multiple=True)
    if not calendars:
        raise ValueError("there is no calendar in this file")
    entries = [
        entry for one in calendars for entry in one.walk("VEVENT") if isinstance(entry, Event)
    ]
    events: list[ImportedEvent] = []
    skipped: list[SkippedEvent] = []
    split: list[str] = []

    # A changed occurrence is a separate entry with the uid of its series and RECURRENCE-ID:
    # the moment when it was supposed to happen. We need them before we read the series.
    changes: dict[str, list[tuple[date, Event]]] = {}
    for entry in entries:
        if "RECURRENCE-ID" in entry:
            original_day = read_original_day(entry, timezone)
            if original_day is None:
                skipped.append(SkippedEvent(ics_title(entry), None, DAMAGED))
            else:
                changes.setdefault(ics_uid(entry), []).append((original_day, entry))

    for entry in entries:
        if "RECURRENCE-ID" in entry:
            continue
        try:
            event = read_event(entry, timezone)
        except CannotRepeat:
            # A cancelled occurrence is only a day to leave out. The other changed ones stay
            # in `changes`, so below they become ordinary events.
            changed = changes.pop(ics_uid(entry), [])
            separate = split_series(entry, {day for day, _ in changed}, timezone, now)
            if isinstance(separate, SkippedEvent):
                skipped.append(separate)
            else:
                events += separate
                split.append(ics_title(entry))
            changes[ics_uid(entry)] = [one for one in changed if not is_cancelled(one[1])]
            continue
        if isinstance(event, SkippedEvent):
            skipped.append(event)
        else:
            event, not_changed = add_changes(event, changes.pop(event.uid, []), timezone)
            events.append(event)
            skipped += not_changed

    # What is left has no series here: import these occurrences as ordinary events
    for original_day, entry in [one for group in changes.values() for one in group]:
        event = read_event(entry, timezone)
        if isinstance(event, SkippedEvent):
            skipped.append(event)
        else:
            events.append(replace(event, uid=f"{event.uid}/{original_day}"))

    tasks: list[ImportedTask] = []
    for todo in [one for calendar in calendars for one in calendar.walk("VTODO")]:
        if isinstance(todo, Todo):
            task = read_task(todo, timezone)
            if isinstance(task, SkippedEvent):
                skipped.append(task)
            else:
                tasks.append(task)
    return CalendarFile(events, tasks, skipped, split)


def read_task(entry: Todo, timezone: ZoneInfo) -> ImportedTask | SkippedEvent:
    title = ics_title(entry)
    try:
        day = None if entry.DUE is None else local_day(entry.DUE, timezone)
        completed = entry.get("COMPLETED")
        completed_at = None
        if completed is not None:
            completed_at = with_timezone(completed.dt, timezone).astimezone(UTC)
    except (ValueError, OverflowError):
        return SkippedEvent(title, None, DAMAGED)
    if is_cancelled(entry):
        return SkippedEvent(title, day, "It was cancelled")
    if entry.rrules:
        return SkippedEvent(title, day, "Tasks don't repeat in Orbit")
    is_done = completed_at is not None or str(entry.get("STATUS", "")).upper() == "COMPLETED"
    category, notes = ics_category(entry), ics_notes(entry)
    return ImportedTask(ics_uid(entry), title, day, is_done, completed_at, category, notes)


def split_series(
    entry: Event, changed_days: set[date], timezone: ZoneInfo, now: datetime
) -> list[ImportedEvent] | SkippedEvent:
    """Every time of a repeating event as a separate one, at most two years ahead.

    For rules that Orbit doesn't know, like "the first Monday of a month".
    """
    first = single_event(entry, timezone)
    start = with_timezone(entry.start, timezone)
    first_day = local_day(start, timezone)
    left_out = {*first.skipped_days, *changed_days}
    last_moment = max(now, start) + SPLIT_AHEAD

    events: list[ImportedEvent] = []
    for moment in all_times(entry, start, timezone):
        if moment > last_moment:
            break
        if len(events) == MOST_SEPARATE:
            return SkippedEvent(first.title, first_day, "It repeats too many times")
        day = local_day(moment, timezone)
        if day in left_out:
            continue
        starts_at = moment.astimezone(UTC)
        ends_at = moved_end(first.starts_at, first.ends_at, starts_at, first.all_day, timezone)
        uid = f"{first.uid}/{starts_at:%Y%m%dT%H%M%S}"
        events.append(
            replace(first, uid=uid, starts_at=starts_at, ends_at=ends_at, skipped_days=[])
        )
    return events


def all_times(entry: Event, start: datetime, timezone: ZoneInfo) -> rruleset:
    """When it happens, in order and without repetitions: the first time, its rules, and
    extra days from outside the rules. Worked out one by one, because it can be endless."""
    times = rruleset()
    times.rdate(start)
    for rule in entry.rrules:
        times.rrule(ics_rule(vRecur(rule), start, timezone))
    for extra, _end in entry.rdates:
        times.rdate(with_timezone(extra, timezone))
    return times


def add_changes(
    series: ImportedEvent, entries: list[tuple[date, Event]], timezone: ZoneInfo
) -> tuple[ImportedEvent, list[SkippedEvent]]:
    """The series without the days that were changed, and with what happens instead."""
    days, changes, skipped = list(series.skipped_days), [], []
    for original_day, entry in entries:
        change = read_event(entry, timezone)
        if isinstance(change, ImportedEvent):
            changes.append(change)
        elif not is_cancelled(entry):
            skipped.append(change)
            continue  # the original day stays in the series
        days.append(original_day)
    return replace(series, skipped_days=days, changes=changes), skipped


def read_event(entry: Event, timezone: ZoneInfo) -> ImportedEvent | SkippedEvent:
    """CannotRepeat goes through: only a whole series can be split, see read_ics."""
    title = ics_title(entry)
    day = None
    try:
        day = local_day(entry.start, timezone)
        return convert_event(entry, timezone)
    except CannotImport as error:
        return SkippedEvent(title, day, str(error))
    except (ValueError, OverflowError):  # what icalendar and datetime raise for wrong values
        return SkippedEvent(title, day, DAMAGED)


def convert_event(entry: Event, timezone: ZoneInfo) -> ImportedEvent:
    if is_cancelled(entry):
        raise CannotImport("It was cancelled")
    event = single_event(entry, timezone)
    if "RECURRENCE-ID" in entry:  # one changed occurrence never repeats on its own
        return event
    repeat = read_repeat(entry, with_timezone(entry.start, timezone), timezone)
    if repeat is None:
        return event
    return replace(event, repeat=repeat)


def single_event(entry: Event, timezone: ZoneInfo) -> ImportedEvent:
    """The event as if it didn't repeat."""
    # .end is worked out by the library, also when the file has a duration instead of an end
    start, end = with_timezone(entry.start, timezone), with_timezone(entry.end, timezone)
    all_day = not isinstance(entry.start, datetime)
    # The file gives the day after the last one, like Orbit. One whole day needs no end.
    is_one_day = all_day and end.date() <= start.date() + timedelta(days=1)
    return ImportedEvent(
        uid=ics_uid(entry),
        title=ics_title(entry),
        starts_at=start.astimezone(UTC),
        ends_at=end.astimezone(UTC) if end > start and not is_one_day else None,
        all_day=all_day,
        repeat=None,
        location=one_line(entry.get("LOCATION"), LONGEST_LOCATION),
        notes=ics_notes(entry),
        category=ics_category(entry),
        skipped_days=[local_day(moment, timezone) for moment in entry.exdates],
    )


def read_repeat(entry: Event, start: datetime, timezone: ZoneInfo) -> Repeat | None:
    """The rule from the file as our Repeat, which knows much less than the standard.

    We don't analyze every option of the standard. We build the closest Repeat and check
    if it gives the same days as the original rule. If not, it can't be a series here.
    """
    if not entry.rrules and not entry.rdates:
        return None
    if len(entry.rrules) != 1 or entry.rdates:  # rdates = extra days outside the rule
        raise CannotRepeat()
    rule = vRecur(entry.rrules[0])  # like {"FREQ": ["WEEKLY"], "BYDAY": ["MO", "WE"]}
    original = ics_rule(rule, start, timezone)

    found = [name for name in FREQUENCIES if name.upper() == rule["FREQ"][0]]
    if not found:
        raise CannotRepeat()
    until_day = None
    if "UNTIL" in rule or "COUNT" in rule:  # COUNT = "10 times"; we keep only the last day
        moments = list(original)
        if not moments:
            raise CannotRepeat()
        until_day = local_day(moments[-1], timezone)
    codes = rule.get("BYDAY", [WEEKDAY_CODES[start.weekday()]]) if found[0] == "weekly" else []
    try:
        weekdays = tuple(sorted({WEEKDAY_CODES.index(code) for code in codes}))
        repeat = Repeat(found[0], rule.get("INTERVAL", [1])[0], weekdays, until_day)
    except ValueError:  # e.g. every 100 days
        raise CannotRepeat() from None

    slot = TimeSlot(start, start + CHECKED_TIME)
    ours = Series(start, None, repeat, [], timezone).occurrences_in(slot)
    theirs = [one for one in original.between(slot.start, slot.end, inc=True) if one in slot]
    if [one.starts_at for one in ours] != theirs:
        raise CannotRepeat()
    if not repeat.allows_start_on(local_day(start, timezone)):
        raise CannotRepeat()
    return repeat


def ics_rule(rule: vRecur, start: datetime, timezone: ZoneInfo) -> rrule:
    """The rule from the file as an object that can tell when it happens."""
    if "UNTIL" in rule:
        until = rule["UNTIL"][0]
        if not isinstance(until, datetime):  # a plain date: that whole day is included
            until = datetime.combine(until, time.max)
        rule["UNTIL"] = [with_timezone(until, timezone).astimezone(UTC)]  # dateutil needs UTC
    text = rule.to_ical().decode()  # type: ignore[no-untyped-call]  # back to "FREQ=WEEKLY;..."
    parsed = rrulestr(text, dtstart=start)
    assert isinstance(parsed, rrule)  # only for mypy: one rule never makes a set of rules
    return parsed


def one_line(text: object, longest: int) -> str | None:
    """Text from the file in one line, like written by hand. None when there is nothing."""
    if text is None:
        return None
    return " ".join(str(text).split())[:longest].strip() or None


def ics_title(entry: Event | Todo) -> str:
    return one_line(entry.get("SUMMARY"), LONGEST_TITLE) or NO_TITLE


def ics_notes(entry: Event | Todo) -> str | None:
    """The description. Orbit has no fields for a link and for guests without an account,
    so they are added below it instead of being lost."""
    parts = [without_html(str(entry.get("DESCRIPTION", ""))).strip()]
    link = str(entry.get("URL", "")).strip()
    if link not in parts[0]:  # an empty text is "in" every text, so no link adds nothing
        parts.append(link)
    # each guest is an address like "mailto:ola@example.com", often with a name next to it
    guests = [
        str(guest.params.get("CN") or guest.removeprefix("mailto:")) for guest in entry.attendees
    ]
    if guests:
        parts.append("Guests: " + ", ".join(guests))
    return "\n\n".join(part for part in parts if part)[:LONGEST_NOTES].strip() or None


def without_html(text: str) -> str:
    """Google writes descriptions as a web page: "<b>Room</b> 5<br>". Other text stays as it is."""
    if not re.search(r"</?(a|b|br|div|i|li|ol|p|span|u|ul)\b[^>]*>", text, re.I):
        return text
    # a link: keep the address too, unless it is the same as the text
    text = re.sub(
        r'<a\b[^>]*href="([^"]*)"[^>]*>(.*?)</a>',
        lambda link: link[2] if link[1] == link[2] else f"{link[2]} ({link[1]})",
        text,
        flags=re.I | re.S,
    )
    text = re.sub(r"<br\s*/?>|</(p|div|li)>", "\n", text, flags=re.I)
    return unescape(re.sub(r"</?[a-z][^>]*>", "", text, flags=re.I))  # unescape: &amp; -> &


def ics_category(entry: Event | Todo) -> str | None:
    """The first one: in Orbit an item has at most one category."""
    names = [one_line(name, LONGEST_CATEGORY) for name in entry.categories]
    return next((name for name in names if name is not None), None)


def read_original_day(entry: Event, timezone: ZoneInfo) -> date | None:
    """The day when a changed occurrence was supposed to happen. None = it can't be read."""
    try:
        moment = entry.RECURRENCE_ID
        return None if moment is None else local_day(moment, timezone)
    except (ValueError, OverflowError):
        return None


def ics_uid(entry: Event | Todo) -> str:
    """The standard requires UID. If it's missing, the start and title have to be enough."""
    return str(entry.get("UID") or f"{entry.get('DTSTART')} {entry.get('SUMMARY')}")


def is_cancelled(entry: Event | Todo) -> bool:
    return str(entry.get("STATUS", "")).upper() == "CANCELLED"


def with_timezone(value: datetime | date, timezone: ZoneInfo) -> datetime:
    """A plain date becomes its midnight. A time without a timezone means "local time"."""
    if not isinstance(value, datetime):
        value = datetime.combine(value, time.min)
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone)


def local_day(value: datetime | date, timezone: ZoneInfo) -> date:
    return with_timezone(value, timezone).astimezone(timezone).date()


# --- login ---


class LoginLimiter:
    """Blocks logging in after too many wrong passwords in a short time.

    Remembers when the recent failures happened. Only a few people use one Orbit, so the limit
    is common: after 5 wrong passwords in 15 minutes nobody can log in until the oldest
    failure is 15 minutes old. Kept in memory — a server restart clears it, which is fine.
    """

    def __init__(self, max_failures: int = 5, window: timedelta = timedelta(minutes=15)) -> None:
        self.max_failures = max_failures
        self.window = window
        self.failures: list[datetime] = []

    def is_blocked(self, now: datetime) -> bool:
        return len(self._recent(now)) >= self.max_failures

    def record_failure(self, now: datetime) -> None:
        self.failures = self._recent(now) + [now]  # forget old ones so the list stays short

    def reset(self) -> None:
        self.failures = []

    def _recent(self, now: datetime) -> list[datetime]:
        return [moment for moment in self.failures if now - moment < self.window]

"""Fills an empty account with examples, so there is something to look at. From the terminal:

    python -m app.sample_data                             # locally, in venv
    docker compose exec api python -m app.sample_data     # in Docker
"""

import sys
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy.orm import Session

from app import repository
from app.config import settings
from app.db import SessionLocal
from app.domain import Repeat
from app.models import User
from app.schemas import CategoryWrite, EventCreate, TaskCreate
from app.service import CategoryService, ItemService


def add_sample_data(session: Session, user: User, now: datetime) -> None:
    items = ItemService(session, user, settings.timezone, lambda: now)
    categories = CategoryService(session, user)
    study = categories.create_category(CategoryWrite(name="University", color="blue")).id
    exam = categories.create_category(CategoryWrite(name="Exam", color="red")).id
    sport = categories.create_category(CategoryWrite(name="Sport", color="green")).id
    today = now.astimezone(settings.timezone).date()
    monday = today - timedelta(days=today.weekday())

    def event(
        title: str,
        day: date,
        start: time,
        end: time,
        category_id: int | None = None,
        location: str | None = None,
        repeat: Repeat | None = None,
    ) -> int:
        data = EventCreate(
            type="event",
            title=title,
            starts_at=datetime.combine(day, start, settings.timezone),
            ends_at=datetime.combine(day, end, settings.timezone),
            category_id=category_id,
            location=location,
            repeat=repeat,
        )
        return items.create_item(data).id

    def weekly(*weekdays: int) -> Repeat:
        return Repeat("weekly", weekdays=weekdays)

    def in_days(days: int) -> date:
        return today + timedelta(days=days)

    event("Calculus", monday, time(9), time(10, 30), study, "Room 204", weekly(0, 2))
    event("Physics lab", monday + timedelta(days=1), time(12), time(14), study, "Lab 3", weekly(1))
    event("Gym", monday, time(18), time(19, 30), sport, repeat=weekly(0, 3))
    event("Coffee with Anna", monday + timedelta(days=4), time(16), time(17), location="Old Town")
    event("Dentist", in_days(3), time(8, 30), time(9))
    calculus = event("Calculus exam", in_days(20), time(10), time(12), exam, "Main hall")
    for step in items.suggest_steps(calculus, "en"):
        task = TaskCreate(
            title=step.title, due_at=step.due_at, parent_id=calculus, category_id=exam
        )
        items.create_item(task)

    items.create_item(TaskCreate(title="Pay the rent", due_at=today))
    items.create_item(TaskCreate(title="Physics report", due_at=in_days(2), category_id=study))
    items.create_item(TaskCreate(title="Renew the student card", due_at=in_days(6)))
    items.create_item(TaskCreate(title="Learn to cook risotto"))
    goal = items.create_item(TaskCreate(title="Get back to running", category_id=sport))
    shoes = items.create_item(TaskCreate(title="Buy shoes", parent_id=goal.id))
    items.set_completed(shoes.id, True)
    items.create_item(TaskCreate(title="Run 3 km", parent_id=goal.id))
    items.create_item(TaskCreate(title="Run 5 km", parent_id=goal.id))


def main() -> None:
    username = input("Username (create it first with app.set_user): ").strip()
    with SessionLocal() as session:
        user = repository.get_user_by_username(session, username)
        if user is None:
            sys.exit("There is no such user.")
        if repository.list_all_items(session, user.id):
            sys.exit("This account already has items. Nothing was added.")
        add_sample_data(session, user, datetime.now(UTC))
    print("Done. Refresh the page.")


if __name__ == "__main__":
    main()

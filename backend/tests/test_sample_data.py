from datetime import UTC, date, datetime, time

import pytest
from sqlalchemy.orm import Session

from app import repository
from app.sample_data import add_sample_data


# also the Sunday when the clocks change
@pytest.mark.parametrize("today", [date(2026, 11, 25), date(2026, 3, 29)])
def test_sample_data(session: Session, user: None, today: date) -> None:
    owner = repository.get_user_by_username(session, "owner")
    assert owner is not None

    add_sample_data(session, owner, datetime.combine(today, time(12), UTC))

    session.expire_all()  # read again from the database
    items = {item.title: item for item in repository.list_all_items(session, owner.id)}
    assert len(items["Calculus exam"].steps) == 3
    assert [step.title for step in items["Get back to running"].steps][0] == "Buy shoes"
    assert items["Pay the rent"].due_at == today

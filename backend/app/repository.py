from datetime import date, datetime

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.domain import TimeSlot
from app.models import Item, User, UserSession

# --- items ---


def list_items_between(
    session: Session, slot: TimeSlot, first_day: date, last_day: date
) -> list[Item]:
    """Items visible on these days: with an hour inside the slot, or with a due date."""
    starts_inside = (Item.starts_at >= slot.start) & (Item.starts_at < slot.end)
    # started earlier, still lasts (e.g. a party over midnight); never true when ends_at is empty
    lasts_into = (Item.starts_at < slot.start) & (Item.ends_at > slot.start)
    due_inside = Item.due_at.between(first_day, last_day)
    query = select(Item).where(or_(starts_inside, lasts_into, due_inside))
    return list(session.scalars(query.order_by(Item.starts_at, Item.due_at, Item.id)))


def list_undated_items(session: Session) -> list[Item]:
    query = select(Item).where(Item.starts_at.is_(None), Item.due_at.is_(None))
    return list(session.scalars(query.order_by(Item.created_at, Item.id)))


def get_item(session: Session, item_id: int) -> Item | None:
    return session.get(Item, item_id)


def add_item(session: Session, item: Item) -> Item:
    """Adds an item without committing — the service decides when to save."""
    session.add(item)
    session.flush()  # sends the INSERT now (still inside the transaction), so the id exists
    session.refresh(item)  # reload from the database to get created_at
    return item


def delete_item(session: Session, item: Item) -> None:
    session.delete(item)
    session.flush()


# --- users and login sessions ---


def get_user_by_username(session: Session, username: str) -> User | None:
    return session.scalar(select(User).where(User.username == username))


def add_user(session: Session, username: str, password_hash: str) -> User:
    user = User(username=username, password_hash=password_hash)
    session.add(user)
    session.flush()
    return user


def add_user_session(
    session: Session, user_id: int, token_hash: str, expires_at: datetime
) -> None:
    session.add(UserSession(user_id=user_id, token_hash=token_hash, expires_at=expires_at))
    session.flush()


def get_user_by_token(session: Session, token_hash: str, now: datetime) -> User | None:
    """The user whose session has this token hash — only if the session hasn't expired."""
    return session.scalar(
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(UserSession.token_hash == token_hash, UserSession.expires_at > now)
    )


def delete_user_session(session: Session, token_hash: str) -> None:
    session.execute(delete(UserSession).where(UserSession.token_hash == token_hash))

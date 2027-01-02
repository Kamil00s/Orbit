from datetime import date, datetime

from sqlalchemy import ColumnElement, delete, func, or_, select, update
from sqlalchemy.orm import Session

from app.domain import TimeSlot, simplify
from app.models import (
    AgentKey,
    CalendarShare,
    Category,
    Invitation,
    Item,
    PushDevice,
    PushKeys,
    User,
    UserSession,
)

# --- items ---


def is_own(owner_id: int) -> ColumnElement[bool]:
    """Condition: it belongs to this person."""
    return Item.owner_id == owner_id


def happens_in(slot: TimeSlot) -> ColumnElement[bool]:
    """Condition: the event overlaps with the slot. Not for repeating ones: see list_series."""
    starts_inside = (Item.starts_at >= slot.start) & (Item.starts_at < slot.end)
    # started earlier, still lasts (e.g. a party over midnight); never true when ends_at is empty
    lasts_into = (Item.starts_at < slot.start) & (Item.ends_at > slot.start)
    return Item.rrule.is_(None) & (starts_inside | lasts_into)


def list_items_between(
    session: Session, owner_id: int, slot: TimeSlot, first_day: date, last_day: date
) -> list[Item]:
    """Items visible on these days: with an hour inside the slot, or with a due date."""
    due_inside = Item.due_at.between(first_day, last_day)
    query = select(Item).where(is_own(owner_id), happens_in(slot) | due_inside)
    return list(session.scalars(query.order_by(Item.starts_at, Item.due_at, Item.id)))


def list_series(session: Session, owner_id: int, before: datetime) -> list[Item]:
    """Repeating events that began before this moment. When they happen, the rule tells."""
    query = select(Item).where(
        is_own(owner_id), Item.rrule.is_not(None), Item.starts_at < before
    )
    return list(session.scalars(query.order_by(Item.id)))


def list_changed_occurrences(
    session: Session, owner_id: int, series_id: int, since: datetime
) -> list[Item]:
    """Occurrences changed on their own (so they are separate items), from this moment on."""
    query = select(Item).where(
        is_own(owner_id), Item.series_id == series_id, Item.starts_at >= since
    )
    return list(session.scalars(query))


def list_day_items(session: Session, owner_id: int) -> list[Item]:
    """Everything without an hour: the earliest day first, no day at the end."""
    query = select(Item).where(is_own(owner_id), Item.starts_at.is_(None))
    return list(session.scalars(query.order_by(Item.due_at.nulls_last(), Item.id)))


def list_steps(session: Session, owner_id: int, parent_id: int) -> list[Item]:
    query = select(Item).where(is_own(owner_id), Item.parent_id == parent_id)
    return list(session.scalars(query.order_by(Item.due_at.nulls_last(), Item.id)))


def list_all_items(session: Session, owner_id: int) -> list[Item]:
    return list(session.scalars(select(Item).where(is_own(owner_id)).order_by(Item.id)))


def search_items(session: Session, user_id: int, text: str) -> list[Item]:
    """My items, and events I said yes to, with this text in the title, location or notes."""
    # The same as domain.simplify(), but done by the database on every row.
    # autoescape: % and _ have a special meaning in LIKE; here they are ordinary characters
    has_text = [
        func.translate(func.lower(column), "ąćęłńóśźż", "acelnoszz").contains(
            simplify(text), autoescape=True
        )
        for column in (Item.title, Item.location, Item.notes)
    ]
    query = select(Item).where(is_own(user_id) | is_accepted_by(user_id), or_(*has_text))
    return list(session.scalars(query.order_by(Item.id)))


def list_countdown_items(session: Session, owner_id: int) -> list[Item]:
    """Pinned on their own, or by category unless unpinned. Also past ones."""
    categories = select(Category.id).where(
        Category.owner_id == owner_id, Category.in_countdown.is_(True)
    )
    by_category = Item.in_countdown.is_(None) & Item.category_id.in_(categories)
    chosen = Item.in_countdown.is_(True) | by_category
    return list(session.scalars(select(Item).where(is_own(owner_id), chosen).order_by(Item.id)))


def list_whole_series(session: Session, owner_id: int, series_id: int) -> list[Item]:
    """The repeating event and all its occurrences changed on their own."""
    query = select(Item).where(
        is_own(owner_id), (Item.id == series_id) | (Item.series_id == series_id)
    )
    return list(session.scalars(query))


def forget_unpinned(session: Session, owner_id: int, category_id: int) -> None:
    """Items unpinned from the countdown follow their category again."""
    session.execute(
        update(Item)
        .where(
            is_own(owner_id), Item.category_id == category_id, Item.in_countdown.is_(False)
        )
        .values(in_countdown=None)
    )


def list_locations(session: Session, owner_id: int) -> list[str]:
    """The location of every event that has one, the newest event first. With repetitions."""
    query = select(Item.location).where(is_own(owner_id), Item.location.is_not(None))
    # the condition above already skips empty ones; `if` only tells mypy about it
    return [place for place in session.scalars(query.order_by(Item.id.desc())) if place]


def get_item(session: Session, owner_id: int, item_id: int) -> Item | None:
    """The item, but only if it belongs to this person. Otherwise as if it didn't exist."""
    return session.scalar(select(Item).where(Item.id == item_id, is_own(owner_id)))


def add_item(session: Session, item: Item) -> Item:
    """Adds an item without committing — the service decides when to save."""
    session.add(item)
    session.flush()  # sends the INSERT now (still inside the transaction), so the id exists
    session.refresh(item)  # reload from the database to get created_at
    return item


def add_items(session: Session, items: list[Item]) -> None:
    """Many at once: a file can hold thousands of events."""
    session.add_all(items)
    session.flush()  # after this every item has its id


def list_external_uids(session: Session, owner_id: int) -> set[str]:
    """What this person has already imported."""
    query = select(Item.external_uid).where(
        Item.owner_id == owner_id, Item.external_uid.is_not(None)
    )
    return {uid for uid in session.scalars(query) if uid is not None}


def delete_item(session: Session, item: Item) -> None:
    session.delete(item)
    session.flush()


# --- categories ---


def list_categories(session: Session, owner_id: int) -> list[Category]:
    query = select(Category).where(Category.owner_id == owner_id)
    return list(session.scalars(query.order_by(Category.name, Category.id)))


def list_category_uses(session: Session, owner_id: int) -> list[tuple[str, int]]:
    """Title and category of every item that has a category, the newest first."""
    query = select(Item.title, Item.category_id).where(
        is_own(owner_id), Item.category_id.is_not(None)
    )
    rows = session.execute(query.order_by(Item.id.desc()))
    return [(title, category_id) for title, category_id in rows if category_id is not None]


def get_category(session: Session, owner_id: int, category_id: int) -> Category | None:
    return session.scalar(
        select(Category).where(Category.id == category_id, Category.owner_id == owner_id)
    )


def add_category(session: Session, category: Category) -> Category:
    session.add(category)
    session.flush()
    return category


def delete_category(session: Session, category: Category) -> None:
    session.delete(category)
    session.flush()


# --- sharing ---


def list_shares_given(session: Session, owner_id: int) -> list[CalendarShare]:
    query = select(CalendarShare).where(CalendarShare.owner_id == owner_id)
    return list(session.scalars(query.order_by(CalendarShare.id)))


def list_shares_received(session: Session, viewer_id: int) -> list[CalendarShare]:
    query = select(CalendarShare).where(CalendarShare.viewer_id == viewer_id)
    return list(session.scalars(query.order_by(CalendarShare.id)))


def get_share(session: Session, share_id: int) -> CalendarShare | None:
    return session.get(CalendarShare, share_id)


def find_share(session: Session, owner_id: int, viewer_id: int) -> CalendarShare | None:
    return session.scalar(
        select(CalendarShare).where(
            CalendarShare.owner_id == owner_id, CalendarShare.viewer_id == viewer_id
        )
    )


def add_share(session: Session, owner_id: int, viewer_id: int) -> CalendarShare:
    share = CalendarShare(owner_id=owner_id, viewer_id=viewer_id)
    session.add(share)
    session.flush()
    return share


def delete_share(session: Session, share: CalendarShare) -> None:
    session.delete(share)
    session.flush()


def list_shared_events(session: Session, owner_id: int, slot: TimeSlot) -> list[Item]:
    """Only events: things without an hour have no starts_at, so happens_in() never matches them."""
    query = select(Item).where(is_own(owner_id), happens_in(slot))
    return list(session.scalars(query.order_by(Item.starts_at, Item.id)))


# --- invitations to events ---


def is_accepted_by(user_id: int) -> ColumnElement[bool]:
    """Condition: someone else's event, to which this person said yes."""
    accepted = select(Invitation.item_id).where(
        Invitation.user_id == user_id, Invitation.status == "accepted"
    )
    return Item.id.in_(accepted)


def list_accepted_events(session: Session, user_id: int, slot: TimeSlot) -> list[Item]:
    query = select(Item).where(is_accepted_by(user_id), happens_in(slot))
    return list(session.scalars(query.order_by(Item.starts_at, Item.id)))


def list_accepted_series(session: Session, user_id: int, before: datetime) -> list[Item]:
    """Like list_series, but events of other people."""
    query = select(Item).where(
        is_accepted_by(user_id), Item.rrule.is_not(None), Item.starts_at < before
    )
    return list(session.scalars(query.order_by(Item.id)))


def list_events_waiting_for(session: Session, user_id: int) -> list[Item]:
    """Events to which this person is invited and hasn't answered yet."""
    query = (
        select(Item)
        .join(Invitation, Invitation.item_id == Item.id)
        .where(Invitation.user_id == user_id, Invitation.status == "waiting")
    )
    return list(session.scalars(query.order_by(Item.starts_at, Item.id)))


def list_invitations(session: Session, user_id: int, item_id: int) -> list[Invitation]:
    """This person's invitation to the event, and to its occurrences changed on their own.

    Without the ones already declined: for the guest they don't exist anymore.
    """
    query = (
        select(Invitation)
        .join(Item, Item.id == Invitation.item_id)
        .where(
            Invitation.user_id == user_id,
            Invitation.status != "declined",
            (Item.id == item_id) | (Item.series_id == item_id),
        )
    )
    return list(session.scalars(query))


# --- notifications ---


def get_push_keys(session: Session) -> PushKeys | None:
    return session.scalar(select(PushKeys))


def add_push_keys(session: Session, keys: PushKeys) -> PushKeys:
    session.add(keys)
    session.flush()
    return keys


def list_push_devices(session: Session, user_id: int) -> list[PushDevice]:
    query = select(PushDevice).where(PushDevice.user_id == user_id)
    return list(session.scalars(query.order_by(PushDevice.id)))


def get_push_device(session: Session, endpoint: str) -> PushDevice | None:
    return session.scalar(select(PushDevice).where(PushDevice.endpoint == endpoint))


def add_push_device(session: Session, device: PushDevice) -> None:
    session.add(device)
    session.flush()


def delete_push_device(session: Session, device: PushDevice) -> None:
    session.delete(device)
    session.flush()


def list_users_with_devices(session: Session) -> list[User]:
    """Everyone who gets notifications somewhere."""
    has_device = User.id.in_(select(PushDevice.user_id))
    return list(session.scalars(select(User).where(has_device).order_by(User.id)))


# --- users and login sessions ---


def get_user_by_username(session: Session, username: str) -> User | None:
    return session.scalar(select(User).where(User.username == username))


def get_user_by_feed_token(session: Session, token: str) -> User | None:
    return session.scalar(select(User).where(User.feed_token == token))


def find_agent_key(session: Session, key_hash: str) -> AgentKey | None:
    """The only query without an owner: the key is what tells us whose agent it is."""
    return session.scalar(select(AgentKey).where(AgentKey.key_hash == key_hash))


def list_agent_keys(session: Session, owner_id: int) -> list[AgentKey]:
    query = select(AgentKey).where(AgentKey.owner_id == owner_id).order_by(AgentKey.id)
    return list(session.scalars(query))


def get_agent_key(session: Session, owner_id: int, key_id: int) -> AgentKey | None:
    return session.scalar(
        select(AgentKey).where(AgentKey.id == key_id, AgentKey.owner_id == owner_id)
    )


def get_user(session: Session, user_id: int) -> User | None:
    return session.get(User, user_id)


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

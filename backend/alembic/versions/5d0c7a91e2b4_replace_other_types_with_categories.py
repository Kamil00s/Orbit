"""replace other types with categories

Only events and tasks are left. An exam becomes a task in the category "Exam", and so on.

Revision ID: 5d0c7a91e2b4
Revises: c9ab49116380
Create Date: 2026-12-28 13:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5d0c7a91e2b4'
down_revision: Union[str, Sequence[str], None] = 'c9ab49116380'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# old type, name of its category, color
OLD_TYPES = [
    ("deadline", "Deadline", "orange"),
    ("exam", "Exam", "red"),
    ("goal", "Goal", "green"),
    ("spark", "Someday", "purple"),
    ("habit", "Habit", "blue"),
    ("note", "Note", "gray"),
]


def upgrade() -> None:
    connection = op.get_bind()
    for type, name, color in OLD_TYPES:
        values = {"type": type, "name": name, "color": color}
        # A category for everyone who needs it and doesn't have one with this name yet
        connection.execute(
            sa.text("""
                INSERT INTO categories (owner_id, name, color)
                SELECT DISTINCT items.owner_id, :name, :color FROM items
                WHERE items.type = :type AND items.category_id IS NULL
                AND NOT EXISTS (
                    SELECT 1 FROM categories
                    WHERE categories.owner_id = items.owner_id
                    AND lower(categories.name) = lower(:name)
                )
            """),
            values,
        )
        # Items that already have a category keep it: an item has only one
        connection.execute(
            sa.text("""
                UPDATE items SET category_id = (
                    SELECT min(categories.id) FROM categories
                    WHERE categories.owner_id = items.owner_id
                    AND lower(categories.name) = lower(:name)
                )
                WHERE type = :type AND category_id IS NULL
            """),
            values,
        )
        connection.execute(sa.text("UPDATE items SET type = 'task' WHERE type = :type"), values)


def downgrade() -> None:
    """Nothing to undo: the older version understands tasks and categories too."""

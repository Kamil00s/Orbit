"""let items be unpinned from the countdown

Revision ID: e7b25c90d1f8
Revises: d3f1a86b4c27
Create Date: 2027-01-02 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e7b25c90d1f8'
down_revision: Union[str, Sequence[str], None] = 'd3f1a86b4c27'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema. Until now false meant "not chosen", and that is now empty."""
    op.alter_column(
        'items', 'in_countdown', existing_type=sa.Boolean(), nullable=True, server_default=None
    )
    op.execute("UPDATE items SET in_countdown = NULL WHERE NOT in_countdown")


def downgrade() -> None:
    """Downgrade schema. Items unpinned from their category come back."""
    op.execute("UPDATE items SET in_countdown = false WHERE in_countdown IS NULL")
    op.alter_column(
        'items', 'in_countdown', existing_type=sa.Boolean(), nullable=False, server_default='false'
    )

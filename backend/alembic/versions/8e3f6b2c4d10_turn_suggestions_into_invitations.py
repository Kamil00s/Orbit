"""turn suggestions into invitations

There is one way to do something together: an invitation. A suggestion still waiting for
an answer becomes its author's event, to which the other person is invited.

Revision ID: 8e3f6b2c4d10
Revises: 5d0c7a91e2b4
Create Date: 2026-12-28 14:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8e3f6b2c4d10'
down_revision: Union[str, Sequence[str], None] = '5d0c7a91e2b4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # In this order: the invitation needs the old owner, whom the second step replaces
    op.execute("""
        INSERT INTO invitations (item_id, user_id, status)
        SELECT id, owner_id, 'waiting' FROM items WHERE proposed_by_id IS NOT NULL
    """)
    op.execute("UPDATE items SET owner_id = proposed_by_id WHERE proposed_by_id IS NOT NULL")
    op.drop_column('items', 'proposed_by_id')


def downgrade() -> None:
    """Brings back the empty column. The events stay invitations: the older version knows them."""
    op.add_column('items', sa.Column('proposed_by_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'items_proposed_by_id_fkey', 'items', 'users', ['proposed_by_id'], ['id'], ondelete='CASCADE'
    )

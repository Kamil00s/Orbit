"""add steps and suggestions

Revision ID: e81f0c5a6b27
Revises: c2b7e94d10af
Create Date: 2026-12-28 18:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e81f0c5a6b27'
down_revision: Union[str, Sequence[str], None] = 'c2b7e94d10af'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('items', sa.Column('parent_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'items_parent_id_fkey', 'items', 'items', ['parent_id'], ['id'], ondelete='SET NULL'
    )
    op.add_column('items', sa.Column('hidden_until', sa.Date(), nullable=True))
    op.add_column('users', sa.Column('suggestion_answered_on', sa.Date(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('users', 'suggestion_answered_on')
    op.drop_column('items', 'hidden_until')
    op.drop_constraint('items_parent_id_fkey', 'items', type_='foreignkey')
    op.drop_column('items', 'parent_id')

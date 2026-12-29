"""add agent key

Revision ID: b91c4e7d2a63
Revises: e81f0c5a6b27
Create Date: 2026-12-29 23:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b91c4e7d2a63'
down_revision: Union[str, Sequence[str], None] = 'e81f0c5a6b27'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('agent_key_hash', sa.String(length=64), nullable=True))
    op.create_unique_constraint('users_agent_key_hash_key', 'users', ['agent_key_hash'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('users_agent_key_hash_key', 'users', type_='unique')
    op.drop_column('users', 'agent_key_hash')

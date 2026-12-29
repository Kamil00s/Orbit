"""add agent keys table

Revision ID: c70a2f5e8b14
Revises: b91c4e7d2a63
Create Date: 2026-12-30 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c70a2f5e8b14'
down_revision: Union[str, Sequence[str], None] = 'b91c4e7d2a63'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema. Keys that already exist keep working, with what they could do so far."""
    op.create_table(
        'agent_keys',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('owner_id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('key_hash', sa.String(length=64), nullable=False),
        sa.Column('permissions', sa.ARRAY(sa.String(length=20)), nullable=False),
        sa.Column('last_used_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            'created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='CASCADE'),
        sa.UniqueConstraint('key_hash'),
    )
    op.execute(
        "INSERT INTO agent_keys (owner_id, name, key_hash, permissions) "
        "SELECT id, 'Agent', agent_key_hash, ARRAY['read', 'add'] FROM users "
        "WHERE agent_key_hash IS NOT NULL"
    )
    op.drop_constraint('users_agent_key_hash_key', 'users', type_='unique')
    op.drop_column('users', 'agent_key_hash')


def downgrade() -> None:
    """Downgrade schema. The keys are lost: one column can't hold several of them, and an old
    version would let a read-only key add things."""
    op.add_column('users', sa.Column('agent_key_hash', sa.String(length=64), nullable=True))
    op.create_unique_constraint('users_agent_key_hash_key', 'users', ['agent_key_hash'])
    op.drop_table('agent_keys')

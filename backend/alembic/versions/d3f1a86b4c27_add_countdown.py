"""add countdown

Revision ID: d3f1a86b4c27
Revises: c70a2f5e8b14
Create Date: 2027-01-02 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd3f1a86b4c27'
down_revision: Union[str, Sequence[str], None] = 'c70a2f5e8b14'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    for table in ('items', 'categories'):
        op.add_column(
            table, sa.Column('in_countdown', sa.Boolean(), server_default='false', nullable=False)
        )


def downgrade() -> None:
    """Downgrade schema."""
    for table in ('items', 'categories'):
        op.drop_column(table, 'in_countdown')

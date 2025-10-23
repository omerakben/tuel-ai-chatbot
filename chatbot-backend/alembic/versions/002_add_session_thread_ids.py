"""Add session_id and thread_id to conversations

Revision ID: 002_add_session_thread_ids
Revises: 001_create_initial_schema
Create Date: 2025-07-29 18:15:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "002_add_session_thread_ids"
down_revision = "001_create_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add session_id and thread_id columns to conversations table
    op.add_column(
        "conversations", sa.Column("session_id", sa.String(36), nullable=True)
    )
    op.add_column(
        "conversations", sa.Column("thread_id", sa.String(255), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("conversations", "thread_id")
    op.drop_column("conversations", "session_id")

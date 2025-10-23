"""Add missing conversation fields

Revision ID: 003_add_conversation_fields
Revises: 002_add_session_thread_ids
Create Date: 2025-07-29 18:30:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "003_add_conversation_fields"
down_revision = "002_add_session_thread_ids"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add missing fields to conversations table
    op.add_column(
        "conversations",
        sa.Column("message_count", sa.Integer(), nullable=True, default=0),
    )
    op.add_column(
        "conversations", sa.Column("started_at", sa.DateTime(), nullable=True)
    )
    op.add_column(
        "conversations", sa.Column("last_activity", sa.DateTime(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("conversations", "last_activity")
    op.drop_column("conversations", "started_at")
    op.drop_column("conversations", "message_count")

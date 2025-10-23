"""fix_session_id_length

Revision ID: 005_fix_session_id_length
Revises: 004_add_web_search_provider
Create Date: 2025-07-31 00:23:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "005_fix_session_id_length"
down_revision = "004_add_web_search_provider"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # SQLite doesn't support ALTER COLUMN, so we need to recreate the table
    # Create new table with correct schema
    op.create_table(
        "conversations_new",
        sa.Column("id", sa.String(36), nullable=False, primary_key=True),
        sa.Column("chatbot_id", sa.String(36), nullable=False),
        sa.Column("title", sa.String, nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.Column("session_id", sa.String(255), nullable=True),  # Fixed length
        sa.Column("thread_id", sa.String(255), nullable=True),
        sa.Column("message_count", sa.Integer, nullable=True),
        sa.Column("started_at", sa.DateTime, nullable=True),
        sa.Column("last_activity", sa.DateTime, nullable=True),
        sa.ForeignKeyConstraint(["chatbot_id"], ["chatbots.id"]),
    )

    # Copy data from old table to new table
    op.execute(
        """
        INSERT INTO conversations_new
        SELECT id, chatbot_id, title, created_at, updated_at, session_id,
               thread_id, message_count, started_at, last_activity
        FROM conversations
    """
    )

    # Drop old table
    op.drop_table("conversations")

    # Rename new table to original name
    op.rename_table("conversations_new", "conversations")


def downgrade() -> None:
    # Create old table with limited session_id length
    op.create_table(
        "conversations_old",
        sa.Column("id", sa.String(36), nullable=False, primary_key=True),
        sa.Column("chatbot_id", sa.String(36), nullable=False),
        sa.Column("title", sa.String, nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.Column("session_id", sa.String(36), nullable=True),  # Old limited length
        sa.Column("thread_id", sa.String(255), nullable=True),
        sa.Column("message_count", sa.Integer, nullable=True),
        sa.Column("started_at", sa.DateTime, nullable=True),
        sa.Column("last_activity", sa.DateTime, nullable=True),
        sa.ForeignKeyConstraint(["chatbot_id"], ["chatbots.id"]),
    )

    # Copy data back
    op.execute(
        """
        INSERT INTO conversations_old
        SELECT id, chatbot_id, title, created_at, updated_at,
               SUBSTR(session_id, 1, 36), thread_id, message_count,
               started_at, last_activity
        FROM conversations
    """
    )

    # Drop new table
    op.drop_table("conversations")

    # Rename old table back
    op.rename_table("conversations_old", "conversations")

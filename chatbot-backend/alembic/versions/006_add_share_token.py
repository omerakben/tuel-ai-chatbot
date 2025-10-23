"""add_share_token_to_chatbots

Revision ID: 006_add_share_token
Revises: 005_fix_session_id_length
Create Date: 2025-07-31 00:37:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "006_add_share_token"
down_revision = "005_fix_session_id_length"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add share_token column to chatbots table (without unique constraint initially)
    op.add_column(
        "chatbots", sa.Column("share_token", sa.String(length=100), nullable=True)
    )

    # Create unique index for the constraint
    op.create_index("ix_chatbots_share_token", "chatbots", ["share_token"], unique=True)


def downgrade() -> None:
    # Drop index
    op.drop_index("ix_chatbots_share_token", "chatbots")

    # Remove share_token column from chatbots table
    op.drop_column("chatbots", "share_token")

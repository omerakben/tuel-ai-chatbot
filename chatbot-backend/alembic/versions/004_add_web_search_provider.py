"""add_web_search_provider_to_chatbots

Revision ID: 004_add_web_search_provider
Revises: 003_add_conversation_fields
Create Date: 2025-07-30 12:00:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "004_add_web_search_provider"
down_revision = "003_add_conversation_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add web_search_provider column to chatbots table
    op.add_column(
        "chatbots",
        sa.Column(
            "web_search_provider",
            sa.String(length=20),
            nullable=False,
            server_default="openai",
        ),
    )


def downgrade() -> None:
    # Remove web_search_provider column from chatbots table
    op.drop_column("chatbots", "web_search_provider")

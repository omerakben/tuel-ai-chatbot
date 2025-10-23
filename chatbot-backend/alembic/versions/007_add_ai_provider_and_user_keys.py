"""Add AI provider fields and user API key tables

Revision ID: 007_add_ai_provider_and_user_keys
Revises: 006_add_share_token
Create Date: 2025-08-01 12:00:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "007_add_ai_provider_and_user_keys"
down_revision = "006_add_share_token"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # --- Chatbot provider columns ---
    op.add_column(
        "chatbots",
        sa.Column(
            "ai_provider",
            sa.String(length=20),
            nullable=False,
            server_default="openai",
        ),
    )
    op.add_column(
        "chatbots",
        sa.Column("model", sa.String(length=100), nullable=True),
    )

    # Drop the server default now that existing rows are populated
    bind = op.get_bind()
    if bind.dialect.name != "sqlite":
        op.alter_column("chatbots", "ai_provider", server_default=None)

    # --- Users table ---
    op.create_table(
        "users",
        sa.Column("id", sa.CHAR(length=36), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False, unique=True),
        sa.Column("name", sa.String(length=255), nullable=True),
        sa.Column(
            "role",
            sa.String(length=50),
            nullable=False,
            server_default="instructor",
        ),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    # --- User API keys table ---
    provider_enum = sa.Enum("openai", "openrouter", "gemini", name="api_key_provider")
    provider_enum.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "user_api_keys",
        sa.Column("id", sa.CHAR(length=36), primary_key=True),
        sa.Column(
            "user_id",
            sa.CHAR(length=36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("provider", provider_enum, nullable=False),
        sa.Column("key_encrypted", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("last_used_at", sa.DateTime(), nullable=True),
        sa.UniqueConstraint(
            "user_id", "provider", name="uq_user_api_keys_user_provider"
        ),
    )


def downgrade() -> None:
    op.drop_table("user_api_keys")
    op.drop_table("users")

    provider_enum = sa.Enum("openai", "openrouter", "gemini", name="api_key_provider")
    provider_enum.drop(op.get_bind(), checkfirst=True)

    op.drop_column("chatbots", "model")
    op.drop_column("chatbots", "ai_provider")

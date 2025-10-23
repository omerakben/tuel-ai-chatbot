"""add_performance_indexes

Revision ID: b5acd80ada6d
Revises: 007_add_ai_provider_and_user_keys
Create Date: 2025-10-14 18:23:46.342838

"""
from alembic import op


# revision identifiers, used by Alembic.
revision = "b5acd80ada6d"
down_revision = "007_add_ai_provider_and_user_keys"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add performance-critical indexes for frequently queried columns."""

    # Users table indexes
    op.create_index("ix_users_email", "users", ["email"], unique=False, if_not_exists=True)
    op.create_index(
        "ix_users_created_at", "users", ["created_at"], unique=False, if_not_exists=True
    )

    # Chatbots table indexes
    op.create_index(
        "ix_chatbots_instructor_email",
        "chatbots",
        ["instructor_email"],
        unique=False,
        if_not_exists=True,
    )
    # share_token index exists (unique constraint), skip
    op.create_index(
        "ix_chatbots_is_published",
        "chatbots",
        ["is_published"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_chatbots_created_at",
        "chatbots",
        ["created_at"],
        unique=False,
        if_not_exists=True,
    )

    # Conversations table indexes
    op.create_index(
        "ix_conversations_chatbot_id",
        "conversations",
        ["chatbot_id"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_conversations_session_id",
        "conversations",
        ["session_id"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_conversations_thread_id",
        "conversations",
        ["thread_id"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_conversations_last_activity",
        "conversations",
        ["last_activity"],
        unique=False,
        if_not_exists=True,
    )

    # Messages table indexes
    op.create_index(
        "ix_messages_conversation_id",
        "messages",
        ["conversation_id"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_messages_created_at",
        "messages",
        ["created_at"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index("ix_messages_role", "messages", ["role"], unique=False, if_not_exists=True)

    # Composite index for conversation message queries
    op.create_index(
        "ix_messages_conversation_created",
        "messages",
        ["conversation_id", "created_at"],
        unique=False,
        if_not_exists=True,
    )

    # User API Keys table indexes
    op.create_index(
        "ix_user_api_keys_user_id",
        "user_api_keys",
        ["user_id"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_user_api_keys_provider",
        "user_api_keys",
        ["provider"],
        unique=False,
        if_not_exists=True,
    )

    # Chatbot Files table indexes
    op.create_index(
        "ix_chatbot_files_chatbot_id",
        "chatbot_files",
        ["chatbot_id"],
        unique=False,
        if_not_exists=True,
    )

    # Chatbot URLs table indexes
    op.create_index(
        "ix_chatbot_urls_chatbot_id",
        "chatbot_urls",
        ["chatbot_id"],
        unique=False,
        if_not_exists=True,
    )
    op.create_index(
        "ix_chatbot_urls_status",
        "chatbot_urls",
        ["status"],
        unique=False,
        if_not_exists=True,
    )


def downgrade() -> None:
    """Remove performance indexes."""

    # Drop all indexes in reverse order
    op.drop_index("ix_chatbot_urls_status", "chatbot_urls")
    op.drop_index("ix_chatbot_urls_chatbot_id", "chatbot_urls")
    op.drop_index("ix_chatbot_files_chatbot_id", "chatbot_files")
    op.drop_index("ix_user_api_keys_provider", "user_api_keys")
    op.drop_index("ix_user_api_keys_user_id", "user_api_keys")
    op.drop_index("ix_messages_conversation_created", "messages")
    op.drop_index("ix_messages_role", "messages")
    op.drop_index("ix_messages_created_at", "messages")
    op.drop_index("ix_messages_conversation_id", "messages")
    op.drop_index("ix_conversations_last_activity", "conversations")
    op.drop_index("ix_conversations_thread_id", "conversations")
    op.drop_index("ix_conversations_session_id", "conversations")
    op.drop_index("ix_conversations_chatbot_id", "conversations")
    op.drop_index("ix_chatbots_created_at", "chatbots")
    op.drop_index("ix_chatbots_is_published", "chatbots")
    op.drop_index("ix_chatbots_share_token", "chatbots")
    op.drop_index("ix_chatbots_instructor_email", "chatbots")
    op.drop_index("ix_users_created_at", "users")
    op.drop_index("ix_users_email", "users")

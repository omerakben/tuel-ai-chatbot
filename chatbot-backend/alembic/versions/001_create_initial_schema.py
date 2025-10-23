"""Create initial schema with all base tables

Revision ID: 001_create_initial_schema
Revises:
Create Date: 2025-07-29 18:00:00.000000

"""

import sqlalchemy as sa

from alembic import op


# revision identifiers, used by Alembic.
revision = "001_create_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create chatbots table
    op.create_table(
        "chatbots",
        sa.Column("id", sa.CHAR(36), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("instructor_email", sa.String(255), nullable=False),
        sa.Column("course_id", sa.String(100), nullable=True),
        sa.Column("department", sa.String(100), nullable=True),
        # Configuration
        sa.Column("temperature", sa.Float(), default=0.7),
        sa.Column("max_tokens", sa.Integer(), default=500),
        sa.Column("tone", sa.String(50), default="professional"),
        sa.Column("citation_style", sa.String(20), default="APA"),
        sa.Column("custom_instructions", sa.Text(), nullable=True),
        sa.Column("enable_web_search", sa.Boolean(), default=False),
        sa.Column("enable_code_interpreter", sa.Boolean(), default=False),
        # OpenAI resources
        sa.Column("vector_store_id", sa.String(255), nullable=True),
        sa.Column("assistant_id", sa.String(255), nullable=True),
        # Status and metadata
        sa.Column("is_published", sa.Boolean(), default=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("published_at", sa.DateTime(), nullable=True),
    )

    # Create chatbot_files table
    op.create_table(
        "chatbot_files",
        sa.Column("id", sa.CHAR(36), primary_key=True),
        sa.Column(
            "chatbot_id", sa.CHAR(36), sa.ForeignKey("chatbots.id"), nullable=False
        ),
        sa.Column("file_name", sa.String(255), nullable=False),
        sa.Column("file_type", sa.String(50), nullable=False),
        sa.Column("file_size", sa.BigInteger(), nullable=False),
        sa.Column("openai_file_id", sa.String(255), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(), nullable=False),
        sa.Column("file_metadata", sa.JSON(), nullable=True),
    )

    # Create chatbot_urls table
    op.create_table(
        "chatbot_urls",
        sa.Column("id", sa.CHAR(36), primary_key=True),
        sa.Column(
            "chatbot_id", sa.CHAR(36), sa.ForeignKey("chatbots.id"), nullable=False
        ),
        sa.Column("url", sa.String(1000), nullable=False),
        sa.Column("status", sa.String(20), default="pending"),
        sa.Column("last_crawled", sa.DateTime(), nullable=True),
        sa.Column("added_at", sa.DateTime(), nullable=False),
        sa.Column("url_metadata", sa.JSON(), nullable=True),
    )

    # Create conversations table
    op.create_table(
        "conversations",
        sa.Column("id", sa.CHAR(36), primary_key=True),
        sa.Column(
            "chatbot_id", sa.CHAR(36), sa.ForeignKey("chatbots.id"), nullable=False
        ),
        sa.Column("title", sa.String(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )

    # Create messages table
    op.create_table(
        "messages",
        sa.Column("id", sa.CHAR(36), primary_key=True),
        sa.Column(
            "conversation_id",
            sa.CHAR(36),
            sa.ForeignKey("conversations.id"),
            nullable=False,
        ),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("sources", sa.JSON(), nullable=True),
        sa.Column("response_time_ms", sa.Integer(), nullable=True),
        sa.Column("rating", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("messages")
    op.drop_table("conversations")
    op.drop_table("chatbot_urls")
    op.drop_table("chatbot_files")
    op.drop_table("chatbots")

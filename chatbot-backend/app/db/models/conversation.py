import uuid
from datetime import UTC, datetime

from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.types import CHAR, TypeDecorator

from app.db.base import Base


class GUID(TypeDecorator):
    """SQLite-compatible GUID type.

    Stores UUIDs as CHAR(36) strings.
    """

    impl = CHAR
    cache_ok = True

    def load_dialect_impl(self, dialect):
        return dialect.type_descriptor(CHAR(36))

    def process_bind_param(self, value, dialect):  # noqa: ARG002
        if value is None:
            return value
        return str(value)

    def process_result_value(self, value, dialect):  # noqa: ARG002
        return value


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    chatbot_id = Column(GUID(), ForeignKey("chatbots.id"), nullable=False)
    session_id = Column(String(255), nullable=True)  # Session identifier for frontend
    thread_id = Column(String(255), nullable=True)  # OpenAI thread ID
    title = Column(String, nullable=True)
    message_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC))
    started_at = Column(
        DateTime, default=lambda: datetime.now(UTC)
    )  # Alias for created_at
    last_activity = Column(DateTime, default=lambda: datetime.now(UTC))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
    )

    # Relationship
    chatbot = relationship("Chatbot", back_populates="conversations")
    messages = relationship(
        "Message", back_populates="conversation", cascade="all, delete-orphan"
    )


class Message(Base):
    __tablename__ = "messages"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    conversation_id = Column(GUID(), ForeignKey("conversations.id"), nullable=False)

    # Message content
    role = Column(String(20), nullable=False)  # user, assistant
    content = Column(Text, nullable=False)

    # Response metadata (for assistant messages)
    sources = Column(JSON)  # Source citations
    response_time_ms = Column(Integer)

    # Feedback
    rating = Column(Integer)  # 1 (thumbs up) or -1 (thumbs down)

    # Timestamps
    created_at = Column(DateTime, default=lambda: datetime.now(UTC))

    # Relationships
    conversation = relationship("Conversation", back_populates="messages")

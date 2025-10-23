import uuid
from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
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
        if value is None:
            return value
        if not isinstance(value, uuid.UUID):
            return uuid.UUID(value)
        return value


class Chatbot(Base):
    __tablename__ = "chatbots"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    instructor_email = Column(String(255), nullable=False)
    course_id = Column(String(100))
    department = Column(String(100))

    # Configuration
    ai_provider = Column(String(20), nullable=False, default="openai")
    model = Column(String(100))
    temperature = Column(Float, default=0.7)
    max_tokens = Column(Integer, default=500)
    tone = Column(String(50), default="professional")
    citation_style = Column(String(20), default="APA")
    custom_instructions = Column(Text)
    enable_web_search = Column(Boolean, default=False)
    web_search_provider = Column(String(20), default="openai")  # openai, firecrawl
    enable_code_interpreter = Column(Boolean, default=False)

    # OpenAI resources
    vector_store_id = Column(String(255))
    assistant_id = Column(String(255))

    # Status and metadata
    is_published = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
    )
    published_at = Column(DateTime)

    # Sharing
    share_token = Column(
        String(100), unique=True, nullable=True
    )  # Unique token for sharing

    # Relationships
    files = relationship(
        "ChatbotFile", back_populates="chatbot", cascade="all, delete-orphan"
    )
    urls = relationship(
        "ChatbotURL", back_populates="chatbot", cascade="all, delete-orphan"
    )
    conversations = relationship(
        "Conversation", back_populates="chatbot", cascade="all, delete-orphan"
    )


class ChatbotFile(Base):
    __tablename__ = "chatbot_files"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    chatbot_id = Column(GUID(), ForeignKey("chatbots.id"), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)
    file_size = Column(BigInteger, nullable=False)

    # OpenAI file reference
    openai_file_id = Column(String(255), nullable=False)

    # Metadata
    uploaded_at = Column(DateTime, default=lambda: datetime.now(UTC))
    file_metadata = Column(JSON)

    # Relationships
    chatbot = relationship("Chatbot", back_populates="files")


class ChatbotURL(Base):
    __tablename__ = "chatbot_urls"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    chatbot_id = Column(GUID(), ForeignKey("chatbots.id"), nullable=False)
    url = Column(String(1000), nullable=False)
    status = Column(String(20), default="pending")  # pending, crawled, failed
    last_crawled = Column(DateTime)

    # Metadata
    added_at = Column(DateTime, default=lambda: datetime.now(UTC))
    url_metadata = Column(JSON)

    # Relationships
    chatbot = relationship("Chatbot", back_populates="urls")

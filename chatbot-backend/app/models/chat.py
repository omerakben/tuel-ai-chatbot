from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


# Chat request/response models
class ChatMessage(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: str | None = None


class ChatSource(BaseModel):
    file_name: str
    quote: str | None = None


class ChatResponse(BaseModel):
    response: str
    sources: list[ChatSource] = []
    thread_id: str
    session_id: str
    message_id: UUID | None = None


class MessageFeedback(BaseModel):
    message_id: UUID
    rating: int = Field(..., ge=-1, le=1)  # -1 (thumbs down), 1 (thumbs up)


# Conversation history models
class MessageHistory(BaseModel):
    id: UUID
    role: str
    content: str
    sources: list[ChatSource] | None = None
    rating: int | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationHistory(BaseModel):
    conversation_id: UUID | None
    session_id: str
    messages: list[MessageHistory]
    started_at: datetime | None
    message_count: int


# Streaming response models (for future WebSocket implementation)
class StreamingChatResponse(BaseModel):
    type: str = Field(..., pattern="^(content|sources|done|error)$")
    content: str | None = None
    sources: list[ChatSource] | None = None
    error: str | None = None

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# Request/Response models
class ChatbotBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    instructor_email: EmailStr
    course_id: str | None = Field(None, max_length=100)
    department: str | None = Field(None, max_length=100)
    ai_provider: str = Field("openai", pattern="^(openai|gemini|openrouter)$")
    model: str | None = Field(None, max_length=100)
    temperature: float = Field(0.7, ge=0, le=1)
    max_tokens: int = Field(500, ge=50, le=2000)
    tone: str = Field(
        "professional", pattern="^(professional|friendly|concise|detailed)$"
    )
    citation_style: str = Field("APA", pattern="^(APA|MLA|Chicago|Harvard)$")
    custom_instructions: str | None = None
    enable_web_search: bool = False
    web_search_provider: str = Field("openai", pattern="^(openai|firecrawl|all)$")
    enable_code_interpreter: bool = False


class ChatbotCreate(ChatbotBase):
    pass


class ChatbotUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None
    instructor_email: EmailStr | None = None
    course_id: str | None = Field(None, max_length=100)
    department: str | None = Field(None, max_length=100)
    ai_provider: str | None = Field(None, pattern="^(openai|gemini|openrouter)$")
    model: str | None = Field(None, max_length=100)
    temperature: float | None = Field(None, ge=0, le=1)
    max_tokens: int | None = Field(None, ge=50, le=2000)
    tone: str | None = Field(None, pattern="^(professional|friendly|concise|detailed)$")
    citation_style: str | None = Field(None, pattern="^(APA|MLA|Chicago|Harvard)$")
    custom_instructions: str | None = None
    enable_web_search: bool | None = None
    web_search_provider: str | None = Field(None, pattern="^(openai|firecrawl|all)$")
    enable_code_interpreter: bool | None = None


class ChatbotInDB(ChatbotBase):
    id: UUID
    is_published: bool
    vector_store_id: str | None
    assistant_id: str | None
    created_at: datetime
    updated_at: datetime
    published_at: datetime | None
    share_token: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ChatbotResponse(ChatbotInDB):
    conversation_count: int | None = 0


class ChatbotList(BaseModel):
    chatbots: list[ChatbotResponse]
    total: int


# File models
class FileInfo(BaseModel):
    id: UUID
    file_name: str
    file_type: str
    file_size: int
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FileList(BaseModel):
    files: list[FileInfo]
    total: int


# URL models
class URLCreate(BaseModel):
    url: str = Field(..., max_length=1000)


class URLInfo(BaseModel):
    id: UUID
    url: str
    status: str
    last_crawled: datetime | None
    added_at: datetime

    model_config = ConfigDict(from_attributes=True)


class URLList(BaseModel):
    urls: list[URLInfo]
    total: int

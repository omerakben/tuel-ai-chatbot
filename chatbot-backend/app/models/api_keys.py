"""Pydantic models for BYOK (Bring Your Own Key) management."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


ProviderLiteral = Literal["openai", "openrouter", "gemini"]


class APIKeyBase(BaseModel):
    provider: ProviderLiteral = Field(..., description="Target AI provider")


class APIKeyCreate(APIKeyBase):
    api_key: str = Field(..., min_length=1, description="Raw API key supplied by user")


class APIKeyDelete(APIKeyBase):
    pass


class APIKeyInfo(APIKeyBase):
    id: str | None = None
    created_at: datetime
    last_used_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)

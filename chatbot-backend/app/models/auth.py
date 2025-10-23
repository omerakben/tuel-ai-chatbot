"""Authentication models for access control."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class AccessToken(BaseModel):
    """Access token model for authentication."""

    token: str
    token_type: Literal["instructor", "share"]
    chatbot_id: str | None = None  # For share tokens
    instructor_email: str | None = None  # For instructor tokens
    expires_at: datetime | None = None
    is_admin: bool | None = False  # Admin flag for special privileges


class ShareAccessRequest(BaseModel):
    """Request model for obtaining share access."""

    share_token: str


class OAuthLoginRequest(BaseModel):
    """Request model for OAuth-based login."""

    provider: Literal["github", "google"]
    email: str
    name: str
    avatar_url: str | None = None
    provider_id: str


class TokenResponse(BaseModel):
    """Response model for token endpoints."""

    access_token: str
    token_type: str
    chatbot_id: str | None = None
    chatbot_name: str | None = None
    expires_in: int | None = None

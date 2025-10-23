"""Core authentication utilities and dependencies."""

from datetime import UTC, datetime, timedelta
from typing import Annotated

import structlog
from fastapi import Depends, Header, HTTPException, Query, status
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models.chatbot import Chatbot
from app.db.session import get_db
from app.models.auth import AccessToken


logger = structlog.get_logger()

# Use settings SECRET_KEY or fallback
SECRET_KEY = (
    getattr(settings, "SECRET_KEY", None) or "your-secret-key-here-change-in-production"
)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours for share tokens
INSTRUCTOR_TOKEN_EXPIRE_DAYS = 7  # 7 days for instructor tokens


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    """Create a JWT access token."""
    to_encode = data.copy()
    now = datetime.now(UTC)
    expire = now + expires_delta if expires_delta else now + timedelta(hours=24)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token."""
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as e:
        logger.error("JWT decode error", error=str(e))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_access(
    authorization: str | None = Header(None),
    share_access_token: str | None = Query(None, alias="accessToken"),
) -> AccessToken | None:
    """Check for access token in order.

    1. Authorization header (for instructors)
    2. Query parameter (for share access).
    """
    token = None

    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
    elif share_access_token:
        token = share_access_token

    if not token:
        return None

    try:
        payload = decode_access_token(token)
        access = AccessToken(
            token=token,
            token_type=payload.get("type"),
            chatbot_id=payload.get("chatbot_id"),
            instructor_email=payload.get("instructor_email"),
            expires_at=datetime.fromtimestamp(payload.get("exp", 0), tz=UTC),
        )
        # Add admin flag if present
        if hasattr(AccessToken, "__annotations__"):
            access.is_admin = payload.get("is_admin", False)
        return access
    except HTTPException:
        return None


async def require_instructor_access(
    access: Annotated[AccessToken | None, Depends(get_current_access)],
) -> AccessToken:
    """Dependency for instructor-only endpoints."""
    if not access or access.token_type != "instructor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Instructor access required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return access


async def get_chatbot_access(
    chatbot_id: str,
    access: Annotated[AccessToken | None, Depends(get_current_access)],
    db: Session = Depends(get_db),
) -> tuple[AccessToken, bool]:
    """Verify access to a specific chatbot.

    Returns (access_token, is_read_only).
    """
    if not access:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Share token - verify it's for this chatbot
    if access.token_type == "share":
        if access.chatbot_id != chatbot_id:
            logger.warning(
                "Share token access denied",
                requested_chatbot=chatbot_id,
                token_chatbot=access.chatbot_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied to this chatbot",
            )
        return access, True  # Read-only

    # Instructor token - verify ownership
    if access.token_type == "instructor":
        chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
        if not chatbot:
            raise HTTPException(status_code=404, detail="Chatbot not found")

        # Check if admin or owner
        is_admin = getattr(access, "is_admin", False)
        if is_admin:
            logger.info(
                "Admin accessing chatbot",
                admin_email=access.instructor_email,
                chatbot_id=chatbot_id,
            )
            return access, False  # Full access for admin

        # Regular instructor - must own the chatbot
        if chatbot.instructor_email != access.instructor_email:
            logger.warning(
                "Instructor access denied",
                instructor_email=access.instructor_email,
                chatbot_owner=chatbot.instructor_email,
                chatbot_id=chatbot_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have access to this chatbot",
            )

        return access, False  # Full access for owner

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid access token type"
    )


async def get_chatbot_access_token(
    chatbot_id: str,
    access: Annotated[AccessToken | None, Depends(get_current_access)],
    db: Session = Depends(get_db),
) -> AccessToken | None:
    """Get access token for chatbot.

    Returns None for unauthenticated access to published chatbots.
    This is a wrapper around get_chatbot_access that returns just the access token.
    """
    if not access:
        # Return None for unauthenticated access
        # The endpoint will check if the chatbot is published
        return None

    # If we have an access token, verify it
    access_token, _ = await get_chatbot_access(chatbot_id, access, db)
    return access_token

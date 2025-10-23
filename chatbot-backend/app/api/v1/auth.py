"""Authentication API endpoints."""

from datetime import timedelta

import structlog
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    INSTRUCTOR_TOKEN_EXPIRE_DAYS,
    create_access_token,
)
from app.core.config import settings
from app.db.models.chatbot import Chatbot
from app.db.session import get_db
from app.models.auth import OAuthLoginRequest, ShareAccessRequest, TokenResponse


router = APIRouter()
logger = structlog.get_logger()


@router.post("/share/access", response_model=TokenResponse)
async def get_share_access(request: ShareAccessRequest, db: Session = Depends(get_db)):
    """Exchange a share token for a temporary access token.

    This provides read-only access to a specific chatbot.
    """
    # Find chatbot by share token
    chatbot = (
        db.query(Chatbot).filter(Chatbot.share_token == request.share_token).first()
    )

    if not chatbot:
        logger.warning("Invalid share token attempted", share_token=request.share_token)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Invalid share link"
        )

    if not chatbot.is_published:
        logger.warning(
            "Unpublished chatbot share access attempted",
            chatbot_id=str(chatbot.id),
            share_token=request.share_token,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This chatbot is no longer available",
        )

    # Create limited access token for this specific chatbot only
    access_token = create_access_token(
        data={"type": "share", "chatbot_id": str(chatbot.id)},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    logger.info(
        "Share access token created",
        chatbot_id=str(chatbot.id),
        chatbot_name=chatbot.name,
    )

    return TokenResponse(
        access_token=access_token,
        token_type="share",
        chatbot_id=str(chatbot.id),
        chatbot_name=chatbot.name,
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # Convert to seconds
    )


@router.post("/oauth-login", response_model=TokenResponse)
async def oauth_login(request: OAuthLoginRequest):
    """OAuth login endpoint for GitHub and Google sign-in.

    Validates the user's email domain and creates instructor tokens.
    """
    allowed_domains = settings.OAUTH_ALLOWED_DOMAINS or ["tuel.ai"]
    email_domain = request.email.split("@")[-1].lower() if "@" in request.email else ""

    if "*" not in allowed_domains and email_domain not in allowed_domains:
        logger.warning(
            "OAuth login attempt from unapproved domain",
            email=request.email,
            provider=request.provider,
            allowed_domains=allowed_domains,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OAuth access restricted to approved domains",
        )

    # Check for admin privileges
    is_admin = request.email == settings.ADMIN_EMAIL

    # Create instructor access token
    access_token = create_access_token(
        data={
            "type": "instructor",
            "instructor_email": request.email,
            "is_admin": is_admin,
        },
        expires_delta=timedelta(days=INSTRUCTOR_TOKEN_EXPIRE_DAYS),
    )

    logger.info(
        "OAuth login successful",
        email=request.email,
        provider=request.provider,
        is_admin=is_admin,
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=INSTRUCTOR_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
    )

"""API endpoints for managing user-provided API keys (BYOK)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

import structlog
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import require_instructor_access
from app.core.crypto import maybe_encrypt_secret
from app.db.models.user import User, UserAPIKey
from app.db.session import get_db
from app.models.api_keys import APIKeyCreate, APIKeyInfo


if TYPE_CHECKING:
    from sqlalchemy.orm import Session

    from app.models.auth import AccessToken


logger = structlog.get_logger()

router = APIRouter()


@router.get("/", response_model=list[APIKeyInfo])
async def list_api_keys(
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """List stored BYOK entries for the current instructor."""
    user = _get_or_create_user(db, access)
    api_keys = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == user.id)
        .order_by(UserAPIKey.created_at.desc())
        .all()
    )

    logger.debug("Fetched user API keys", user_id=str(user.id), count=len(api_keys))
    return [
        APIKeyInfo(
            id=str(api_key.id),
            provider=api_key.provider,
            created_at=api_key.created_at,
            last_used_at=api_key.last_used_at,
        )
        for api_key in api_keys
    ]


@router.post("/", response_model=APIKeyInfo, status_code=status.HTTP_201_CREATED)
async def upsert_api_key(
    payload: APIKeyCreate,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Create or update a BYOK entry for the instructor."""
    user = _get_or_create_user(db, access)

    encrypted = maybe_encrypt_secret(payload.api_key)

    api_key = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == user.id, UserAPIKey.provider == payload.provider)
        .first()
    )

    if api_key:
        api_key.key_encrypted = encrypted
        logger.info(
            "Updated BYOK entry",
            user_id=str(user.id),
            provider=payload.provider,
        )
    else:
        api_key = UserAPIKey(
            user_id=user.id,
            provider=payload.provider,
            key_encrypted=encrypted,
        )
        db.add(api_key)
        logger.info(
            "Created BYOK entry",
            user_id=str(user.id),
            provider=payload.provider,
        )

    db.commit()
    db.refresh(api_key)

    return APIKeyInfo(
        id=str(api_key.id),
        provider=api_key.provider,
        created_at=api_key.created_at,
        last_used_at=api_key.last_used_at,
    )


@router.delete("/{provider}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_api_key(
    provider: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Delete a BYOK entry for the given provider."""
    provider = provider.lower()
    if provider not in {"openai", "gemini", "openrouter"}:
        raise HTTPException(status_code=400, detail="Unsupported provider")

    user = _get_or_create_user(db, access)

    deleted = (
        db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == user.id, UserAPIKey.provider == provider)
        .delete()
    )
    db.commit()

    if deleted:
        logger.info("Deleted BYOK entry", user_id=str(user.id), provider=provider)
    else:
        logger.debug("No BYOK entry to delete", user_id=str(user.id), provider=provider)


def _get_or_create_user(db: Session, access: AccessToken) -> User:
    user = db.query(User).filter(User.email == access.instructor_email).first()
    if user:
        return user

    now = datetime.now(UTC)
    user = User(
        email=access.instructor_email,
        name=getattr(access, "instructor_name", None),
        role="instructor",
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    logger.info("Created user record for BYOK", user_id=str(user.id))
    return user

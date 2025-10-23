"""Factory helpers for selecting the correct AI provider for a chatbot."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

import structlog

from app.core.config import settings
from app.core.crypto import decrypt_secret
from app.db.models.user import User, UserAPIKey
from app.services.ai_providers.openai_provider import OpenAIProvider


if TYPE_CHECKING:
    from sqlalchemy.orm import Session

    from app.db.models.chatbot import Chatbot
    from app.services.ai_providers.base import BaseAIProvider


logger = structlog.get_logger()


@dataclass(slots=True)
class ProviderSelectionContext:
    chatbot: Chatbot
    db: Session
    request_email: str | None = None


def get_ai_provider(context: ProviderSelectionContext) -> BaseAIProvider:
    """Resolve the AI provider instance for the supplied chatbot."""
    provider_name = (
        context.chatbot.ai_provider or settings.AI_DEFAULT_PROVIDER
    ).lower()
    model = _resolve_model(provider_name, context.chatbot)

    if provider_name == "openai":
        return OpenAIProvider(model=model)

    if provider_name == "gemini":
        from app.services.ai_providers.gemini_provider import (
            GeminiProvider,  # local import to avoid optional dependency cost
        )

        api_key = (
            _resolve_api_key(context, provider="gemini") or settings.GEMINI_API_KEY
        )
        if not api_key:
            raise ValueError(
                "Gemini provider selected but GEMINI_API_KEY not configured"
            )
        return GeminiProvider(model=model, api_key=api_key)

    if provider_name == "openrouter":
        from app.services.ai_providers.openrouter_provider import OpenRouterProvider

        api_key = (
            _resolve_api_key(context, provider="openrouter")
            or settings.OPENROUTER_API_KEY
        )
        if not api_key:
            raise ValueError("OpenRouter provider selected but no API key configured")
        return OpenRouterProvider(model=model, api_key=api_key)

    raise ValueError(f"Unsupported AI provider '{provider_name}'")


def _resolve_model(provider_name: str, chatbot: Chatbot) -> str:
    if chatbot.model:
        return chatbot.model

    if provider_name == "openai":
        return settings.OPENAI_MODEL

    if provider_name == "gemini":
        return "gemini-2.5-flash"

    if provider_name == "openrouter":
        return settings.OPENAI_MODEL

    return settings.OPENAI_MODEL


def _resolve_api_key(context: ProviderSelectionContext, provider: str) -> str | None:
    if not context.request_email:
        return None

    user = context.db.query(User).filter(User.email == context.request_email).first()
    if not user:
        return None

    api_key_row = (
        context.db.query(UserAPIKey)
        .filter(UserAPIKey.user_id == user.id, UserAPIKey.provider == provider)
        .first()
    )

    if not api_key_row:
        return None

    decrypted = decrypt_secret(api_key_row.key_encrypted, tolerate_plaintext=True)
    logger.debug(
        "Resolved BYOK entry",
        provider=provider,
        user_id=str(user.id),
        last_used_at=api_key_row.last_used_at,
        encrypted=(decrypted != api_key_row.key_encrypted),
    )
    return decrypted

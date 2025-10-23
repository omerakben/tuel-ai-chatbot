"""Lightweight in-memory cache for chatbot configuration lookups."""

from __future__ import annotations

import threading
import time
from types import SimpleNamespace
from typing import TYPE_CHECKING

from app.db.models.chatbot import Chatbot


if TYPE_CHECKING:
    from sqlalchemy.orm import Session


_CACHE_TTL_SECONDS = 30.0
_cache: dict[str, tuple[float, SimpleNamespace]] = {}
_lock = threading.Lock()


def _serialize_chatbot(chatbot: Chatbot) -> SimpleNamespace:
    """Capture the fields required by the chat runtime."""
    return SimpleNamespace(
        id=chatbot.id,
        name=chatbot.name,
        description=chatbot.description,
        instructor_email=chatbot.instructor_email,
        ai_provider=chatbot.ai_provider,
        model=chatbot.model,
        temperature=chatbot.temperature,
        tone=chatbot.tone,
        custom_instructions=chatbot.custom_instructions,
        citation_style=chatbot.citation_style,
        vector_store_id=chatbot.vector_store_id,
        enable_web_search=chatbot.enable_web_search,
        web_search_provider=chatbot.web_search_provider,
        enable_code_interpreter=chatbot.enable_code_interpreter,
        is_published=chatbot.is_published,
        updated_at=chatbot.updated_at,
        response_length=getattr(chatbot, "response_length", "moderate"),
    )


def get_chatbot_cached(db: Session, chatbot_id: str) -> SimpleNamespace | None:
    now = time.monotonic()
    with _lock:
        entry = _cache.get(chatbot_id)
        if entry and entry[0] > now:
            return entry[1]

    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        return None

    snapshot = _serialize_chatbot(chatbot)
    with _lock:
        _cache[chatbot_id] = (now + _CACHE_TTL_SECONDS, snapshot)
    return snapshot


def invalidate_chatbot_cache(chatbot_id: str | None = None) -> None:
    with _lock:
        if chatbot_id is None:
            _cache.clear()
        else:
            _cache.pop(chatbot_id, None)

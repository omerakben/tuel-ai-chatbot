import json
import time
import uuid
from collections.abc import AsyncGenerator, Iterator
from dataclasses import dataclass
from typing import Any

import structlog
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.auth import get_chatbot_access_token, require_instructor_access
from app.core.chatbot_cache import get_chatbot_cached
from app.core.config import settings
from app.core.limiter import limiter
from app.db.models.conversation import Conversation, Message
from app.db.session import get_db
from app.models.auth import AccessToken
from app.models.chat import (
    ChatMessage,
    ChatResponse,
    ConversationHistory,
    MessageFeedback,
)
from app.services.ai_providers.base import ProviderMessage, ProviderStreamChunk
from app.services.ai_providers.factory import ProviderSelectionContext, get_ai_provider


CHAT_RATE_LIMIT = (
    f"{settings.RATE_LIMIT_PER_MINUTE}/minute;{settings.RATE_LIMIT_PER_HOUR}/hour"
)

router = APIRouter()
logger = structlog.get_logger()


@router.post("/{chatbot_id}", response_model=ChatResponse)
@limiter.limit(CHAT_RATE_LIMIT)
async def send_message(
    chatbot_id: str,
    message_data: ChatMessage,
    request: Request,
    access: AccessToken | None = Depends(get_chatbot_access_token),
    db: Session = Depends(get_db),
) -> ChatResponse:
    """Send a message to the chatbot and get a provider-backed response."""
    start_time = time.time()

    chatbot = _get_chatbot_or_404(db, chatbot_id)
    _ensure_chat_access(chatbot, access)
    _ = request  # ensure request is evaluated for SlowAPI compatibility

    session_id = message_data.session_id or str(uuid.uuid4())
    conversation = _get_or_create_conversation(db, chatbot_id, session_id)

    provider_context = ProviderSelectionContext(
        chatbot=chatbot,
        db=db,
        request_email=_resolve_request_email(access),
    )

    try:
        provider = get_ai_provider(provider_context)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    tool_config = _build_tool_payload(provider.name, chatbot)
    if provider.name == "openai" and not tool_config.vector_store_ids:
        raise HTTPException(
            status_code=500,
            detail="Chatbot vector store not initialized",
        )

    messages = [ProviderMessage(role="user", content=message_data.message)]
    chatbot_config = _serialize_chatbot_config(chatbot)

    try:
        provider_result = await provider.generate(
            messages,
            tools=tool_config.as_dict(),
            chatbot_config=chatbot_config,
        )
    except Exception as exc:  # pragma: no cover - surfaced to API caller
        logger.exception("Provider failed to generate response", provider=provider.name)
        raise HTTPException(
            status_code=500, detail="Failed to generate response"
        ) from exc

    response_text = provider_result.text
    sources = _normalize_sources(provider_result.sources)

    response_time_ms = int((time.time() - start_time) * 1000)

    user_message = Message(
        conversation_id=conversation.id,
        role="user",
        content=message_data.message,
    )
    db.add(user_message)

    assistant_message = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=response_text,
        sources=sources,
        response_time_ms=response_time_ms,
    )
    db.add(assistant_message)

    conversation.message_count = (conversation.message_count or 0) + 2
    conversation.last_activity = user_message.created_at

    db.commit()
    db.refresh(assistant_message)

    logger.info(
        "Chat message processed",
        chatbot_id=chatbot_id,
        session_id=session_id,
        response_time_ms=response_time_ms,
        provider=provider.name,
    )

    return ChatResponse(
        response=response_text,
        sources=sources,
        thread_id=str(conversation.thread_id) if conversation.thread_id else session_id,
        session_id=session_id,
        message_id=str(assistant_message.id),
    )


@router.post("/{chatbot_id}/stream")
@limiter.limit(CHAT_RATE_LIMIT)
async def send_message_stream(
    chatbot_id: str,
    message_data: ChatMessage,
    request: Request,
    access: AccessToken | None = Depends(get_chatbot_access_token),
    db: Session = Depends(get_db),
):
    """Send a message and stream the provider response."""
    logger.info(
        "Streaming endpoint called",
        chatbot_id=chatbot_id,
        message_preview=message_data.message[:50],
    )
    start_time = time.time()

    chatbot = _get_chatbot_or_404(db, chatbot_id)
    _ensure_chat_access(chatbot, access)

    session_id = message_data.session_id or str(uuid.uuid4())
    conversation = _get_or_create_conversation(db, chatbot_id, session_id)

    provider_context = ProviderSelectionContext(
        chatbot=chatbot,
        db=db,
        request_email=_resolve_request_email(access),
    )

    try:
        provider = get_ai_provider(provider_context)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    tool_config = _build_tool_payload(provider.name, chatbot)
    if provider.name == "openai" and not tool_config.vector_store_ids:
        raise HTTPException(
            status_code=500,
            detail="Chatbot vector store not initialized",
        )

    messages = [ProviderMessage(role="user", content=message_data.message)]
    chatbot_config = _serialize_chatbot_config(chatbot)

    async def event_stream() -> AsyncGenerator[str, None]:
        response_parts: list[str] = []
        sources: list[dict] = []
        client_disconnected = False
        try:
            streaming = True
            try:
                async for chunk in provider.stream(
                    messages,
                    tools=tool_config.as_dict(),
                    chatbot_config=chatbot_config,
                ):
                    if await request.is_disconnected():
                        client_disconnected = True
                        logger.info(
                            "Client disconnected from SSE stream",
                            chatbot_id=chatbot_id,
                            session_id=session_id,
                        )
                        break
                    payload = _stream_chunk_to_payload(chunk)
                    if chunk.type == "content" and chunk.content:
                        response_parts.append(chunk.content)
                    if chunk.sources:
                        sources = _normalize_sources(chunk.sources)
                    if isinstance(payload.get("response"), str):
                        response_parts = [payload["response"]]
                    if isinstance(payload.get("sources"), list):
                        sources = _normalize_sources(payload["sources"])
                    yield _format_sse(payload)
            except NotImplementedError:
                streaming = False
            except Exception:
                logger.exception(
                    "Provider streaming failed; falling back to buffered response",
                    provider=provider.name,
                )
                streaming = False

            if client_disconnected:
                return

            if not streaming:
                if await request.is_disconnected():
                    logger.info(
                        "Client disconnected before buffered response sent",
                        chatbot_id=chatbot_id,
                        session_id=session_id,
                    )
                    return
                result = await provider.generate(
                    messages,
                    tools=tool_config.as_dict(),
                    chatbot_config=chatbot_config,
                )
                response_parts.append(result.text)
                sources = _normalize_sources(result.sources)
                for chunk_text in _chunk_text_for_sse(result.text):
                    yield _format_sse({"type": "content", "content": chunk_text})
                if sources:
                    yield _format_sse({"type": "sources", "sources": sources})
                yield _format_sse({"type": "done"})
        finally:
            _persist_stream_result(
                db,
                conversation,
                message_data.message,
                "".join(response_parts),
                sources,
                start_time,
            )

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "Content-Encoding": "none",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/{chatbot_id}/history", response_model=ConversationHistory)
async def get_conversation_history(
    chatbot_id: str,
    session_id: str = Query(alias="sessionId"),
    access: AccessToken | None = Depends(get_chatbot_access_token),
    db: Session = Depends(get_db),
):
    chatbot = _get_chatbot_or_404(db, chatbot_id)
    _ensure_chat_access(chatbot, access)

    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.chatbot_id == chatbot_id,
            Conversation.session_id == session_id,
        )
        .first()
    )

    if not conversation:
        return ConversationHistory(
            conversation_id=None,
            session_id=session_id,
            messages=[],
            started_at=None,
            message_count=0,
        )

    messages = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at)
        .all()
    )

    def _normalize_sources(raw_sources):
        if not raw_sources:
            return None

        normalized = []
        for source in raw_sources:
            if isinstance(source, dict):
                file_name = (
                    source.get("file_name")
                    or source.get("title")
                    or source.get("file_id")
                    or "Unknown source"
                )
                quote = (
                    source.get("quote") or source.get("text") or source.get("snippet")
                )
                normalized.append({"file_name": file_name, "quote": quote})
            elif isinstance(source, str):
                normalized.append({"file_name": source, "quote": None})

        return normalized or None

    message_history = [
        {
            "id": message.id,
            "role": message.role,
            "content": message.content,
            "sources": _normalize_sources(message.sources),
            "rating": message.rating,
            "created_at": message.created_at,
        }
        for message in messages
    ]

    return ConversationHistory(
        conversation_id=conversation.id,
        session_id=session_id,
        messages=message_history,
        started_at=conversation.started_at,
        message_count=conversation.message_count,
    )


@router.post("/{chatbot_id}/feedback")
async def submit_feedback(
    chatbot_id: str,
    feedback: MessageFeedback,
    db: Session = Depends(get_db),
    access: AccessToken = Depends(require_instructor_access),  # noqa: ARG001
):
    message = (
        db.query(Message)
        .join(Conversation)
        .filter(
            Message.id == feedback.message_id,
            Message.role == "assistant",
            Conversation.chatbot_id == chatbot_id,
        )
        .first()
    )

    if not message:
        raise HTTPException(status_code=404, detail="Message not found")

    message.rating = feedback.rating
    db.commit()

    logger.info(
        "Feedback submitted",
        message_id=str(feedback.message_id),
        rating=feedback.rating,
    )

    return {"message": "Feedback submitted successfully"}


@router.delete("/{chatbot_id}/history")
async def delete_conversation_history(
    chatbot_id: str,
    session_id: str = Query(alias="sessionId"),
    db: Session = Depends(get_db),
):
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.chatbot_id == chatbot_id,
            Conversation.session_id == session_id,
        )
        .first()
    )

    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    db.delete(conversation)
    db.commit()

    logger.info(
        "Conversation history deleted",
        chatbot_id=chatbot_id,
        session_id=session_id,
        conversation_id=str(conversation.id),
    )

    return {
        "message": "Conversation history deleted successfully",
        "session_id": session_id,
    }


def _get_chatbot_or_404(db: Session, chatbot_id: str) -> Any:
    chatbot = get_chatbot_cached(db, chatbot_id)
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")
    return chatbot


def _ensure_chat_access(chatbot: Any, access: AccessToken | None) -> None:
    if access:
        if access.token_type == "share":
            if str(chatbot.id) != access.chatbot_id:
                raise HTTPException(status_code=403, detail="Access denied")
            if not chatbot.is_published:
                raise HTTPException(
                    status_code=403,
                    detail="This chatbot is no longer available",
                )
        elif access.token_type == "instructor":
            if (
                not access.is_admin
                and chatbot.instructor_email != access.instructor_email
            ):
                raise HTTPException(status_code=403, detail="Access denied")
    elif not chatbot.is_published:
        raise HTTPException(status_code=403, detail="Chatbot is not published")


def _get_or_create_conversation(
    db: Session, chatbot_id: str, session_id: str
) -> Conversation:
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.chatbot_id == chatbot_id,
            Conversation.session_id == session_id,
        )
        .first()
    )

    if conversation:
        return conversation

    conversation = Conversation(chatbot_id=chatbot_id, session_id=session_id)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return conversation


def _resolve_request_email(access: AccessToken | None) -> str | None:
    if not access:
        return None
    if access.token_type == "instructor":
        return access.instructor_email
    return None


def _serialize_chatbot_config(chatbot: Any) -> dict:
    return {
        "id": str(chatbot.id),
        "name": chatbot.name,
        "model": chatbot.model or settings.OPENAI_MODEL,
        "temperature": chatbot.temperature,
        "tone": chatbot.tone,
        "response_length": getattr(chatbot, "response_length", "moderate"),
        "citation_style": chatbot.citation_style,
        "custom_instructions": chatbot.custom_instructions,
        "enable_code_interpreter": getattr(chatbot, "enable_code_interpreter", False),
    }


@dataclass(slots=True)
class ToolPayload:
    vector_store_ids: list[str] | None
    enable_web_search: bool
    web_search_provider: str
    enable_code_interpreter: bool

    def as_dict(self) -> dict:
        payload: dict = {}
        if self.vector_store_ids:
            payload["vector_store_ids"] = self.vector_store_ids
        if self.enable_web_search:
            payload["enable_web_search"] = True
            payload["web_search_provider"] = self.web_search_provider
        if self.enable_code_interpreter:
            payload["enable_code_interpreter"] = True
        return payload


def _build_tool_payload(provider_name: str, chatbot: Any) -> ToolPayload:
    vector_store_ids: list[str] | None = None
    enable_web_search = False
    web_search_provider = getattr(chatbot, "web_search_provider", "openai")
    enable_code_interpreter = bool(getattr(chatbot, "enable_code_interpreter", False))

    if provider_name == "openai":
        if chatbot.vector_store_id:
            vector_store_ids = [chatbot.vector_store_id]
        enable_web_search = bool(getattr(chatbot, "enable_web_search", False))

    return ToolPayload(
        vector_store_ids=vector_store_ids,
        enable_web_search=enable_web_search,
        web_search_provider=web_search_provider,
        enable_code_interpreter=enable_code_interpreter,
    )


def _normalize_sources(raw_sources: list[dict] | None) -> list[dict]:
    if not raw_sources:
        return []
    normalized: list[dict] = []
    for source in raw_sources:
        if isinstance(source, dict):
            normalized.append(source)
    return normalized


def _stream_chunk_to_payload(chunk: ProviderStreamChunk) -> dict:
    payload = {"type": chunk.type}
    if chunk.content is not None:
        payload["content"] = chunk.content
    if chunk.sources:
        payload["sources"] = chunk.sources
    if chunk.metadata:
        payload.update(chunk.metadata)
    return payload


def _format_sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


def _chunk_text_for_sse(text: str, max_words: int = 40) -> Iterator[str]:
    if not text:
        return
    words = text.split()
    if not words:
        yield text
        return

    chunk: list[str] = []
    for word in words:
        chunk.append(word)
        if len(chunk) >= max_words:
            yield " ".join(chunk)
            chunk = []
    if chunk:
        yield " ".join(chunk)


def _persist_stream_result(
    db: Session,
    conversation: Conversation,
    user_content: str,
    assistant_content: str,
    sources: list[dict],
    start_time: float,
) -> None:
    response_time_ms = int((time.time() - start_time) * 1000)

    user_message = Message(
        conversation_id=conversation.id,
        role="user",
        content=user_content,
    )
    db.add(user_message)

    assistant_message = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=assistant_content,
        sources=sources,
        response_time_ms=response_time_ms,
    )
    db.add(assistant_message)

    conversation.message_count = (conversation.message_count or 0) + 2
    conversation.last_activity = user_message.created_at

    db.commit()

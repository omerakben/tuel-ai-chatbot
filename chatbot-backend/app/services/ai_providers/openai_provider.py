"""OpenAI provider implementation built on top of existing service utilities."""

from __future__ import annotations

import asyncio
import threading
from typing import TYPE_CHECKING, Any

import structlog

from app.core.config import settings
from app.models.chat import ChatSource
from app.services.ai_providers.base import (
    BaseAIProvider,
    ProviderMessage,
    ProviderResult,
    ProviderStreamChunk,
)
from app.services.openai_service import OpenAIService


if TYPE_CHECKING:
    from collections.abc import AsyncIterator


logger = structlog.get_logger()


class OpenAIProvider(BaseAIProvider):
    """Provider leveraging the OpenAI Responses API with existing tooling support."""

    name = "openai"

    def __init__(
        self,
        model: str | None = None,
        *,
        default_temperature: float = 0.7,
        service: OpenAIService | None = None,
    ) -> None:
        super().__init__(
            model or settings.OPENAI_MODEL, default_temperature=default_temperature
        )
        self._service = service or OpenAIService()

    async def generate(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,
        chatbot_config: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> ProviderResult:
        if not messages:
            raise ValueError("OpenAIProvider.generate requires at least one message")

        config = self._merge_chatbot_config(chatbot_config, kwargs)
        tool_config = _normalize_tool_config(tools)

        user_message = _extract_last_user_message(messages)
        if not user_message:
            raise ValueError("Unable to determine user message for OpenAI provider")

        config["enable_code_interpreter"] = tool_config.enable_code_interpreter

        response = await self._service.process_with_responses_api(
            input_text=user_message.content,
            chatbot_config=config,
            vector_store_ids=tool_config.vector_store_ids,
            enable_web_search=tool_config.enable_web_search,
            web_search_provider=tool_config.web_search_provider,
        )

        text = response.get("output_text") or response.get("response") or ""
        sources = response.get("sources") or []
        metadata = {
            key: response.get(key)
            for key in (
                "api_used",
                "response_id",
                "previous_response_id",
                "function_calls",
            )
            if key in response
        }

        return ProviderResult(
            text=text,
            sources=_normalize_sources(sources),
            metadata=metadata,
            raw_response=response,
        )

    async def stream(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,
        chatbot_config: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> AsyncIterator[ProviderStreamChunk]:
        if not messages:
            raise ValueError("OpenAIProvider.stream requires at least one message")

        config = self._merge_chatbot_config(chatbot_config, kwargs)
        tool_config = _normalize_tool_config(tools)
        user_message = _extract_last_user_message(messages)
        if not user_message:
            raise ValueError("Unable to determine user message for OpenAI provider")

        config["enable_code_interpreter"] = tool_config.enable_code_interpreter

        sync_stream = self._service.process_with_responses_api_streaming(
            input_text=user_message.content,
            chatbot_config=config,
            vector_store_ids=tool_config.vector_store_ids,
            enable_web_search=tool_config.enable_web_search,
            web_search_provider=tool_config.web_search_provider,
        )

        queue: asyncio.Queue[Any] = asyncio.Queue()
        sentinel = object()

        def _worker() -> None:
            try:
                for chunk in sync_stream:
                    asyncio.run_coroutine_threadsafe(queue.put(chunk), loop)
            except Exception as exc:  # pragma: no cover - surfaced through queue
                asyncio.run_coroutine_threadsafe(queue.put(exc), loop)
            finally:
                asyncio.run_coroutine_threadsafe(queue.put(sentinel), loop)

        loop = asyncio.get_running_loop()
        threading.Thread(target=_worker, daemon=True).start()

        while True:
            item = await queue.get()
            if item is sentinel:
                break
            if isinstance(item, Exception):
                raise item

            yield _map_stream_chunk(item)

    def _merge_chatbot_config(
        self, chatbot_config: dict[str, Any] | None, extra: dict[str, Any]
    ) -> dict[str, Any]:
        config: dict[str, Any] = {
            "model": self.model,
            "temperature": extra.get("temperature", self.default_temperature),
        }
        if chatbot_config:
            config.update(chatbot_config)
        # Ensure model and temperature are set even when provided config overrides
        config.setdefault("model", self.model)
        config.setdefault("temperature", self.default_temperature)
        return config


def _extract_last_user_message(
    messages: list[ProviderMessage],
) -> ProviderMessage | None:
    for message in reversed(messages):
        if message.role == "user":
            return message
    return messages[-1] if messages else None


def _normalize_sources(raw_sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for source in raw_sources:
        if isinstance(source, dict):
            normalized.append(source)
        elif isinstance(source, ChatSource):
            normalized.append(source.model_dump())
    return normalized


def _map_stream_chunk(payload: dict[str, Any]) -> ProviderStreamChunk:
    chunk_type = payload.get("type", "content")
    return ProviderStreamChunk(
        type=chunk_type,
        content=payload.get("content"),
        sources=payload.get("sources"),
        metadata={
            key: value
            for key, value in payload.items()
            if key not in {"type", "content", "sources"}
        },
    )


class _ToolConfig:
    __slots__ = (
        "enable_code_interpreter",
        "enable_web_search",
        "vector_store_ids",
        "web_search_provider",
    )

    def __init__(
        self,
        *,
        vector_store_ids: list[str] | None = None,
        enable_web_search: bool = False,
        web_search_provider: str = "openai",
        enable_code_interpreter: bool = False,
    ) -> None:
        self.vector_store_ids = vector_store_ids
        self.enable_web_search = enable_web_search
        self.web_search_provider = web_search_provider
        self.enable_code_interpreter = enable_code_interpreter


def _normalize_tool_config(tools: dict[str, Any] | None) -> _ToolConfig:
    if not tools:
        return _ToolConfig()

    return _ToolConfig(
        vector_store_ids=tools.get("vector_store_ids"),
        enable_web_search=tools.get("enable_web_search", False),
        web_search_provider=tools.get("web_search_provider", "openai"),
        enable_code_interpreter=tools.get("enable_code_interpreter", False),
    )

"""OpenRouter provider implementation leveraging the async OpenAI SDK."""

from __future__ import annotations

from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import structlog
from openai import AsyncOpenAI

from app.core.config import settings
from app.core.http_clients import get_async_http_client
from app.services.ai_providers.base import (
    BaseAIProvider,
    ProviderMessage,
    ProviderResult,
    ProviderStreamChunk,
)


if TYPE_CHECKING:
    from collections.abc import AsyncIterator


logger = structlog.get_logger()


class OpenRouterProvider(BaseAIProvider):
    name = "openrouter"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        default_temperature: float = 0.7,
    ) -> None:
        super().__init__(model, default_temperature=default_temperature)
        self._api_key = api_key
        self._client: AsyncOpenAI | SimpleNamespace | None = SimpleNamespace(
            api_key=api_key
        )

    async def _get_client(self) -> AsyncOpenAI:
        if isinstance(self._client, AsyncOpenAI):
            return self._client

        http_client = await get_async_http_client(
            "openrouter", base_url="https://openrouter.ai/api/v1"
        )
        client = AsyncOpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=self._api_key,
            max_retries=2,
            http_client=http_client,
        )
        self._client = client
        return client

    async def generate(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,  # noqa: ARG002
        **kwargs: Any,
    ) -> ProviderResult:
        if not messages:
            raise ValueError(
                "OpenRouterProvider.generate requires at least one message"
            )

        client = await self._get_client()
        payload: list[dict[str, str]] = [
            {"role": message.role, "content": message.content} for message in messages
        ]
        temperature = kwargs.get("temperature", self.default_temperature)

        response = await client.chat.completions.create(
            model=self.model,
            messages=payload,  # type: ignore[arg-type]
            temperature=temperature,
            extra_headers=_attribution_headers(),
        )

        choice = response.choices[0]
        text = getattr(choice.message, "content", "")
        return ProviderResult(
            text=text,
            metadata={
                "usage": getattr(response, "usage", None),
                "id": getattr(response, "id", None),
            },
            raw_response=response,
            sources=[],
        )

    async def stream(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,  # noqa: ARG002
        **kwargs: Any,
    ) -> AsyncIterator[ProviderStreamChunk]:
        if not messages:
            raise ValueError("OpenRouterProvider.stream requires at least one message")

        client = await self._get_client()
        payload: list[dict[str, str]] = [
            {"role": message.role, "content": message.content} for message in messages
        ]
        temperature = kwargs.get("temperature", self.default_temperature)

        stream = await client.chat.completions.create(
            model=self.model,
            messages=payload,  # type: ignore[arg-type]
            temperature=temperature,
            stream=True,
            extra_headers=_attribution_headers(),
        )

        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield ProviderStreamChunk(type="text", content=delta.content)


def _attribution_headers() -> dict[str, str]:
    referer = settings.TUEL_DOMAIN or "https://tuel.ai"
    if not referer.startswith("http"):
        referer = f"https://{referer}"
    return {"HTTP-Referer": referer, "X-Title": settings.APP_NAME}


def _map_openrouter_stream(chunk: Any) -> ProviderStreamChunk:
    delta = getattr(chunk.choices[0], "delta", None)
    content = getattr(delta, "content", None) if delta else None
    finish_reason = getattr(chunk.choices[0], "finish_reason", None)
    chunk_type = "done" if finish_reason else "content"
    return ProviderStreamChunk(
        type=chunk_type,
        content=content,
    )

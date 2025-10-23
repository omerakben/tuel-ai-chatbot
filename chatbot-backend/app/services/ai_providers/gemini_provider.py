"""Gemini provider implementation using google-genai."""

from __future__ import annotations

import asyncio
from typing import Any

import structlog
from google import genai

from app.services.ai_providers.base import (
    BaseAIProvider,
    ProviderMessage,
    ProviderResult,
)


logger = structlog.get_logger()


class GeminiProvider(BaseAIProvider):
    name = "gemini"

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "gemini-2.5-flash",
        default_temperature: float = 0.7,
    ) -> None:
        super().__init__(model, default_temperature=default_temperature)
        self._client = genai.Client(api_key=api_key)

    async def generate(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,  # noqa: ARG002
        **kwargs: Any,  # noqa: ARG002
    ) -> ProviderResult:
        if not messages:
            raise ValueError("GeminiProvider.generate requires at least one message")

        prompt = "\n".join(f"{m.role}: {m.content}" for m in messages)

        def _invoke() -> Any:
            return self._client.models.generate_content(
                model=self.model,
                contents=prompt,
            )

        response = await asyncio.to_thread(_invoke)

        text = _extract_text(response)
        return ProviderResult(text=text, raw_response=response, sources=[])


def _extract_text(response: Any) -> str:
    if not response:
        return ""

    for attr in ("text", "output_text", "candidates"):
        if hasattr(response, attr):
            value = getattr(response, attr)
            if isinstance(value, str):
                return value
            if isinstance(value, list):
                pieces = []
                for candidate in value:
                    if hasattr(candidate, "text") and candidate.text:
                        pieces.append(candidate.text)
                    elif isinstance(candidate, str):
                        pieces.append(candidate)
                if pieces:
                    return "\n".join(pieces)

    logger.warning(
        "Unable to extract text from Gemini response",
        response_type=type(response).__name__,
    )
    return ""

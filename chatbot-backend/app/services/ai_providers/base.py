"""Shared interfaces and dataclasses for AI provider integrations."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any


if TYPE_CHECKING:
    from collections.abc import AsyncIterator


@dataclass(slots=True)
class ProviderMessage:
    """Normalized chat message passed to providers."""

    role: str
    content: str


@dataclass(slots=True)
class ProviderResult:
    """Standardized result returned from provider invocations."""

    text: str
    sources: list[dict[str, Any]] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)
    raw_response: Any | None = None


@dataclass(slots=True)
class ProviderStreamChunk:
    """Chunk of streamed content from a provider."""

    type: str
    content: str | None = None
    sources: list[dict[str, Any]] | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


class BaseAIProvider(ABC):
    """Abstract base class that all AI providers must implement."""

    name: str

    def __init__(self, model: str, *, default_temperature: float = 0.7) -> None:
        self.model = model
        self.default_temperature = default_temperature

    @abstractmethod
    async def generate(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> ProviderResult:
        """Generate a full response for the provided conversation."""

    async def stream(
        self,
        messages: list[ProviderMessage],
        *,
        tools: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> AsyncIterator[ProviderStreamChunk]:
        """Stream response chunks. Providers can override when supported."""
        raise NotImplementedError(f"Streaming not implemented for {self.name}")

"""Shared HTTP client utilities for outbound provider calls."""

from __future__ import annotations

import asyncio

import httpx


_DEFAULT_TIMEOUT = httpx.Timeout(30.0, connect=10.0)
_DEFAULT_LIMITS = httpx.Limits(max_connections=20, max_keepalive_connections=10)

_sync_clients: dict[str, httpx.Client] = {}
_async_clients: dict[str, httpx.AsyncClient] = {}
_lock = asyncio.Lock()


def _create_sync_client(
    base_url: str | None = None, headers: dict | None = None
) -> httpx.Client:
    return httpx.Client(
        base_url=base_url,
        headers=headers,
        http2=True,
        timeout=_DEFAULT_TIMEOUT,
        limits=_DEFAULT_LIMITS,
    )


def _create_async_client(
    base_url: str | None = None, headers: dict | None = None
) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        base_url=base_url,
        headers=headers,
        http2=True,
        timeout=_DEFAULT_TIMEOUT,
        limits=_DEFAULT_LIMITS,
    )


async def get_async_http_client(
    name: str, *, base_url: str | None = None, headers: dict | None = None
) -> httpx.AsyncClient:
    """Return a shared AsyncClient; create it lazily on first use."""
    async with _lock:
        client = _async_clients.get(name)
        if client is None:
            _async_clients[name] = _create_async_client(
                base_url=base_url, headers=headers
            )
            client = _async_clients[name]
        return client


def get_sync_http_client(
    name: str, *, base_url: str | None = None, headers: dict | None = None
) -> httpx.Client:
    """Return a shared synchronous HTTP client."""
    client = _sync_clients.get(name)
    if client is None:
        _sync_clients[name] = _create_sync_client(base_url=base_url, headers=headers)
        client = _sync_clients[name]
    return client


async def shutdown_http_clients() -> None:
    """Close all shared HTTP clients (called during application shutdown)."""
    async with _lock:
        for client in _async_clients.values():
            await client.aclose()
        _async_clients.clear()

    for client in _sync_clients.values():
        client.close()
    _sync_clients.clear()

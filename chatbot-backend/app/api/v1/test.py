"""Test endpoint for OpenTelemetry metrics verification."""

import asyncio
import time

from fastapi import APIRouter

from app.core.telemetry import record_ai_request, record_token_usage


router = APIRouter()


@router.get("/test-metrics")
async def test_metrics():
    """Test endpoint to verify OpenTelemetry custom metrics are working."""
    # Simulate an AI request with timing
    start_time = time.time()

    # Simulate some work
    await asyncio.sleep(0.1)  # 100ms simulated request

    duration = time.time() - start_time

    # Record test metrics
    record_ai_request(
        provider="openai", model="gpt-3.5-turbo", duration=duration, success=True
    )

    record_token_usage(
        provider="openai", model="gpt-3.5-turbo", prompt_tokens=50, completion_tokens=25
    )

    return {
        "message": "Test metrics recorded",
        "provider": "openai",
        "model": "gpt-3.5-turbo",
        "duration": duration,
        "prompt_tokens": 50,
        "completion_tokens": 25,
        "metrics_recorded": True,
    }

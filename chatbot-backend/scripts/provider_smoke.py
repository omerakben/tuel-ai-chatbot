#!/usr/bin/env python3
"""
Smoke test script for AI providers in Tuel AI Chatbot Builder.
This script validates that all configured AI providers can be reached and respond correctly.
"""

import asyncio
import sys
from pathlib import Path


# Add the project root to the Python path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.core.config import settings
from app.services.ai_providers.base import ProviderMessage
from app.services.ai_providers.openai_provider import OpenAIProvider


async def test_openai_provider():
    """Test OpenAI provider connectivity and basic functionality."""
    if not settings.OPENAI_API_KEY:
        print("❌ OpenAI: API key not configured")
        return False

    try:
        provider = OpenAIProvider(model=settings.OPENAI_MODEL)

        # Test simple message
        messages = [
            ProviderMessage(
                role="user",
                content="Test message for OpenAI API connectivity check. Respond with 'OK' if you can see this.",
            )
        ]

        result = await provider.generate(messages, temperature=0.1)

        if result and result.text and len(result.text) > 0:
            print("✅ OpenAI: Provider working correctly")
            print(f"   Response: {result.text[:100]}...")
            return True
        print("❌ OpenAI: Provider returned empty response")
        return False

    except ImportError as e:
        print(f"❌ OpenAI: Import error - {e!s}")
        return False
    except Exception as e:
        print(f"❌ OpenAI: Provider failed - {e!s}")
        return False


async def test_gemini_provider():
    """Test Gemini provider connectivity and basic functionality."""
    if not settings.GEMINI_API_KEY:
        print("⚠️  Gemini: API key not configured (optional)")
        return True  # Not configured is OK

    try:
        from app.services.ai_providers.gemini_provider import GeminiProvider

        provider = GeminiProvider(
            model="gemini-2.5-flash", api_key=settings.GEMINI_API_KEY
        )

        # Test simple message
        messages = [
            ProviderMessage(
                role="user",
                content="Test message for Gemini API connectivity check. Respond with 'OK' if you can see this.",
            )
        ]

        result = await provider.generate(messages, temperature=0.1)

        if result and result.text and len(result.text) > 0:
            print("✅ Gemini: Provider working correctly")
            print(f"   Response: {result.text[:100]}...")
            return True
        print("❌ Gemini: Provider returned empty response")
        return False

    except ImportError as e:
        print(f"⚠️  Gemini: Import error (optional dependency) - {e!s}")
        return True  # Optional dependency
    except Exception as e:
        print(f"❌ Gemini: Provider failed - {e!s}")
        return False


async def test_openrouter_provider():
    """Test OpenRouter provider connectivity and basic functionality."""
    if not settings.OPENROUTER_API_KEY:
        print("⚠️  OpenRouter: API key not configured (optional)")
        return True  # Not configured is OK

    try:
        from app.services.ai_providers.openrouter_provider import OpenRouterProvider

        provider = OpenRouterProvider(
            model="openai/gpt-3.5-turbo", api_key=settings.OPENROUTER_API_KEY
        )

        # Test simple message
        messages = [
            ProviderMessage(
                role="user",
                content="Test message for OpenRouter API connectivity check. Respond with 'OK' if you can see this.",
            )
        ]

        result = await provider.generate(messages, temperature=0.1)

        if result and result.text and len(result.text) > 0:
            print("✅ OpenRouter: Provider working correctly")
            print(f"   Response: {result.text[:100]}...")
            return True
        print("❌ OpenRouter: Provider returned empty response")
        return False

    except ImportError as e:
        print(f"⚠️  OpenRouter: Import error (optional dependency) - {e!s}")
        return True  # Optional dependency
    except Exception as e:
        print(f"❌ OpenRouter: Provider failed - {e!s}")
        return False


async def run_smoke_tests():
    """Run all provider smoke tests."""
    print("🔥 Running AI Provider Smoke Tests...")
    print("=" * 50)

    results = []

    # Test all providers
    results.append(await test_openai_provider())
    results.append(await test_gemini_provider())
    results.append(await test_openrouter_provider())

    print("=" * 50)

    # Summary
    passed = sum(results)
    total = len(results)

    if passed == total:
        print(f"✅ All provider tests passed ({passed}/{total})")
        return True
    print(f"❌ Some provider tests failed ({passed}/{total})")
    return False


async def test_basic_configuration():
    """Test basic system configuration."""
    print("🔧 Testing Basic Configuration...")
    print("-" * 30)

    issues = []

    # Check essential settings
    if not settings.SECRET_KEY or settings.SECRET_KEY == "your-secret-key-here":
        issues.append("SECRET_KEY is not configured or using default value")
    else:
        print("✅ SECRET_KEY: Configured")

    if not settings.OPENAI_API_KEY:
        issues.append("OPENAI_API_KEY is not configured")
    else:
        print("✅ OPENAI_API_KEY: Configured")

    # Check CORS configuration
    if settings.BACKEND_CORS_ORIGINS:
        print(f"✅ CORS Origins: {', '.join(settings.BACKEND_CORS_ORIGINS)}")
    else:
        issues.append("BACKEND_CORS_ORIGINS is empty")

    # Check default AI provider
    print(f"✅ Default AI Provider: {settings.AI_DEFAULT_PROVIDER}")
    print(f"✅ Default OpenAI Model: {settings.OPENAI_MODEL}")

    if issues:
        print("\n⚠️  Configuration Issues:")
        for issue in issues:
            print(f"   - {issue}")
        return False
    print("\n✅ All basic configuration checks passed")
    return True


def main():
    """Main smoke test entry point."""
    print("Tuel AI Chatbot Builder - Provider Smoke Tests")
    print("=" * 50)

    # Run async tests
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    try:
        # Test basic configuration first
        config_ok = loop.run_until_complete(test_basic_configuration())

        print()  # Blank line

        # Run provider connectivity tests
        providers_ok = loop.run_until_complete(run_smoke_tests())

        if config_ok and providers_ok:
            print("\n🎉 All smoke tests passed! System ready for production.")
            sys.exit(0)
        else:
            print("\n💥 Some smoke tests failed. Please check configuration.")
            sys.exit(1)

    finally:
        loop.close()


if __name__ == "__main__":
    main()

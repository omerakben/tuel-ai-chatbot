import types
import uuid

import pytest
from cryptography.fernet import Fernet

from app.core import crypto
from app.core.config import settings as app_settings
from app.db.models.user import User, UserAPIKey
from app.services.ai_providers.factory import (
    ProviderSelectionContext,
    get_ai_provider,
)
from app.services.ai_providers.openai_provider import OpenAIProvider
from app.services.ai_providers.openrouter_provider import OpenRouterProvider


class _FakeQuery:
    def __init__(self, result):
        self._result = result

    def filter(self, *args, **kwargs):  # pragma: no cover - simple passthrough
        return self

    def first(self):
        return self._result


class _FakeDB:
    def __init__(self, *, user=None, api_key=None):
        self._user = user
        self._api_key = api_key

    def query(self, model):
        if model is User:
            return _FakeQuery(self._user)
        if model is UserAPIKey:
            return _FakeQuery(self._api_key)
        raise AssertionError(f"Unexpected query for {model}")


@pytest.fixture(autouse=True)
def _reset_crypto(monkeypatch):
    # Ensure crypto cache is cleared between tests
    crypto.reset_crypto_cache()
    yield
    crypto.reset_crypto_cache()


def _chatbot(**kwargs):
    defaults = {
        "ai_provider": "openai",
        "model": None,
        "vector_store_id": "vs_123",
        "enable_web_search": False,
        "web_search_provider": "openai",
        "enable_code_interpreter": False,
    }
    defaults.update(kwargs)
    return types.SimpleNamespace(**defaults)


def test_get_ai_provider_defaults_to_openai():
    chatbot = _chatbot(ai_provider="openai", model=None)
    db = _FakeDB()
    context = ProviderSelectionContext(chatbot=chatbot, db=db)

    provider = get_ai_provider(context)

    assert isinstance(provider, OpenAIProvider)
    assert provider.model == app_settings.OPENAI_MODEL


def test_get_ai_provider_openrouter_prefers_user_key(monkeypatch):
    key = Fernet.generate_key().decode()
    monkeypatch.setattr(crypto.settings, "ENCRYPTION_KEY", key)

    plaintext = "user-openrouter-key"
    encrypted = crypto.encrypt_secret(plaintext)

    user = types.SimpleNamespace(id=uuid.uuid4())
    user_api_key = types.SimpleNamespace(
        user_id=user.id,
        provider="openrouter",
        key_encrypted=encrypted,
        last_used_at=None,
    )

    db = _FakeDB(user=user, api_key=user_api_key)
    chatbot = _chatbot(ai_provider="openrouter", model="openrouter/test-model")
    context = ProviderSelectionContext(
        chatbot=chatbot,
        db=db,
        request_email="owner@example.com",
    )

    provider = get_ai_provider(context)

    assert isinstance(provider, OpenRouterProvider)
    assert provider._client.api_key == plaintext
    assert provider.model == "openrouter/test-model"

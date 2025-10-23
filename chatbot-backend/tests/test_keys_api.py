from __future__ import annotations

import uuid

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core import crypto
from app.core.auth import create_access_token
from app.core.config import settings
from app.db import models as _models  # noqa: F401  # Ensure models are registered
from app.db.base import Base
from app.db.session import get_db
from app.main import app


def _auth_header(email: str) -> dict[str, str]:
    token = create_access_token({"type": "instructor", "instructor_email": email})
    return {"Authorization": f"Bearer {token}"}


def test_provider_keys_crud_lifecycle(monkeypatch):
    # Configure encryption key for the test run
    key = Fernet.generate_key().decode()
    monkeypatch.setattr(settings, "ENCRYPTION_KEY", key)
    crypto.reset_crypto_cache()

    # Use in-memory database for isolation
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session_local = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    from sqlalchemy import inspect

    inspector = inspect(engine)
    assert "users" in inspector.get_table_names()

    def override_get_db():
        db = testing_session_local()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    headers = _auth_header("instructor@test.com")

    try:
        # Create BYOK entry
        create_resp = client.post(
            "/api/v1/keys/",
            json={"provider": "openrouter", "api_key": "test-secret"},
            headers=headers,
        )
        assert create_resp.status_code == 201
        body = create_resp.json()
        assert body["provider"] == "openrouter"
        assert uuid.UUID(body["id"])  # valid UUID

        # List entries
        list_resp = client.get("/api/v1/keys/", headers=headers)
        assert list_resp.status_code == 200
        items = list_resp.json()
        assert len(items) == 1
        assert items[0]["provider"] == "openrouter"

        # Delete entry
        delete_resp = client.delete("/api/v1/keys/openrouter", headers=headers)
        assert delete_resp.status_code == 204

        list_after = client.get("/api/v1/keys/", headers=headers)
        assert list_after.status_code == 200
        assert list_after.json() == []
    finally:
        app.dependency_overrides.pop(get_db, None)
        crypto.reset_crypto_cache()

"""Utilities for encrypting and decrypting sensitive secrets (BYOK)."""

from __future__ import annotations

import logging
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


logger = logging.getLogger(__name__)


class EncryptionKeyMissingError(RuntimeError):
    """Raised when the required ENCRYPTION_KEY setting is not configured."""


class SecretDecryptionError(RuntimeError):
    """Raised when a secret cannot be decrypted using the configured key."""


@lru_cache
def _cached_fernet() -> Fernet:
    key = settings.ENCRYPTION_KEY
    if not key:
        raise EncryptionKeyMissingError(
            "ENCRYPTION_KEY environment variable is not set"
        )
    try:
        return Fernet(key.encode() if isinstance(key, str) else key)
    except ValueError as exc:
        raise EncryptionKeyMissingError(
            "ENCRYPTION_KEY must be a urlsafe base64-encoded 32-byte key"
        ) from exc


def reset_crypto_cache() -> None:
    """Reset cached Fernet instance (useful for tests when settings change)."""
    _cached_fernet.cache_clear()


def encrypt_secret(secret: str) -> str:
    """Encrypt a secret using Fernet.

    Returns the encrypted token (base64 encoded string). If no encryption key is
    configured this function raises ``EncryptionKeyMissing``.
    """
    if secret is None:
        raise ValueError("Secret must not be None")

    fernet = _cached_fernet()
    return fernet.encrypt(secret.encode()).decode()


def decrypt_secret(token: str, *, tolerate_plaintext: bool = True) -> str:
    """Decrypt a secret previously encrypted with ``encrypt_secret``.

    When ``tolerate_plaintext`` is True the function will return the original token
    if decryption fails (useful for backward compatibility during migrations).
    """
    if token is None:
        return ""

    try:
        fernet = _cached_fernet()
    except EncryptionKeyMissingError:
        if tolerate_plaintext:
            logger.debug("ENCRYPTION_KEY missing - returning BYOK token as plaintext")
            return token
        raise

    try:
        return fernet.decrypt(token.encode()).decode()
    except InvalidToken as exc:
        if tolerate_plaintext:
            logger.warning(
                "Failed to decrypt BYOK token; treating value as plaintext",
                exc_info=exc,
            )
            return token
        raise SecretDecryptionError("Failed to decrypt BYOK token") from exc


def maybe_encrypt_secret(secret: str) -> str:
    """Encrypt secret when possible, otherwise return plaintext."""
    try:
        return encrypt_secret(secret)
    except EncryptionKeyMissingError:
        logger.debug("ENCRYPTION_KEY missing - storing BYOK token as plaintext")
        return secret

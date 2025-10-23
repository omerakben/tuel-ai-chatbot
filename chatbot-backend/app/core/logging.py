"""Logging utilities for the application."""


def filter_secrets(_logger, _method_name, event_dict):
    """Filter sensitive information from log events."""
    # List of field names that may contain sensitive data
    sensitive_fields = {
        "password",
        "passwd",
        "token",
        "key",
        "secret",
        "api_key",
        "authorization",
        "auth",
        "credentials",
        "client_secret",
        "openai_key",
        "gemini_key",
        "encryption_key",
        "jwt_secret",
        "share_token",
        "access_token",
        "refresh_token",
        "session_id",
    }

    # Filter sensitive data from event_dict keys
    for key in list(event_dict.keys()):
        if any(sensitive in key.lower() for sensitive in sensitive_fields):
            event_dict[key] = "[FILTERED]"

    return event_dict

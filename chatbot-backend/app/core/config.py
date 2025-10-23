import os
import warnings
from typing import ClassVar

from dotenv import load_dotenv


load_dotenv()


class Settings:
    # Application
    APP_NAME: str = "Tuel AI Chatbot Builder"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "true").lower() == "true"

    # API
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY") or ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 1 week

    def __post_init__(self) -> None:
        """Validate critical configuration on startup."""
        is_production = self.ENVIRONMENT == "production"

        # Critical: SECRET_KEY must be set and strong in production
        if not self.SECRET_KEY or self.SECRET_KEY == "your-secret-key-here":
            if is_production:
                raise ValueError("SECRET_KEY must be set in production environment")

            warnings.warn(
                "Using weak SECRET_KEY in development - generate secure key for production",
                UserWarning,
                stacklevel=2,
            )

        # Validate SECRET_KEY strength in production
        if is_production and len(self.SECRET_KEY) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters in production")

    # CORS
    BACKEND_CORS_ORIGINS: ClassVar[list[str]] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
        if origin
    ]

    # OpenAI
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_ORG_ID: str = os.getenv("OPENAI_ORG_ID", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    OPENAI_FALLBACK_MODEL: str = os.getenv("OPENAI_FALLBACK_MODEL", "gpt-3.5-turbo")
    AI_DEFAULT_PROVIDER: str = os.getenv("AI_DEFAULT_PROVIDER", "openai")
    OPENROUTER_API_KEY: str = os.getenv("OPENROUTER_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    ENCRYPTION_KEY: str = os.getenv("ENCRYPTION_KEY", "")

    # OAuth domain allowlist (comma-separated)
    OAUTH_ALLOWED_DOMAINS: ClassVar[list[str]] = [
        domain.strip().lower()
        for domain in os.getenv(
            "OAUTH_ALLOWED_DOMAINS",
            "tuel.ai,techcoreai.com,gmail.com,github.com",
        ).split(",")
        if domain.strip()
    ]

    # Firecrawl
    FIRECRAWL_API_KEY: str = os.getenv("FIRECRAWL_API_KEY", "")

    # OpenTelemetry
    OTEL_EXPORTER_OTLP_ENDPOINT: str = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "")
    OTEL_SERVICE_NAME: str = os.getenv("OTEL_SERVICE_NAME", "tuel-ai-chatbot-builder")
    OTEL_ENABLED: bool = os.getenv("OTEL_ENABLED", "false").lower() == "true"

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./tuel_ai.db")
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379")

    # File Upload
    MAX_FILE_SIZE: int = int(os.getenv("MAX_FILE_SIZE", "10485760"))  # 10MB
    ALLOWED_FILE_TYPES: list[str] = os.getenv(
        "ALLOWED_FILE_TYPES", "pdf,docx,txt,md"
    ).split(",")
    MAX_FILES_PER_CHATBOT: int = int(os.getenv("MAX_FILES_PER_CHATBOT", "100"))
    UPLOAD_DIR: str = "uploads"

    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = int(os.getenv("RATE_LIMIT_PER_MINUTE", "30"))
    RATE_LIMIT_PER_HOUR: int = int(os.getenv("RATE_LIMIT_PER_HOUR", "200"))

    # Authentication
    ADMIN_EMAIL: str = os.getenv("ADMIN_EMAIL", "admin@tuel.ai")
    ADMIN_PASSWORD: str = os.getenv(
        "ADMIN_PASSWORD", "changeme"
    )  # MUST be changed in production

    # Tuel AI Brand Configuration
    TUEL_DOMAIN: str = os.getenv("TUEL_DOMAIN", "tuel.ai")
    TUEL_PRIMARY_COLOR: str = os.getenv("TUEL_PRIMARY_COLOR", "#1a365d")
    TUEL_SECONDARY_COLOR: str = os.getenv("TUEL_SECONDARY_COLOR", "#3182ce")


settings = Settings()
# Validate configuration on module import
settings.__post_init__()

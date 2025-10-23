"""Main FastAPI application for Tuel AI Chatbot Builder."""

import logging
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.api.v1.analytics import router as analytics_router
from app.api.v1.auth import router as auth_router
from app.api.v1.chat import router as chat_router
from app.api.v1.chatbots import router as chatbots_router
from app.api.v1.files import router as files_router
from app.api.v1.keys import router as keys_router
from app.api.v1.shared import router as shared_router
from app.api.v1.test import router as test_router
from app.core.config import settings
from app.core.http_clients import shutdown_http_clients
from app.core.limiter import limiter
from app.core.logging import filter_secrets
from app.core.telemetry import init_telemetry
from app.db.base import Base, engine


# Configure structured logging with secrets filtering
structlog.configure(
    processors=[
        filter_secrets,  # Filter secrets first
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        (
            structlog.dev.ConsoleRenderer()
            if settings.ENVIRONMENT == "development"
            else structlog.processors.JSONRenderer()
        ),
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)

# Configure Python's standard logging to work with structlog
logging.basicConfig(
    format="%(message)s",
    level=logging.INFO if settings.ENVIRONMENT == "production" else logging.DEBUG,
)

logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ARG001
    """Handle startup and shutdown events."""
    # Startup
    logger.info("Starting up Tuel AI Chatbot Builder...")

    # Create database tables
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables created successfully")

    try:
        yield
    finally:
        # Shutdown
        logger.info("Shutting down Tuel AI Chatbot Builder...")
        await shutdown_http_clients()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add baseline security headers to each response."""

    async def dispatch(self, request: Request, call_next):  # type: ignore[override]
        response = await call_next(request)
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload"
        )
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin"
        )
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=(), interest-cohort=()",
        )
        return response


# Create FastAPI app
app = FastAPI(
    title="Tuel AI Chatbot Builder API",
    description="Build AI-powered chatbot assistants for businesses and organizations",
    version="1.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

# Initialize OpenTelemetry instrumentation
init_telemetry(app)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(chatbots_router, prefix="/api/v1/chatbots", tags=["chatbots"])
app.include_router(shared_router, prefix="/api/v1/shared", tags=["shared"])
app.include_router(chat_router, prefix="/api/v1/chat", tags=["chat"])
app.include_router(files_router, prefix="/api/v1/files", tags=["files"])
app.include_router(keys_router, prefix="/api/v1/keys", tags=["keys"])
app.include_router(analytics_router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(test_router, prefix="/api/v1/test", tags=["testing"])


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Welcome to Tuel AI Chatbot Builder API",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": "tuel-ai-chatbot-builder",
        "version": "1.0.0",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app", host="0.0.0.0", port=8001, reload=True, log_level="info"
    )

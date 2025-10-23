"""OpenTelemetry instrumentation configuration for Tuel AI Chatbot Builder."""

import os

import structlog
from opentelemetry import metrics, trace
from opentelemetry.exporter.otlp.proto.grpc.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor


try:  # Optional dependencies during local testing
    from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
except ImportError:  # pragma: no cover - optional dependency
    HTTPXClientInstrumentor = None  # type: ignore

try:
    from opentelemetry.instrumentation.requests import RequestsInstrumentor
except ImportError:  # pragma: no cover
    RequestsInstrumentor = None  # type: ignore

try:
    from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
except ImportError:  # pragma: no cover
    SQLAlchemyInstrumentor = None  # type: ignore
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor


logger = structlog.get_logger()

# Custom metrics
_meter: metrics.Meter | None = None
_token_counter: metrics.Counter | None = None
_request_duration: metrics.Histogram | None = None
_ai_requests: metrics.Counter | None = None


def get_resource() -> Resource:
    """Create OpenTelemetry resource with service information."""
    return Resource.create(
        {
            "service.name": "tuel-ai-chatbot-builder",
            "service.version": "1.0.0",
            "service.namespace": "tuel-ai",
            "deployment.environment": os.getenv("ENVIRONMENT", "development"),
        }
    )


def setup_tracing() -> None:
    """Set up OpenTelemetry tracing."""
    resource = get_resource()

    # Create trace provider
    trace_provider = TracerProvider(resource=resource)
    trace.set_tracer_provider(trace_provider)

    # Configure OTLP exporter if endpoint is provided
    otlp_endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT")
    if otlp_endpoint:
        otlp_exporter = OTLPSpanExporter(endpoint=otlp_endpoint)
        trace_provider.add_span_processor(BatchSpanProcessor(otlp_exporter))
        logger.info("OTLP trace exporter configured", endpoint=otlp_endpoint)
    else:
        logger.info("OTLP endpoint not configured, traces will not be exported")


def setup_metrics() -> None:
    """Set up OpenTelemetry metrics."""
    global _meter, _token_counter, _request_duration, _ai_requests

    resource = get_resource()

    # Configure metric reader
    metric_readers = []
    otlp_endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT")
    if otlp_endpoint:
        otlp_exporter = OTLPMetricExporter(endpoint=otlp_endpoint)
        metric_reader = PeriodicExportingMetricReader(
            exporter=otlp_exporter,
            export_interval_millis=5000,  # Export every 5 seconds
        )
        metric_readers.append(metric_reader)
        logger.info("OTLP metric exporter configured", endpoint=otlp_endpoint)

    # Create metrics provider
    if metric_readers:
        meter_provider = MeterProvider(resource=resource, metric_readers=metric_readers)
    else:
        meter_provider = MeterProvider(resource=resource)
        logger.info("OTLP endpoint not configured, metrics will not be exported")

    metrics.set_meter_provider(meter_provider)
    _meter = metrics.get_meter("tuel-ai-chatbot-builder")

    # Create custom metrics
    _token_counter = _meter.create_counter(
        name="ai_tokens_total",
        description="Total number of AI tokens consumed",
        unit="tokens",
    )

    _request_duration = _meter.create_histogram(
        name="ai_request_duration_seconds",
        description="Duration of AI API requests",
        unit="s",
    )

    _ai_requests = _meter.create_counter(
        name="ai_requests_total",
        description="Total number of AI API requests",
        unit="requests",
    )


def setup_instrumentation(app) -> None:
    """Set up automatic instrumentation for various libraries."""
    # FastAPI instrumentation
    FastAPIInstrumentor.instrument_app(app)

    # HTTP client instrumentation
    if HTTPXClientInstrumentor:
        HTTPXClientInstrumentor().instrument()
    else:
        logger.warning(
            "HTTPX instrumentation not available; install opentelemetry-instrumentation-httpx"
        )

    if RequestsInstrumentor:
        RequestsInstrumentor().instrument()
    else:
        logger.warning(
            "Requests instrumentation not available; install opentelemetry-instrumentation-requests"
        )

    # Database instrumentation
    if SQLAlchemyInstrumentor:
        SQLAlchemyInstrumentor().instrument()
    else:
        logger.warning(
            "SQLAlchemy instrumentation not available; install opentelemetry-instrumentation-sqlalchemy"
        )

    logger.info("OpenTelemetry instrumentation configured")


def record_token_usage(
    provider: str, model: str, prompt_tokens: int, completion_tokens: int
) -> None:
    """Record AI token usage metrics."""
    if _token_counter:
        _token_counter.add(
            prompt_tokens,
            {"provider": provider, "model": model, "token_type": "prompt"},
        )
        _token_counter.add(
            completion_tokens,
            {"provider": provider, "model": model, "token_type": "completion"},
        )


def record_ai_request(
    provider: str, model: str, duration: float, success: bool = True
) -> None:
    """Record AI request metrics."""
    if _ai_requests:
        _ai_requests.add(
            1, {"provider": provider, "model": model, "success": str(success).lower()}
        )

    if _request_duration:
        _request_duration.record(
            duration,
            {"provider": provider, "model": model, "success": str(success).lower()},
        )


def init_telemetry(app) -> None:
    """Initialize OpenTelemetry instrumentation."""
    try:
        setup_tracing()
        setup_metrics()
        setup_instrumentation(app)
        logger.info("OpenTelemetry initialization completed successfully")
    except Exception as e:
        logger.error("Failed to initialize OpenTelemetry", error=str(e))
        # Don't fail the application if telemetry setup fails

"""Central SlowAPI limiter configuration."""

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings


DEFAULT_LIMITS = [
    f"{settings.RATE_LIMIT_PER_MINUTE}/minute",
    f"{settings.RATE_LIMIT_PER_HOUR}/hour",
]

limiter = Limiter(key_func=get_remote_address, default_limits=DEFAULT_LIMITS)

__all__ = ["limiter"]

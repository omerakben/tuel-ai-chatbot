import sys
import types
from pathlib import Path


# Ensure the application package is importable when pytest adjusts the working dir
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Provide a lightweight structlog stub when the dependency is unavailable in test envs
if "structlog" not in sys.modules:  # pragma: no cover - test helper only
    _logger_stub = types.SimpleNamespace(
        debug=lambda *args, **kwargs: None,
        info=lambda *args, **kwargs: None,
        warning=lambda *args, **kwargs: None,
        error=lambda *args, **kwargs: None,
    )
    sys.modules["structlog"] = types.SimpleNamespace(
        get_logger=lambda *args, **kwargs: _logger_stub,
        configure=lambda *args, **kwargs: None,
        stdlib=types.SimpleNamespace(
            filter_by_level=lambda *args, **kwargs: lambda x: x,
            add_logger_name=lambda *args, **kwargs: lambda x: x,
            add_log_level=lambda *args, **kwargs: lambda x: x,
            PositionalArgumentsFormatter=lambda *args, **kwargs: lambda x: x,
            BoundLogger=type,
            LoggerFactory=lambda *args, **kwargs: lambda x: x,
        ),
        processors=types.SimpleNamespace(
            TimeStamper=lambda *args, **kwargs: lambda x: x,
            StackInfoRenderer=lambda *args, **kwargs: lambda x: x,
            format_exc_info=lambda *args, **kwargs: lambda x: x,
            JSONRenderer=lambda *args, **kwargs: lambda x: x,
        ),
        dev=types.SimpleNamespace(
            ConsoleRenderer=lambda *args, **kwargs: lambda x: x,
        ),
    )

if "aiofiles" not in sys.modules:  # pragma: no cover - test helper only
    aiofiles_stub = types.SimpleNamespace(open=lambda *args, **kwargs: None)
    sys.modules["aiofiles"] = aiofiles_stub

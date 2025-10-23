# Chatbot Backend

FastAPI 0.115 application that powers chatbot management, authentication and chat orchestration.

## Requirements
- Python 3.11 (`pyenv local` reads `.python-version`)
- SQLite (default) or an alternative database supported by SQLAlchemy

## Setup
```bash
python -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install .[dev]
cp .env.example .env  # populate secrets before running
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Quality gates

| Command | Description |
| --- | --- |
| `ruff check .` | Static analysis |
| `black --check .` | Formatting guard |
| `mypy` | Targeted type-check (`app/core/config.py`) |
| `pytest -q` | Test suite |
| `python -m build` | Produce wheel/sdist for deployment |

## Key tooling
- `pyproject.toml` defines pinned dependencies and optional `[project.optional-dependencies.dev]` bundle.
- `pre-commit` hooks execute `ruff` and `black` on staged backend files.
- Docker image (`chatbot-backend/Dockerfile`) installs the package and runs `uvicorn` as a non-root user.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY` | JWT signing key (32+ chars in production) |
| `DATABASE_URL` | SQLAlchemy database URL (`sqlite:///./tuel_chatbot.db` by default) |
| `REDIS_URL` | Rate limiting storage (default: `redis://localhost:6379`) |
| `OPENAI_API_KEY` / `OPENROUTER_API_KEY` / `GEMINI_API_KEY` | Provider credentials |
| `ENCRYPTION_KEY` | 32-byte urlsafe base64 key for BYOK secrets |
| `FIRECRAWL_API_KEY` | Optional Firecrawl integration |

See `.env.example` for defaults and consult `app/core/config.py` for full settings.

## Running tests
```bash
source .venv/bin/activate
pytest -q
```

## Running the smoke script (optional)
```bash
python scripts/provider_smoke.py
```

## Docker usage
```bash
docker build -t chatbot-backend .
docker run --env-file .env -p 8000:8000 chatbot-backend
```

## Project layout
```
app/
├── api/v1/        # FastAPI routers
├── core/          # config, auth, logging, security
├── services/      # AI provider integrations
├── models/        # Pydantic response/request models
├── db/            # SQLAlchemy models + sessions
└── main.py        # FastAPI application factory
```

## Useful references
- [`app/core/config.py`](app/core/config.py) – Pydantic settings & validation
- [`app/main.py`](app/main.py) – Middleware, security headers, router inclusion
- [`alembic/`](alembic/) – Database migrations
- [`Dockerfile`](Dockerfile) – Multi-stage build producing a minimal image

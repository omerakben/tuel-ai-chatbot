# Tuel AI Chatbot Monorepo

This repository contains both the customer-facing **Next.js** application and the **FastAPI** backend for the Tuel AI Chatbot Builder.

## Project structure

| Path                       | Description                                       |
| -------------------------- | ------------------------------------------------- |
| `chatbot-frontend/`        | Next.js 15 + TypeScript application               |
| `chatbot-backend/`         | FastAPI 0.115 service with SQLAlchemy and Alembic |
| `.github/workflows/ci.yml` | Continuous integration pipeline                   |
| `docker-compose.yml`       | Local production-like stack                       |

## Requirements

- Node.js 20 (`nvm use` will read `.nvmrc`)
- npm 10 (enabled by `.npmrc`)
- Python 3.11 (`pyenv local` reads `.python-version`)
- Docker 24+ (optional, for container builds)
- [pre-commit](https://pre-commit.com/) 3.x

## Get started

### Frontend

```bash
cd chatbot-frontend
npm ci
npm run dev
```

Key scripts:

| Script               | Purpose                                   |
| -------------------- | ----------------------------------------- |
| `npm run lint`       | ESLint with Prettier integration          |
| `npm run type-check` | TypeScript project type check             |
| `npm run dead-code`  | knip dead/unused code scan                |
| `npm run test`       | Playwright suite (skips when env not set) |
| `npm run build`      | Production build                          |

### Backend

```bash
cd chatbot-backend
python -m venv .venv && source .venv/bin/activate
pip install --upgrade pip
pip install .[dev]
uvicorn app.main:app --reload
```

Quality gates:

| Command           | Purpose                         |
| ----------------- | ------------------------------- |
| `ruff check .`    | Linting                         |
| `black --check .` | Formatting validation           |
| `mypy`            | Type check (targeted modules)   |
| `pytest -q`       | Unit tests                      |
| `python -m build` | Build distributable wheel/sdist |

### Docker compose

```bash
docker compose up --build
```

- Frontend available at <http://localhost:3000>
- Backend available at <http://localhost:8000>

Each service exposes a healthcheck so Compose waits for readiness.

## Continuous integration

The GitHub Actions workflow runs linting, type-checking, tests and build steps for both applications. Artifacts are uploaded for inspection (`frontend-build` and `backend-dist`).

## Pre-commit hooks

Install once after cloning:

```bash
pre-commit install
```

Hooks execute `ruff` + `black` on backend files and `lint-staged` (ESLint + Prettier) on frontend sources before each commit.

## Production deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed deployment instructions.

## License

MIT

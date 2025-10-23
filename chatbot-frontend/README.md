# Chatbot Frontend

Next.js 15 + TypeScript application that powers the customer UI for the Tuel AI Chatbot Builder.

## Requirements

- Node.js 20 (`nvm use` reads `.nvmrc`)
- npm 10 (`.npmrc` enforces exact installs)
- Backend API running on `http://localhost:8000` by default

## Setup

```bash
npm ci
cp .env.local.example .env.local
# adjust NEXT_PUBLIC_API_URL/NEXTAUTH_SECRET before using
npm run dev
```

## Available scripts

| Command                | Description                                             |
| ---------------------- | ------------------------------------------------------- |
| `npm run dev`          | Start development server with hot reload                |
| `npm run lint`         | ESLint (flat config) with Prettier integration          |
| `npm run lint:fix`     | ESLint with `--fix`                                     |
| `npm run type-check`   | TypeScript compiler in `--noEmit` mode                  |
| `npm run dead-code`    | `knip` scan for unused files/exports                    |
| `npm run test`         | Playwright tests (skip if `E2E_BASE_URL` not set)       |
| `npm run build`        | Production build (skips lint; run `npm run lint` first) |
| `npm run format`       | Prettier write                                          |
| `npm run format:check` | Prettier check                                          |
| `npm run analyze`      | Bundle analyzer build                                   |
| `npm run lint-staged`  | Run lint-staged for staged files (used by pre-commit)   |

## lint-staged configuration

The following tasks run on staged files via `pre-commit`:

```json
"lint-staged": {
  "*.{ts,tsx,js,jsx}": [
    "eslint --fix --max-warnings=0",
    "prettier --write"
  ],
  "*.{json,md,css,scss}": [
    "prettier --write"
  ]
}
```

## Environment variables

| Variable                                       | Purpose                                                   | Example                        |
| ---------------------------------------------- | --------------------------------------------------------- | ------------------------------ |
| `NEXT_PUBLIC_API_URL`                          | Backend REST base URL                                     | `http://localhost:8000/api/v1` |
| `NEXTAUTH_SECRET`                              | Auth.js signing secret                                    | `openssl rand -base64 32`      |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`        | GitHub OAuth credentials                                  | –                              |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`        | Google OAuth credentials                                  | –                              |
| `NEXT_PUBLIC_APP_NAME` / `NEXT_PUBLIC_APP_URL` | Branding overrides                                        | –                              |
| `NEXT_PUBLIC_AI_DEFAULT_PROVIDER`              | Default provider label (`openai`, `gemini`, `openrouter`) | `openai`                       |

See `.env.local.example` for the complete list.

## Production build & serve

The Dockerfile produces a standalone deployment using `node server.js`:

```bash
npm run build
npm start
```

Alternatively, build the container:

```bash
docker build -t chatbot-frontend .
docker run -p 3000:3000 chatbot-frontend
```

## Code quality gates

```bash
npm run lint && npm run type-check && npm run dead-code && npm run test && npm run build
```

## Useful resources

- [`next.config.ts`](next.config.ts) – performance + security headers
- [`knip.json`](knip.json) – dead-code configuration
- [`eslint.config.mjs`](eslint.config.mjs) – flat ESLint config
- [`Dockerfile`](Dockerfile) – multi-stage production build

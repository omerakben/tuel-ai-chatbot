#!/bin/bash

# Production startup script for AI Chatbot Builder

# Run database migrations
echo "Running database migrations..."
alembic upgrade head

# Start the application with production settings
echo "Starting application..."
WORKERS=${WEB_CONCURRENCY:-$(python - <<'PY'
import multiprocessing
cpu = multiprocessing.cpu_count()
print(max(4, cpu * 2))
PY
)}

gunicorn app.main:app \
    --workers "${WORKERS}" \
    --worker-class uvicorn.workers.UvicornWorker \
    --bind 0.0.0.0:8000 \
    --access-logfile - \
    --error-logfile - \
    --log-level info

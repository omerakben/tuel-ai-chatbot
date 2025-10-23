# Production Deployment Guide

This guide covers deploying the Tuel AI Chatbot Builder to production environments.

## Prerequisites

- Docker 24+ or container orchestration platform (Kubernetes, ECS, Azure Container Apps)
- PostgreSQL or Azure SQL Database
- Redis instance for rate limiting and caching
- Domain with SSL certificate
- Required API keys (OpenAI, etc.)

## Environment Variables

### Backend (Required)

```bash
# Application
SECRET_KEY=<generate-with-secrets.token_urlsafe(64)>
ENVIRONMENT=production
DEBUG=false

# Database
DATABASE_URL=postgresql://user:password@host:5432/database
REDIS_URL=redis://host:6379

# AI Providers
OPENAI_API_KEY=sk-...
AI_DEFAULT_PROVIDER=openai
ENCRYPTION_KEY=<generate-with-Fernet.generate_key()>

# CORS
CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Authentication
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=<strong-secure-password>
```

### Frontend (Required)

```bash
# API
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1

# Authentication
NEXTAUTH_SECRET=<generate-with-openssl-rand-base64-32>

# OAuth (Optional)
AUTH_GITHUB_ID=your-github-client-id
AUTH_GITHUB_SECRET=your-github-client-secret
AUTH_GOOGLE_ID=your-google-client-id
AUTH_GOOGLE_SECRET=your-google-client-secret

# Environment
NODE_ENV=production
```

## Docker Deployment

### 1. Build Images

```bash
# Backend
docker build -t chatbot-backend:latest ./chatbot-backend

# Frontend
docker build -t chatbot-frontend:latest ./chatbot-frontend
```

### 2. Run Database Migrations

```bash
docker run --rm \
  -e DATABASE_URL=postgresql://... \
  chatbot-backend:latest \
  alembic upgrade head
```

### 3. Deploy Containers

```bash
# Using docker-compose (update docker-compose.yml for production)
docker compose -f docker-compose.prod.yml up -d

# Or use your container orchestration platform
```

## Azure Deployment

### Backend (Azure Container Apps)

```bash
# Create resource group
az group create --name rg-chatbot --location eastus

# Create Container App
az containerapp create \
  --name chatbot-backend \
  --resource-group rg-chatbot \
  --image chatbot-backend:latest \
  --target-port 8000 \
  --ingress external \
  --env-vars \
    SECRET_KEY=secretref:secret-key \
    DATABASE_URL=secretref:database-url \
    OPENAI_API_KEY=secretref:openai-key
```

### Frontend (Azure Static Web Apps or Container Apps)

```bash
az containerapp create \
  --name chatbot-frontend \
  --resource-group rg-chatbot \
  --image chatbot-frontend:latest \
  --target-port 3000 \
  --ingress external \
  --env-vars \
    NEXT_PUBLIC_API_URL=https://chatbot-backend.azurecontainerapps.io/api/v1 \
    NEXTAUTH_SECRET=secretref:nextauth-secret
```

## Security Checklist

- [ ] Strong `SECRET_KEY` generated (64+ characters)
- [ ] Strong `NEXTAUTH_SECRET` generated (32+ bytes)
- [ ] Strong `ADMIN_PASSWORD` set
- [ ] All API keys rotated from development
- [ ] `DEBUG=false` in production
- [ ] HTTPS/TLS configured
- [ ] CORS origins restricted to production domains
- [ ] Database connection uses SSL
- [ ] Secrets stored in secure vault (Azure Key Vault, AWS Secrets Manager)
- [ ] Rate limiting enabled
- [ ] Monitoring and logging configured

## Health Checks

- Backend: `GET /health`
- Frontend: `GET /` (should return 200)

## Database Migrations

Always run migrations before deploying new code:

```bash
# In your CI/CD pipeline or manually
alembic upgrade head
```

## Rollback Procedure

1. Revert to previous container image version
2. If database migrations were applied, run down migration:

   ```bash
   alembic downgrade -1
   ```

## Monitoring

Configure monitoring for:

- Application logs
- Error rates
- Response times
- Database connection pool
- API usage and rate limits

## Scaling

### Backend

- Horizontal: Scale container replicas
- Database: Use read replicas for read-heavy workloads

### Frontend

- Static assets: Use CDN
- Server: Scale container replicas
- Consider using serverless/edge functions for API routes

## Support

For deployment issues, check logs:

- Backend: Application logs at `/health` endpoint status
- Frontend: Browser console and network tab
- Database: Connection logs and query performance

## Updating

1. Build new images with version tags
2. Run database migrations
3. Update container deployments with new image tags
4. Monitor for errors
5. Rollback if issues detected

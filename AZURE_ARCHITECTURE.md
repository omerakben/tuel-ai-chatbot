# Azure Cloud Architecture - Tuel AI Chatbot

**Domain:** tuel.ai (GoDaddy)
**Portfolio:** omerakben.com
**Strategy:** Cost-efficient, fully managed Azure PaaS services
**Status:** Ready for implementation

---

## 🎯 Executive Summary

This architecture leverages **100% Azure managed services** to deploy a production-grade AI chatbot platform with minimal operational overhead. Designed for portfolio showcase with cost optimization in mind (~$200-400/month for moderate usage).

**Key Design Principles:**
- ✅ Zero server management (100% PaaS)
- ✅ Auto-scaling with consumption pricing
- ✅ Enterprise-grade security built-in
- ✅ Custom domain (tuel.ai) fully supported
- ✅ Observability across all tiers

---

## 🏗️ Architecture Components

| Component              | Azure Service                                     | Purpose                                   | Estimated Cost                |
| ---------------------- | ------------------------------------------------- | ----------------------------------------- | ----------------------------- |
| **Frontend**           | Azure Static Web Apps (Standard)                  | Next.js 15 hosting with global CDN        | $9/mo                         |
| **Backend API**        | Azure Container Apps                              | FastAPI with auto-scale 0→10 instances    | $50-150/mo                    |
| **Database**           | Azure PostgreSQL Flexible Server (Burstable B1ms) | Primary data store with automated backups | $12-25/mo                     |
| **AI/LLM**             | Azure OpenAI Service                              | GPT-4o, GPT-3.5-turbo, embeddings         | $50-200/mo (usage-based)      |
| **Vector Store**       | Azure AI Search (Basic tier)                      | Document embeddings & semantic search     | $75/mo                        |
| **File Storage**       | Azure Blob Storage (Hot tier)                     | User uploads & chatbot files              | $5-10/mo                      |
| **Cache**              | Azure Cache for Redis (Basic C0)                  | Distributed chatbot config cache          | $16/mo                        |
| **Secrets**            | Azure Key Vault                                   | Secrets, API keys, certificates           | $0.03/mo (first 10k ops free) |
| **Monitoring**         | Azure Application Insights                        | Logs, metrics, distributed tracing        | $0-5/mo (first 5GB free)      |
| **Container Registry** | Azure Container Registry (Basic)                  | Docker image storage for backend          | $5/mo                         |
| **DNS**                | GoDaddy + Azure DNS Zone (optional)               | Custom domain tuel.ai                     | $0 (GoDaddy managed)          |

**💰 Total Estimated Monthly Cost:** $222–$497 (scales with usage)

---

## 📐 Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                        INTERNET / USERS                          │
│                         (tuel.ai)                                │
└────────────────────┬─────────────────────────────────────────────┘
                     │
        ┌────────────▼────────────┐
        │   GoDaddy DNS Records   │
        │  CNAME: www → Static WA │
        │  A: @ → Static WA       │
        └────────────┬────────────┘
                     │
┌────────────────────▼─────────────────────────────────────────────┐
│              FRONTEND TIER (Next.js 15)                          │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Azure Static Web Apps (Standard)                        │   │
│  │  • Next.js hybrid rendering (SSR + SSG)                  │   │
│  │  • Global CDN (Microsoft edge network)                   │   │
│  │  • Free SSL certificate (auto-renewal)                   │   │
│  │  • Environment variables via portal                      │   │
│  │  • GitHub Actions auto-deploy                            │   │
│  └──────────────────┬───────────────────────────────────────┘   │
└─────────────────────┼────────────────────────────────────────────┘
                      │ HTTPS API calls
                      │ /api/v1/*
┌─────────────────────▼────────────────────────────────────────────┐
│               BACKEND TIER (FastAPI)                             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Azure Container Apps                                    │   │
│  │  • Consumption plan (scale 0→10 replicas)                │   │
│  │  • Custom domain: api.tuel.ai                            │   │
│  │  • Managed certificates                                  │   │
│  │  • Ingress: HTTPS only                                   │   │
│  │  • Health probes: /health                                │   │
│  │  • Secrets from Key Vault via Managed Identity          │   │
│  └──────────┬───────────────────────┬───────────────────────┘   │
└─────────────┼───────────────────────┼──────────────────────────┘
              │                       │
              │                       └───────────────┐
              │                                       │
    ┌─────────▼──────────┐                  ┌────────▼─────────────┐
    │  Azure Key Vault   │                  │ Azure Container      │
    │  • SECRET_KEY      │                  │ Registry (ACR)       │
    │  • ENCRYPTION_KEY  │                  │ • Backend image      │
    │  • DB credentials  │                  │ • Auto-build on push │
    │  • OpenAI API key  │                  │ • Geo-replication    │
    └────────────────────┘                  └──────────────────────┘
              │
┌─────────────▼────────────────────────────────────────────────────┐
│                    DATA TIER                                     │
│  ┌──────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │ PostgreSQL       │  │ Azure Cache     │  │ Blob Storage    │ │
│  │ Flexible Server  │  │ for Redis (C0)  │  │ (Hot tier)      │ │
│  │                  │  │                 │  │                 │ │
│  │ • B1ms burstable │  │ • 250MB cache   │  │ • User uploads  │ │
│  │ • 20GB storage   │  │ • SSL required  │  │ • Chatbot files │ │
│  │ • Auto backups   │  │ • Eviction: LRU │  │ • Public/private│ │
│  │ • Point-in-time  │  │ • 30s TTL       │  │ • CDN-enabled   │ │
│  │   restore (7d)   │  │                 │  │                 │ │
│  └──────────────────┘  └─────────────────┘  └─────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
              │
┌─────────────▼────────────────────────────────────────────────────┐
│                    AI SERVICES TIER                              │
│  ┌───────────────────────────────┐  ┌──────────────────────────┐ │
│  │ Azure OpenAI Service          │  │ Azure AI Search (Basic)  │ │
│  │                               │  │                          │ │
│  │ Models:                       │  │ • Vector search          │ │
│  │ • gpt-4o (chat)               │  │ • Hybrid search          │ │
│  │ • gpt-35-turbo (fallback)     │  │ • 15GB storage           │ │
│  │ • text-embedding-ada-002      │  │ • 3 replicas             │ │
│  │                               │  │ • Semantic ranking       │ │
│  │ Region: East US or West Europe│  │ • Custom analyzers       │ │
│  └───────────────────────────────┘  └──────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
              │
┌─────────────▼────────────────────────────────────────────────────┐
│              OBSERVABILITY TIER                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Azure Application Insights                              │   │
│  │  • Request telemetry (OpenTelemetry SDK)                 │   │
│  │  • Distributed tracing                                   │   │
│  │  • Live metrics dashboard                                │   │
│  │  • Smart detection alerts                                │   │
│  │  • Log Analytics workspace integration                   │   │
│  │  • Custom dashboards                                     │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Security Architecture

### Identity & Access Management

```
┌────────────────────────────────────────────┐
│  Azure Entra ID (formerly Azure AD)        │
│  • Managed Identities for Container Apps   │
│  • RBAC assignments                        │
│  • No hardcoded credentials                │
└────────────────┬───────────────────────────┘
                 │
    ┌────────────▼──────────┐
    │ Managed Identity      │
    │ for Container Apps    │
    └────┬─────────┬────────┘
         │         │
         │         └─────────────────┐
    ┌────▼─────────┐         ┌──────▼──────────┐
    │ Key Vault    │         │ PostgreSQL      │
    │ (secrets)    │         │ (passwordless)  │
    └──────────────┘         └─────────────────┘
```

**Implementation:**
- ✅ No passwords in environment variables
- ✅ Secrets rotation automated via Key Vault
- ✅ SSL/TLS everywhere (forced)
- ✅ Private endpoints for database (optional: +$7/mo)
- ✅ Network Security Groups on Container Apps
- ✅ Blob Storage: private containers by default

### Application Security Checklist

| Priority | Security Control          | Implementation                                       |
| -------- | ------------------------- | ---------------------------------------------------- |
| P1       | Strong SECRET_KEY         | 64-char random key in Key Vault                      |
| P1       | No default passwords      | Validation in startup scripts                        |
| P1       | ENCRYPTION_KEY validation | Required for BYOK features                           |
| P1       | Request size limits       | 10MB max via middleware                              |
| P1       | SSRF protection           | URL validation before Firecrawl                      |
| P2       | CORS configuration        | Restrict to tuel.ai only                             |
| P2       | Rate limiting             | 30/min implemented + Azure API Management (optional) |
| P2       | SQL injection prevention  | SQLAlchemy ORM + parameterized queries               |

---

## 🚀 Deployment Strategy

### Phase 1: Infrastructure Setup (Week 1)

**Azure Resources via Bicep/Terraform:**

```bash
# Resource Group
az group create --name rg-tuel-ai-prod --location eastus

# Container Registry
az acr create --resource-group rg-tuel-ai-prod \
  --name crtuelai --sku Basic --admin-enabled true

# PostgreSQL Flexible Server
az postgres flexible-server create \
  --resource-group rg-tuel-ai-prod \
  --name psql-tuel-ai-prod \
  --location eastus \
  --sku-name Standard_B1ms \
  --storage-size 32 \
  --version 15 \
  --admin-user tueladmin \
  --admin-password <GENERATE_STRONG_PASSWORD>

# Redis Cache
az redis create --resource-group rg-tuel-ai-prod \
  --name redis-tuel-ai --location eastus \
  --sku Basic --vm-size c0

# Key Vault
az keyvault create --name kv-tuel-ai-prod \
  --resource-group rg-tuel-ai-prod \
  --location eastus

# Storage Account
az storage account create \
  --name sttuelaiprod \
  --resource-group rg-tuel-ai-prod \
  --sku Standard_LRS \
  --kind StorageV2

# Azure OpenAI
az cognitiveservices account create \
  --name openai-tuel-ai \
  --resource-group rg-tuel-ai-prod \
  --kind OpenAI \
  --sku S0 \
  --location eastus

# AI Search
az search service create \
  --name srch-tuel-ai \
  --resource-group rg-tuel-ai-prod \
  --sku basic \
  --location eastus

# Application Insights
az monitor app-insights component create \
  --app appi-tuel-ai-prod \
  --location eastus \
  --resource-group rg-tuel-ai-prod \
  --application-type web
```

### Phase 2: Backend Deployment (Week 2)

**1. Build and push Docker image:**

```bash
cd chatbot-backend

# Login to ACR
az acr login --name crtuelai

# Build with Azure Container Registry
az acr build --registry crtuelai \
  --image tuel-ai-backend:latest \
  --image tuel-ai-backend:$(git rev-parse --short HEAD) \
  --file Dockerfile .
```

**2. Create Container Apps Environment:**

```bash
az containerapp env create \
  --name cae-tuel-ai-prod \
  --resource-group rg-tuel-ai-prod \
  --location eastus \
  --logs-workspace-id <LOG_ANALYTICS_ID>
```

**3. Deploy Container App:**

```bash
az containerapp create \
  --name ca-tuel-ai-backend \
  --resource-group rg-tuel-ai-prod \
  --environment cae-tuel-ai-prod \
  --image crtuelai.azurecr.io/tuel-ai-backend:latest \
  --target-port 8000 \
  --ingress external \
  --min-replicas 0 \
  --max-replicas 10 \
  --cpu 0.5 --memory 1Gi \
  --registry-server crtuelai.azurecr.io \
  --env-vars \
    DATABASE_URL=secretref:database-url \
    REDIS_URL=secretref:redis-url \
    SECRET_KEY=secretref:secret-key \
    ENCRYPTION_KEY=secretref:encryption-key \
    OPENAI_API_KEY=secretref:openai-api-key \
    AZURE_SEARCH_ENDPOINT=https://srch-tuel-ai.search.windows.net \
    APPLICATIONINSIGHTS_CONNECTION_STRING=secretref:appinsights-conn
```

**4. Configure Secrets from Key Vault:**

```bash
# Grant Container App access to Key Vault
IDENTITY_ID=$(az containerapp identity assign \
  --name ca-tuel-ai-backend \
  --resource-group rg-tuel-ai-prod \
  --system-assigned --query principalId -o tsv)

az keyvault set-policy --name kv-tuel-ai-prod \
  --object-id $IDENTITY_ID \
  --secret-permissions get list
```

### Phase 3: Frontend Deployment (Week 2)

**1. Create Static Web App:**

```bash
az staticwebapp create \
  --name swa-tuel-ai-prod \
  --resource-group rg-tuel-ai-prod \
  --location eastus2 \
  --source https://github.com/<YOUR_ORG>/chat-bot \
  --branch main \
  --app-location "/chatbot-frontend" \
  --output-location "out" \
  --sku Standard
```

**2. Configure Custom Domain:**

GitHub Actions workflow automatically created at `.github/workflows/azure-static-web-apps-*.yml`

Update `staticwebapp.config.json`:

```json
{
  "routes": [
    {
      "route": "/api/*",
      "allowedRoles": ["anonymous"]
    }
  ],
  "navigationFallback": {
    "rewrite": "/index.html"
  },
  "globalHeaders": {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains"
  }
}
```

**3. Add Custom Domain (tuel.ai):**

```bash
# Get validation token
az staticwebapp hostname add \
  --name swa-tuel-ai-prod \
  --resource-group rg-tuel-ai-prod \
  --hostname tuel.ai

# Add DNS records in GoDaddy:
# Type: TXT
# Name: _dnsauth
# Value: <validation-token-from-above>

# Type: CNAME
# Name: www
# Value: <static-web-app-url>

# Type: ALIAS (or A record)
# Name: @
# Value: <static-web-app-ip>
```

### Phase 4: Database Migration (Week 3)

**1. Update connection string:**

```bash
# Get PostgreSQL connection string
PG_HOST=$(az postgres flexible-server show \
  --resource-group rg-tuel-ai-prod \
  --name psql-tuel-ai-prod \
  --query fullyQualifiedDomainName -o tsv)

DATABASE_URL="postgresql://tueladmin:<PASSWORD>@${PG_HOST}:5432/tuel_ai_db?sslmode=require"

# Store in Key Vault
az keyvault secret set --vault-name kv-tuel-ai-prod \
  --name database-url --value "$DATABASE_URL"
```

**2. Run Alembic migrations:**

```bash
# From local machine or Azure Container Instances (one-time job)
cd chatbot-backend
alembic upgrade head
```

**3. Migrate data from SQLite (if needed):**

```bash
# Export from SQLite
sqlite3 chatbot.db .dump > data_export.sql

# Import to PostgreSQL
psql "$DATABASE_URL" < data_export.sql
```

### Phase 5: AI Services Configuration (Week 3)

**1. Deploy Azure OpenAI models:**

```bash
# GPT-4o for chat
az cognitiveservices account deployment create \
  --name openai-tuel-ai \
  --resource-group rg-tuel-ai-prod \
  --deployment-name gpt-4o \
  --model-name gpt-4o \
  --model-version "2024-05-13" \
  --model-format OpenAI \
  --sku-capacity 10 \
  --sku-name Standard

# GPT-3.5-turbo for fallback
az cognitiveservices account deployment create \
  --name openai-tuel-ai \
  --resource-group rg-tuel-ai-prod \
  --deployment-name gpt-35-turbo \
  --model-name gpt-35-turbo \
  --model-version "0125" \
  --model-format OpenAI \
  --sku-capacity 30 \
  --sku-name Standard

# text-embedding-ada-002 for embeddings
az cognitiveservices account deployment create \
  --name openai-tuel-ai \
  --resource-group rg-tuel-ai-prod \
  --deployment-name text-embedding-ada-002 \
  --model-name text-embedding-ada-002 \
  --model-version "2" \
  --model-format OpenAI \
  --sku-capacity 50 \
  --sku-name Standard
```

**2. Get OpenAI API key:**

```bash
OPENAI_KEY=$(az cognitiveservices account keys list \
  --name openai-tuel-ai \
  --resource-group rg-tuel-ai-prod \
  --query key1 -o tsv)

az keyvault secret set --vault-name kv-tuel-ai-prod \
  --name openai-api-key --value "$OPENAI_KEY"
```

**3. Configure AI Search index:**

Create index via Azure Portal or REST API for vector embeddings (1536 dimensions for ada-002).

---

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow - Backend

`.github/workflows/backend-deploy.yml`:

```yaml
name: Deploy Backend to Azure Container Apps

on:
  push:
    branches: [main]
    paths:
      - 'chatbot-backend/**'
  workflow_dispatch:

env:
  AZURE_CONTAINER_REGISTRY: crtuelai
  CONTAINER_APP_NAME: ca-tuel-ai-backend
  RESOURCE_GROUP: rg-tuel-ai-prod

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Azure Login
        uses: azure/login@v1
        with:
          creds: ${{ secrets.AZURE_CREDENTIALS }}

      - name: Build and push to ACR
        uses: azure/docker-login@v1
        with:
          login-server: ${{ env.AZURE_CONTAINER_REGISTRY }}.azurecr.io
          username: ${{ secrets.ACR_USERNAME }}
          password: ${{ secrets.ACR_PASSWORD }}

      - name: Build image
        run: |
          cd chatbot-backend
          docker build -t ${{ env.AZURE_CONTAINER_REGISTRY }}.azurecr.io/tuel-ai-backend:${{ github.sha }} .
          docker push ${{ env.AZURE_CONTAINER_REGISTRY }}.azurecr.io/tuel-ai-backend:${{ github.sha }}

      - name: Deploy to Container Apps
        uses: azure/container-apps-deploy-action@v1
        with:
          containerAppName: ${{ env.CONTAINER_APP_NAME }}
          resourceGroup: ${{ env.RESOURCE_GROUP }}
          imageToDeploy: ${{ env.AZURE_CONTAINER_REGISTRY }}.azurecr.io/tuel-ai-backend:${{ github.sha }}

      - name: Run migrations
        run: |
          # Use Azure Container Instances for one-time migration job
          az container create \
            --resource-group ${{ env.RESOURCE_GROUP }} \
            --name migration-job-${{ github.sha }} \
            --image ${{ env.AZURE_CONTAINER_REGISTRY }}.azurecr.io/tuel-ai-backend:${{ github.sha }} \
            --command-line "alembic upgrade head" \
            --environment-variables DATABASE_URL=${{ secrets.DATABASE_URL }} \
            --restart-policy Never
```

### GitHub Actions Workflow - Frontend

Auto-generated by Azure Static Web Apps, located at `.github/workflows/azure-static-web-apps-*.yml`.

**Key configurations to verify:**

```yaml
- name: Build And Deploy
  uses: Azure/static-web-apps-deploy@v1
  with:
    app_location: "/chatbot-frontend"
    api_location: ""
    output_location: "out"
    app_build_command: "npm run build"
```

---

## 📊 Monitoring & Observability

### Application Insights Integration

**Backend (FastAPI):**

Already configured with OpenTelemetry! Update environment variables:

```bash
# Container App environment
APPLICATIONINSIGHTS_CONNECTION_STRING=<from-azure-portal>
OTEL_SERVICE_NAME=tuel-ai-backend
OTEL_EXPORTER_OTLP_ENDPOINT=https://eastus-1.in.applicationinsights.azure.com/
```

**Frontend (Next.js):**

Add to `chatbot-frontend/src/app/layout.tsx`:

```typescript
import { ApplicationInsights } from '@microsoft/applicationinsights-web';

const appInsights = new ApplicationInsights({
  config: {
    connectionString: process.env.NEXT_PUBLIC_APPINSIGHTS_CONNECTION_STRING,
    enableAutoRouteTracking: true,
  }
});
appInsights.loadAppInsights();
appInsights.trackPageView();
```

### Key Metrics to Monitor

| Metric                  | Alert Threshold | Action                     |
| ----------------------- | --------------- | -------------------------- |
| API response time (P95) | > 2 seconds     | Scale Container Apps       |
| Error rate              | > 5%            | Check logs in App Insights |
| OpenAI API failures     | > 10%           | Check quota/rate limits    |
| Database CPU            | > 80%           | Upgrade to higher tier     |
| Redis memory            | > 80%           | Upgrade to C1 tier         |
| Container App replicas  | = 10 (max)      | Increase max replicas      |
| Monthly cost            | > $500          | Review usage patterns      |

### Custom Dashboards

Create Azure Dashboard with:
- Request volume over time
- Error rate by endpoint
- OpenAI token usage & costs
- Database connection pool stats
- Cache hit/miss ratio
- User authentication success rate

---

## 💰 Cost Optimization Strategies

### Development Environment

| Service         | Production SKU | Dev SKU                  | Savings |
| --------------- | -------------- | ------------------------ | ------- |
| Static Web Apps | Standard ($9)  | Free                     | -$9     |
| Container Apps  | Consumption    | Consumption (0 replicas) | -$50    |
| PostgreSQL      | B1ms ($12)     | Use SQLite locally       | -$12    |
| Redis           | Basic C0 ($16) | In-memory dict           | -$16    |
| AI Search       | Basic ($75)    | Free tier (50MB limit)   | -$75    |
| OpenAI          | Pay-per-use    | Use OpenRouter/local     | -$50    |

**Dev Environment Cost:** ~$0-5/month

### Production Optimizations

1. **Use Azure Reserved Instances:**
   - 1-year commitment: 20-30% savings
   - 3-year commitment: 40-60% savings
   - Best for: PostgreSQL, Redis, AI Search

2. **Auto-scaling policies:**
   ```bash
   # Container Apps scale to zero during low traffic
   az containerapp update \
     --name ca-tuel-ai-backend \
     --min-replicas 0 \
     --max-replicas 10 \
     --scale-rule-name http-scale \
     --scale-rule-http-concurrency 50
   ```

3. **OpenAI model selection:**
   - Use `gpt-35-turbo` for simple queries (10x cheaper)
   - Reserve `gpt-4o` for complex reasoning
   - Implement token limits: max 4000 tokens/request

4. **Blob Storage lifecycle:**
   ```bash
   # Move old files to Cool tier after 30 days
   az storage account management-policy create \
     --account-name sttuelaiprod \
     --policy @lifecycle-policy.json
   ```

5. **AI Search optimization:**
   - Index only necessary fields as "searchable"
   - Use semantic ranking only on important queries
   - Delete unused indexes

### Monitoring Spend

```bash
# Set budget alert
az consumption budget create \
  --amount 500 \
  --budget-name tuel-ai-monthly-budget \
  --category Cost \
  --time-grain Monthly \
  --notifications \
    Amount=450 \
    ContactEmails=["your-email@example.com"] \
    Enabled=true \
    Operator=GreaterThan \
    Threshold=90
```

---

## 🔧 Infrastructure as Code (IaC)

### Bicep Template Structure

```
infrastructure/
├── main.bicep                    # Main orchestrator
├── modules/
│   ├── static-web-app.bicep
│   ├── container-app.bicep
│   ├── postgres.bicep
│   ├── redis.bicep
│   ├── openai.bicep
│   ├── ai-search.bicep
│   ├── storage.bicep
│   ├── key-vault.bicep
│   └── app-insights.bicep
├── parameters/
│   ├── dev.parameters.json
│   ├── staging.parameters.json
│   └── prod.parameters.json
└── scripts/
    ├── deploy.sh
    └── destroy.sh
```

**Deploy with:**

```bash
az deployment group create \
  --resource-group rg-tuel-ai-prod \
  --template-file infrastructure/main.bicep \
  --parameters @infrastructure/parameters/prod.parameters.json
```

---

## 🌐 Domain Configuration (tuel.ai)

### GoDaddy DNS Records

**Required DNS changes:**

| Type  | Name     | Value                          | TTL  |
| ----- | -------- | ------------------------------ | ---- |
| A     | @        | <Static-Web-App-IP>            | 600  |
| CNAME | www      | <swa-name>.azurestaticapps.net | 3600 |
| CNAME | api      | <container-app-fqdn>           | 3600 |
| TXT   | _dnsauth | <validation-token>             | 3600 |

**Steps:**

1. Login to GoDaddy DNS Manager
2. Navigate to tuel.ai domain settings
3. Add records above
4. Verify in Azure Portal:
   ```bash
   az staticwebapp hostname show \
     --name swa-tuel-ai-prod \
     --hostname tuel.ai
   ```

### SSL Certificate Management

✅ **Fully automated** - Azure handles certificate issuance and renewal via Let's Encrypt.

**Verification:**
- Static Web Apps: Auto-provisions within 24-48 hours
- Container Apps: Enable custom domain with managed certificate

---

## 🧪 Testing Strategy

### Pre-Deployment Checklist

- [ ] All Priority 1 security items from TODO.md fixed
- [ ] Environment variables migrated to Key Vault
- [ ] Database migrations tested on staging
- [ ] OpenAI API quota sufficient (check portal)
- [ ] CORS configured to allow only tuel.ai
- [ ] Health endpoints responding (/health, /api/health)
- [ ] Static Web App preview URL works
- [ ] Container App logs visible in App Insights
- [ ] Custom domain DNS propagated (check with `dig tuel.ai`)

### Smoke Tests

```bash
# Backend health
curl https://api.tuel.ai/health

# Frontend reachable
curl -I https://tuel.ai

# Database connectivity
psql "$DATABASE_URL" -c "SELECT version();"

# Redis connectivity
redis-cli -h redis-tuel-ai.redis.cache.windows.net --tls -a <password> PING

# OpenAI API
curl https://openai-tuel-ai.openai.azure.com/openai/deployments/gpt-4o/chat/completions \
  -H "api-key: <key>" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"test"}]}'
```

---

## 📈 Scaling Plan

### Vertical Scaling (Increase Resources)

| Component     | Current             | Next Tier          | When?               |
| ------------- | ------------------- | ------------------ | ------------------- |
| PostgreSQL    | B1ms (1 vCore, 2GB) | B2s (2 vCore, 4GB) | CPU > 80%           |
| Redis         | C0 (250MB)          | C1 (1GB)           | Memory > 80%        |
| AI Search     | Basic               | Standard S1        | Need > 15GB storage |
| Container App | 0.5 CPU, 1Gi        | 1 CPU, 2Gi         | P95 latency > 2s    |

### Horizontal Scaling (Add Instances)

**Container Apps auto-scales based on:**
- HTTP concurrency: 50 requests/replica
- CPU: > 70% average
- Memory: > 80% average

**Current config:**
```yaml
minReplicas: 0
maxReplicas: 10
```

**At 1000 concurrent users:** Estimated 5-7 replicas needed.

---

## 🎯 Next Steps

### Week 1: Pre-Azure Preparation
- [ ] Fix all Priority 1 security issues in TODO.md
- [ ] Generate strong secrets (SECRET_KEY, ENCRYPTION_KEY)
- [ ] Update Dockerfile with production optimizations
- [ ] Create GitHub repository secrets for CI/CD
- [ ] Write Bicep/Terraform templates for infrastructure
- [ ] Document environment variables mapping

### Week 2: Azure Infrastructure
- [ ] Create Azure resource group
- [ ] Deploy PostgreSQL, Redis, Storage, Key Vault
- [ ] Provision Azure OpenAI and deploy models
- [ ] Create AI Search service and indexes
- [ ] Set up Application Insights
- [ ] Create Container Registry

### Week 3: Application Deployment
- [ ] Build and push backend Docker image to ACR
- [ ] Deploy Container App with managed identity
- [ ] Configure Key Vault access policies
- [ ] Run database migrations
- [ ] Deploy Static Web App for frontend
- [ ] Configure environment variables

### Week 4: Domain & Finalization
- [ ] Add custom domain tuel.ai to Static Web App
- [ ] Configure api.tuel.ai subdomain for Container App
- [ ] Verify SSL certificates provisioned
- [ ] Set up monitoring dashboards
- [ ] Configure budget alerts
- [ ] Perform end-to-end testing
- [ ] Update omerakben.com portfolio with project link

---

## 📚 Additional Resources

**Official Documentation:**
- [Azure Static Web Apps - Next.js](https://learn.microsoft.com/en-us/azure/static-web-apps/deploy-nextjs-hybrid)
- [Azure Container Apps - FastAPI](https://learn.microsoft.com/en-us/azure/container-apps/tutorial-deploy-first-app-cli)
- [Azure PostgreSQL Flexible Server](https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/)
- [Azure OpenAI Service](https://learn.microsoft.com/en-us/azure/ai-services/openai/)
- [Azure AI Search](https://learn.microsoft.com/en-us/azure/search/)

**Cost Calculators:**
- [Azure Pricing Calculator](https://azure.microsoft.com/pricing/calculator/)
- [OpenAI Token Pricing](https://openai.com/pricing)

**Support:**
- Azure Support: https://azure.microsoft.com/support/
- Community: https://stackoverflow.com/questions/tagged/azure

---

## 🚨 Production Readiness Gates

**DO NOT DEPLOY TO PRODUCTION UNTIL:**

✅ All 9 Priority 1 items from TODO.md are resolved
✅ Secrets are stored in Azure Key Vault (not .env files)
✅ Database is PostgreSQL (not SQLite)
✅ Redis cache is Azure Redis (not in-memory dict)
✅ CORS is restricted to tuel.ai domain only
✅ SSL certificates are active on all domains
✅ Application Insights is receiving telemetry
✅ Health endpoints return 200 OK
✅ Budget alerts are configured

---

**Status:** 🟡 READY FOR INFRASTRUCTURE PROVISIONING
**Next Action:** Review and approve architecture, then proceed with Week 1 tasks

# Azure Deployment Quick Start Guide

## Prerequisites

Before deploying to Azure, ensure you have:

- [ ] Azure CLI installed (`brew install azure-cli` on macOS)
- [ ] Azure subscription with owner/contributor permissions
- [ ] GitHub account with repository access
- [ ] Domain tuel.ai configured in GoDaddy
- [ ] All Priority 1 security items from TODO.md completed

## Step 1: Install Azure CLI (if not installed)

```bash
# macOS
brew install azure-cli

# Verify installation
az --version
```

## Step 2: Login to Azure

```bash
az login

# List subscriptions
az account list --output table

# Set active subscription (if you have multiple)
az account set --subscription "YOUR_SUBSCRIPTION_NAME"
```

## Step 3: Generate Secrets

Generate strong secrets for production:

```bash
# SECRET_KEY (64 characters)
openssl rand -hex 32

# ENCRYPTION_KEY (64 characters)
openssl rand -hex 32

# PostgreSQL Admin Password (strong password)
openssl rand -base64 24
```

**⚠️ IMPORTANT:** Save these securely! You'll need them for deployment.

## Step 4: Deploy Infrastructure

```bash
cd infrastructure/scripts

# Make deploy script executable
chmod +x deploy.sh

# Deploy to development first (for testing)
./deploy.sh dev

# Once validated, deploy to production
./deploy.sh prod
```

The script will:
1. Create Azure resource group
2. Validate Bicep templates
3. Deploy all Azure resources (~15 minutes)
4. Output connection strings and URLs

## Step 5: Build and Push Docker Image

```bash
# Get ACR name from deployment output
ACR_NAME="<from-deployment-output>"

# Login to Azure Container Registry
az acr login --name $ACR_NAME

# Build and push backend image
cd ../chatbot-backend
az acr build --registry $ACR_NAME \
  --image tuel-ai-backend:latest \
  --file Dockerfile .
```

## Step 6: Run Database Migrations

```bash
# Get database connection string from deployment output
export DATABASE_URL="postgresql://tueladmin:<password>@<postgres-fqdn>:5432/tuel_ai_db?sslmode=require"

# Run migrations
cd chatbot-backend
alembic upgrade head
```

## Step 7: Configure Static Web App

The Static Web App is automatically connected to your GitHub repository.

**GitHub Actions workflow** is auto-generated at:
`.github/workflows/azure-static-web-apps-*.yml`

Push to `main` branch to trigger automatic deployment.

## Step 8: Configure Custom Domain (tuel.ai)

### In Azure Portal:

1. Navigate to Static Web App
2. Go to "Custom domains"
3. Click "Add" → "Custom domain on other DNS"
4. Copy the validation TXT record

### In GoDaddy:

1. Login to GoDaddy DNS Manager
2. Navigate to tuel.ai domain
3. Add DNS records:

| Type  | Name     | Value                            | TTL  |
| ----- | -------- | -------------------------------- | ---- |
| TXT   | _dnsauth | `<validation-token-from-azure>`  | 3600 |
| CNAME | www      | `<swa-name>.azurestaticapps.net` | 3600 |
| A     | @        | `<static-web-app-ip>`            | 600  |

4. Wait 24-48 hours for SSL certificate provisioning

## Step 9: Configure GitHub Secrets (for CI/CD)

Go to your GitHub repository → Settings → Secrets and variables → Actions

Add these secrets:

```
AZURE_CREDENTIALS          # Service principal JSON (see below)
ACR_USERNAME               # From: az acr credential show --name <acr-name>
ACR_PASSWORD               # From: az acr credential show --name <acr-name>
DATABASE_URL               # PostgreSQL connection string
AZURE_OPENAI_API_KEY       # From Azure Portal
AZURE_SEARCH_ADMIN_KEY     # From Azure Portal
```

### Create Service Principal for GitHub Actions:

```bash
# Get subscription ID
SUBSCRIPTION_ID=$(az account show --query id -o tsv)

# Create service principal
az ad sp create-for-rbac \
  --name "tuel-ai-github-actions" \
  --role contributor \
  --scopes /subscriptions/$SUBSCRIPTION_ID/resourceGroups/rg-tuel-ai-prod \
  --sdk-auth
```

Copy the JSON output to `AZURE_CREDENTIALS` secret.

## Step 10: Verify Deployment

### Backend Health Check:

```bash
curl https://<container-app-fqdn>/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "tuel-ai-chatbot-builder",
  "version": "1.0.0"
}
```

### Frontend:

Visit: `https://<static-web-app-url>` or `https://tuel.ai` (after DNS propagation)

### Monitor Logs:

```bash
# Container App logs
az containerapp logs show \
  --name ca-tuel-ai-prod-backend \
  --resource-group rg-tuel-ai-prod \
  --follow

# View in Azure Portal
# Navigate to: Application Insights → Logs
```

## Step 11: Set Budget Alerts

```bash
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

## Troubleshooting

### Container App not starting?

```bash
# Check logs
az containerapp logs show \
  --name ca-tuel-ai-prod-backend \
  --resource-group rg-tuel-ai-prod \
  --tail 100

# Check revision status
az containerapp revision list \
  --name ca-tuel-ai-prod-backend \
  --resource-group rg-tuel-ai-prod \
  --output table
```

### Database connection issues?

```bash
# Test connection from local machine
psql "postgresql://tueladmin:<password>@<postgres-fqdn>:5432/tuel_ai_db?sslmode=require" -c "SELECT version();"

# Check firewall rules
az postgres flexible-server firewall-rule list \
  --resource-group rg-tuel-ai-prod \
  --name psql-tuel-ai-prod
```

### Static Web App not deploying?

- Check GitHub Actions workflow status
- Verify `staticwebapp.config.json` exists in frontend directory
- Ensure build command in workflow matches: `npm run build`
- Check output location is set to `out` (Next.js export)

### OpenAI API errors?

```bash
# Check deployment status
az cognitiveservices account deployment list \
  --resource-group rg-tuel-ai-prod \
  --name openai-tuel-ai \
  --output table

# Get API endpoint and key
az cognitiveservices account show \
  --resource-group rg-tuel-ai-prod \
  --name openai-tuel-ai \
  --query properties.endpoint -o tsv

az cognitiveservices account keys list \
  --resource-group rg-tuel-ai-prod \
  --name openai-tuel-ai
```

## Monitoring Dashboard

Access Application Insights:

```
https://portal.azure.com/#@/resource/subscriptions/<sub-id>/resourceGroups/rg-tuel-ai-prod/providers/microsoft.insights/components/appi-tuel-ai-prod
```

Key metrics to monitor:
- Request volume & response times
- Error rates by endpoint
- OpenAI API usage & costs
- Database CPU & connections
- Redis memory usage

## Cost Management

View current costs:

```bash
az consumption usage list \
  --start-date $(date -v-30d +%Y-%m-%d) \
  --end-date $(date +%Y-%m-%d) \
  --output table
```

Or visit Azure Portal → Cost Management + Billing

## Useful Commands

```bash
# List all resources in resource group
az resource list --resource-group rg-tuel-ai-prod --output table

# Delete entire environment (CAREFUL!)
az group delete --name rg-tuel-ai-dev --yes --no-wait

# Scale Container App manually
az containerapp update \
  --name ca-tuel-ai-prod-backend \
  --resource-group rg-tuel-ai-prod \
  --min-replicas 1 \
  --max-replicas 20

# Update Container App with new image
az containerapp update \
  --name ca-tuel-ai-prod-backend \
  --resource-group rg-tuel-ai-prod \
  --image <acr-name>.azurecr.io/tuel-ai-backend:v2.0
```

## Production Checklist

Before going live:

- [ ] All Priority 1 TODO items resolved
- [ ] Secrets stored in Key Vault (not environment variables)
- [ ] Custom domain (tuel.ai) configured with SSL
- [ ] Budget alerts configured
- [ ] Application Insights dashboard created
- [ ] Database backups verified
- [ ] CI/CD pipeline tested
- [ ] Load testing performed
- [ ] Security scan completed
- [ ] Documentation updated on omerakben.com

## Support

- **Azure Support:** https://azure.microsoft.com/support/
- **Documentation:** See `AZURE_ARCHITECTURE.md`
- **Issues:** GitHub repository issues

---

**Next:** Update your portfolio (omerakben.com) with the live demo link!

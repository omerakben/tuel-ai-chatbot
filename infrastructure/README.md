# Azure Infrastructure

This directory contains all Infrastructure as Code (IaC) for deploying the Tuel AI Chatbot to Microsoft Azure.

## 📁 Directory Structure

```
infrastructure/
├── main.bicep                      # Main orchestrator template
├── modules/                        # Bicep modules (one per Azure service)
│   ├── app-insights.bicep         # Application Insights monitoring
│   ├── ai-search.bicep            # Azure AI Search for vector store
│   ├── container-app.bicep        # Container Apps for FastAPI backend
│   ├── key-vault.bicep            # Key Vault for secrets management
│   ├── openai.bicep               # Azure OpenAI Service
│   ├── postgres.bicep             # PostgreSQL Flexible Server
│   ├── redis.bicep                # Azure Cache for Redis
│   ├── static-web-app.bicep       # Static Web Apps for Next.js frontend
│   └── storage.bicep              # Blob Storage for file uploads
├── parameters/                     # Environment-specific parameters
│   ├── dev.parameters.json        # Development environment
│   ├── staging.parameters.json    # Staging environment (optional)
│   └── prod.parameters.json       # Production environment
└── scripts/                        # Deployment automation
    └── deploy.sh                  # Main deployment script
```

## 🚀 Quick Start

### Prerequisites

1. **Azure CLI installed:**

   ```bash
   brew install azure-cli
   az --version  # Verify installation
   ```

2. **Azure subscription with permissions:**
   - Owner or Contributor role
   - Ability to create resource groups

3. **Login to Azure:**

   ```bash
   az login
   az account list --output table
   az account set --subscription "YOUR_SUBSCRIPTION_NAME"
   ```

### Deploy Development Environment

```bash
cd infrastructure/scripts
./deploy.sh dev
```

This will:

- Create resource group: `rg-tuel-ai-dev`
- Generate random secrets automatically
- Deploy all Azure resources
- Output connection strings and URLs

### Deploy Production Environment

```bash
# First, ensure you have production secrets ready
cd infrastructure/scripts
./deploy.sh prod
```

**⚠️ Important:** Production deployment requires pre-configured secrets in Azure Key Vault.

## 🔧 Configuration

### Environment Parameters

Edit parameter files in `parameters/` directory:

- **`dev.parameters.json`**: Development (auto-generates secrets)
- **`prod.parameters.json`**: Production (references Key Vault)

### Required Secrets

For production deployment, store these in Azure Key Vault:

| Secret Name               | Description         | Example                     |
| ------------------------- | ------------------- | --------------------------- |
| `SECRET-KEY`              | JWT signing key     | 64-character hex string     |
| `ENCRYPTION-KEY`          | BYOK encryption key | 64-character hex string     |
| `postgres-admin-password` | PostgreSQL password | Strong password (20+ chars) |

**Generate secrets:**

```bash
# SECRET_KEY
openssl rand -hex 32

# ENCRYPTION_KEY
openssl rand -hex 32

# PostgreSQL password
openssl rand -base64 24
```

## 📋 Deployment Checklist

Before deploying to production:

- [ ] All Priority 1 security items from `../TODO.md` resolved
- [ ] Secrets generated and stored securely
- [ ] Azure subscription quota verified
- [ ] Domain `tuel.ai` accessible in GoDaddy
- [ ] Reviewed cost estimates (~$222-497/month)
- [ ] GitHub repository secrets configured
- [ ] Bicep templates validated locally

## 🏗️ Architecture Overview

### Services Deployed

| Service            | Purpose          | Cost (prod) |
| ------------------ | ---------------- | ----------- |
| Static Web Apps    | Next.js frontend | $9/mo       |
| Container Apps     | FastAPI backend  | $50-150/mo  |
| PostgreSQL         | Database         | $12-25/mo   |
| Redis              | Cache            | $16/mo      |
| Azure OpenAI       | AI models        | $50-200/mo  |
| AI Search          | Vector store     | $75/mo      |
| Blob Storage       | File uploads     | $5-10/mo    |
| Key Vault          | Secrets          | $0.03/mo    |
| App Insights       | Monitoring       | $0-5/mo     |
| Container Registry | Docker images    | $5/mo       |

**Total:** $222-497/month (scales with usage)

## 🔍 Validation

### Validate Bicep Templates

```bash
cd infrastructure

# Validate main template
az deployment group validate \
  --resource-group rg-tuel-ai-dev \
  --template-file main.bicep \
  --parameters @parameters/dev.parameters.json
```

### What-If Analysis

Preview changes before deployment:

```bash
az deployment group what-if \
  --resource-group rg-tuel-ai-dev \
  --template-file main.bicep \
  --parameters @parameters/dev.parameters.json
```

## 📊 Deployment Outputs

After successful deployment, the script outputs:

```
Frontend URL:        https://<swa-name>.azurestaticapps.net
Backend API URL:     https://<container-app-fqdn>
PostgreSQL Server:   <postgres-fqdn>
Redis Cache:         <redis-hostname>
Key Vault:           kv-tuel-ai-<env>
Container Registry:  <acr-name>
OpenAI Endpoint:     https://<openai-name>.openai.azure.com
AI Search:           https://<search-name>.search.windows.net
```

All connection strings are saved to: `deployment-info-<env>.txt`

## 🔄 Update Deployment

To update existing infrastructure:

```bash
cd infrastructure/scripts
./deploy.sh prod
```

Bicep deployment is **idempotent** - it only updates changed resources.

## 🧹 Cleanup

**⚠️ WARNING:** This deletes ALL resources and data!

```bash
# Delete development environment
az group delete --name rg-tuel-ai-dev --yes --no-wait

# Delete production environment (DANGEROUS!)
az group delete --name rg-tuel-ai-prod --yes --no-wait
```

## 🐛 Troubleshooting

### Deployment Fails with "Quota Exceeded"

Increase your subscription quota or choose a different region:

```bash
# Check quota
az vm list-usage --location eastus --output table

# Try different region
# Edit parameters file: "location": "westus2"
```

### "Resource Name Already Exists"

Resource names must be globally unique (e.g., Storage Account, Container Registry).

**Solution:** Edit `main.bicep` to customize resource names.

### Bicep Validation Errors

```bash
# Install Bicep CLI
az bicep upgrade

# Lint templates
az bicep build --file main.bicep
```

### Container App Not Starting

Check logs:

```bash
az containerapp logs show \
  --name ca-tuel-ai-prod-backend \
  --resource-group rg-tuel-ai-prod \
  --follow
```

## 📚 Additional Resources

- **Main Architecture Doc:** `../AZURE_ARCHITECTURE.md`
- **Quick Start Guide:** `../AZURE_QUICKSTART.md`
- **Deployment Summary:** `../AZURE_DELIVERY_SUMMARY.md`
- **Production TODO:** `../TODO.md`

### Azure Documentation

- [Bicep Documentation](https://learn.microsoft.com/azure/azure-resource-manager/bicep/)
- [Container Apps](https://learn.microsoft.com/azure/container-apps/)
- [Static Web Apps](https://learn.microsoft.com/azure/static-web-apps/)
- [Azure OpenAI](https://learn.microsoft.com/azure/ai-services/openai/)

### Tools

- [Azure Pricing Calculator](https://azure.microsoft.com/pricing/calculator/)
- [Bicep Playground](https://aka.ms/bicepdemo)
- [Azure Architecture Center](https://learn.microsoft.com/azure/architecture/)

## 🆘 Support

For deployment issues:

1. Check `AZURE_QUICKSTART.md` troubleshooting section
2. Review Azure Portal → Activity Log
3. Check Application Insights logs
4. GitHub Issues: [Your Repository]

---

**Last Updated:** November 2024
**Author:** Omer Akben
**Project:** Tuel AI Chatbot

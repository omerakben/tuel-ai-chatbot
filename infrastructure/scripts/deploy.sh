#!/bin/bash
# Azure Infrastructure Deployment Script for Tuel AI Chatbot
# Usage: ./deploy.sh [dev|staging|prod]

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if environment is provided
if [ -z "$1" ]; then
    echo -e "${RED}Error: Environment not specified${NC}"
    echo "Usage: ./deploy.sh [dev|staging|prod]"
    exit 1
fi

ENVIRONMENT=$1
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")"
PARAM_FILE="$INFRA_DIR/parameters/${ENVIRONMENT}.parameters.json"

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|prod)$ ]]; then
    echo -e "${RED}Error: Invalid environment. Must be dev, staging, or prod${NC}"
    exit 1
fi

# Check if parameter file exists
if [ ! -f "$PARAM_FILE" ]; then
    echo -e "${RED}Error: Parameter file not found: $PARAM_FILE${NC}"
    exit 1
fi

# Resource group name
RESOURCE_GROUP="rg-tuel-ai-${ENVIRONMENT}"
LOCATION="eastus"

echo -e "${GREEN}╔════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   Tuel AI Chatbot - Azure Deployment              ║${NC}"
echo -e "${GREEN}║   Environment: ${ENVIRONMENT}                                ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════╝${NC}"
echo ""

# Login check
echo -e "${YELLOW}[1/6] Checking Azure CLI login...${NC}"
if ! az account show &>/dev/null; then
    echo -e "${RED}Not logged in. Please run: az login${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Logged in${NC}"
echo ""

# Get subscription info
SUBSCRIPTION_ID=$(az account show --query id -o tsv)
SUBSCRIPTION_NAME=$(az account show --query name -o tsv)
echo "Subscription: $SUBSCRIPTION_NAME ($SUBSCRIPTION_ID)"
echo ""

# Confirm deployment
read -p "$(echo -e ${YELLOW}"Deploy to $ENVIRONMENT environment? (y/N): "${NC})" -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Deployment cancelled."
    exit 0
fi
echo ""

# Create resource group
echo -e "${YELLOW}[2/6] Creating resource group...${NC}"
if az group show --name "$RESOURCE_GROUP" &>/dev/null; then
    echo -e "${GREEN}✓ Resource group already exists${NC}"
else
    az group create --name "$RESOURCE_GROUP" --location "$LOCATION" --output none
    echo -e "${GREEN}✓ Resource group created${NC}"
fi
echo ""

# Generate secrets if dev environment
if [ "$ENVIRONMENT" == "dev" ]; then
    echo -e "${YELLOW}[3/6] Generating development secrets...${NC}"

    # Generate random keys
    SECRET_KEY=$(openssl rand -hex 32)
    ENCRYPTION_KEY=$(openssl rand -hex 32)
    POSTGRES_PASSWORD=$(openssl rand -base64 24)

    echo "SECRET_KEY: $SECRET_KEY"
    echo "ENCRYPTION_KEY: $ENCRYPTION_KEY"
    echo "POSTGRES_PASSWORD: $POSTGRES_PASSWORD"
    echo ""
    echo -e "${YELLOW}⚠️  Save these secrets securely!${NC}"
    echo ""

    # Update parameter file
    jq --arg sk "$SECRET_KEY" \
       --arg ek "$ENCRYPTION_KEY" \
       --arg pp "$POSTGRES_PASSWORD" \
       '.parameters.secretKey.value = $sk | .parameters.encryptionKey.value = $ek | .parameters.postgresAdminPassword.value = $pp' \
       "$PARAM_FILE" > "$PARAM_FILE.tmp" && mv "$PARAM_FILE.tmp" "$PARAM_FILE"

    echo -e "${GREEN}✓ Secrets generated and updated in parameter file${NC}"
else
    echo -e "${YELLOW}[3/6] Using secrets from Key Vault for $ENVIRONMENT...${NC}"
    echo -e "${GREEN}✓ Production secrets will be retrieved from Key Vault${NC}"
fi
echo ""

# Validate Bicep template
echo -e "${YELLOW}[4/6] Validating Bicep template...${NC}"
if az deployment group validate \
    --resource-group "$RESOURCE_GROUP" \
    --template-file "$INFRA_DIR/main.bicep" \
    --parameters "@$PARAM_FILE" \
    --output none 2>/dev/null; then
    echo -e "${GREEN}✓ Template validation passed${NC}"
else
    echo -e "${RED}✗ Template validation failed${NC}"
    echo "Run with --debug flag for details"
    exit 1
fi
echo ""

# Deploy infrastructure
echo -e "${YELLOW}[5/6] Deploying Azure infrastructure...${NC}"
echo "This may take 10-15 minutes..."
echo ""

DEPLOYMENT_NAME="tuel-ai-${ENVIRONMENT}-$(date +%Y%m%d-%H%M%S)"

if az deployment group create \
    --name "$DEPLOYMENT_NAME" \
    --resource-group "$RESOURCE_GROUP" \
    --template-file "$INFRA_DIR/main.bicep" \
    --parameters "@$PARAM_FILE" \
    --output json > deployment-output.json; then

    echo ""
    echo -e "${GREEN}✓ Deployment completed successfully${NC}"
else
    echo -e "${RED}✗ Deployment failed${NC}"
    exit 1
fi
echo ""

# Extract outputs
echo -e "${YELLOW}[6/6] Extracting deployment outputs...${NC}"

STATIC_WEB_APP_URL=$(jq -r '.properties.outputs.staticWebAppUrl.value' deployment-output.json)
CONTAINER_APP_FQDN=$(jq -r '.properties.outputs.containerAppFqdn.value' deployment-output.json)
POSTGRES_FQDN=$(jq -r '.properties.outputs.postgresServerFqdn.value' deployment-output.json)
REDIS_HOSTNAME=$(jq -r '.properties.outputs.redisHostname.value' deployment-output.json)
KEY_VAULT_NAME=$(jq -r '.properties.outputs.keyVaultName.value' deployment-output.json)
ACR_NAME=$(jq -r '.properties.outputs.containerRegistryName.value' deployment-output.json)
OPENAI_ENDPOINT=$(jq -r '.properties.outputs.openAiEndpoint.value' deployment-output.json)
SEARCH_ENDPOINT=$(jq -r '.properties.outputs.searchEndpoint.value' deployment-output.json)
APPINSIGHTS_CONN=$(jq -r '.properties.outputs.appInsightsConnectionString.value' deployment-output.json)

echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║            Deployment Summary                      ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════╝${NC}"
echo ""
echo "Frontend URL:        https://$STATIC_WEB_APP_URL"
echo "Backend API URL:     https://$CONTAINER_APP_FQDN"
echo "PostgreSQL Server:   $POSTGRES_FQDN"
echo "Redis Cache:         $REDIS_HOSTNAME"
echo "Key Vault:           $KEY_VAULT_NAME"
echo "Container Registry:  $ACR_NAME"
echo "OpenAI Endpoint:     $OPENAI_ENDPOINT"
echo "AI Search:           $SEARCH_ENDPOINT"
echo ""

# Save outputs to file
cat > deployment-info-${ENVIRONMENT}.txt << EOF
Tuel AI Chatbot - ${ENVIRONMENT} Deployment Info
Generated: $(date)

Frontend URL:              https://$STATIC_WEB_APP_URL
Backend API URL:           https://$CONTAINER_APP_FQDN
PostgreSQL Server:         $POSTGRES_FQDN
Redis Cache:               $REDIS_HOSTNAME
Key Vault:                 $KEY_VAULT_NAME
Container Registry:        $ACR_NAME
OpenAI Endpoint:           $OPENAI_ENDPOINT
AI Search Endpoint:        $SEARCH_ENDPOINT
Application Insights:      (see portal)

Next Steps:
1. Build and push backend Docker image to ACR: $ACR_NAME
2. Run database migrations
3. Configure custom domain in Static Web Apps (if prod)
4. Update DNS records in GoDaddy
5. Configure GitHub Actions secrets
EOF

echo -e "${GREEN}✓ Deployment info saved to deployment-info-${ENVIRONMENT}.txt${NC}"
echo ""

# Cleanup
rm -f deployment-output.json

echo -e "${GREEN}╔════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║            Next Steps                              ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════╝${NC}"
echo ""
echo "1. Build and push Docker image:"
echo "   cd ../chatbot-backend"
echo "   az acr login --name $ACR_NAME"
echo "   az acr build --registry $ACR_NAME --image tuel-ai-backend:latest ."
echo ""
echo "2. Run database migrations:"
echo "   DATABASE_URL=postgresql://tueladmin@$POSTGRES_FQDN:5432/tuel_ai_db?sslmode=require"
echo "   alembic upgrade head"
echo ""
echo "3. Configure GitHub repository secrets (for CI/CD):"
echo "   AZURE_CREDENTIALS"
echo "   ACR_USERNAME"
echo "   ACR_PASSWORD"
echo "   DATABASE_URL"
echo ""
echo "4. Monitor deployment in Azure Portal:"
echo "   https://portal.azure.com/#@/resource/subscriptions/$SUBSCRIPTION_ID/resourceGroups/$RESOURCE_GROUP"
echo ""
echo -e "${GREEN}Deployment complete!${NC}"

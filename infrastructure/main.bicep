// Main Bicep template for Tuel AI Chatbot infrastructure
// Orchestrates all Azure resources for production deployment

targetScope = 'resourceGroup'

@description('Environment name (dev, staging, prod)')
@allowed(['dev', 'staging', 'prod'])
param environment string = 'prod'

@description('Azure region for resources')
param location string = resourceGroup().location

@description('Application name prefix')
param appName string = 'tuel-ai'

@description('PostgreSQL administrator username')
@secure()
param postgresAdminUsername string

@description('PostgreSQL administrator password')
@secure()
param postgresAdminPassword string

@description('Encryption key for BYOK features')
@secure()
param encryptionKey string

@description('Secret key for JWT tokens')
@secure()
param secretKey string

@description('Custom domain for frontend (e.g., tuel.ai)')
param customDomain string = ''

@description('Tags to apply to all resources')
param tags object = {
  Environment: environment
  Application: 'Tuel AI Chatbot'
  ManagedBy: 'Bicep'
}

// ============================================
// Variables
// ============================================

var resourcePrefix = '${appName}-${environment}'
var containerAppEnvName = 'cae-${resourcePrefix}'
var containerAppName = 'ca-${resourcePrefix}-backend'
var staticWebAppName = 'swa-${resourcePrefix}'
var postgresServerName = 'psql-${resourcePrefix}'
var redisName = 'redis-${resourcePrefix}'
var keyVaultName = 'kv-${take(replace(resourcePrefix, '-', ''), 20)}'
var storageAccountName = 'st${take(replace(resourcePrefix, '-', ''), 20)}'
var containerRegistryName = 'cr${take(replace(resourcePrefix, '-', ''), 20)}'
var openAiAccountName = 'openai-${resourcePrefix}'
var searchServiceName = 'srch-${resourcePrefix}'
var appInsightsName = 'appi-${resourcePrefix}'
var logAnalyticsName = 'log-${resourcePrefix}'

// ============================================
// Log Analytics Workspace
// ============================================

resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: logAnalyticsName
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

// ============================================
// Application Insights
// ============================================

module appInsights 'modules/app-insights.bicep' = {
  name: 'appInsights-deployment'
  params: {
    appInsightsName: appInsightsName
    location: location
    tags: tags
    workspaceResourceId: logAnalytics.id
  }
}

// ============================================
// Key Vault
// ============================================

module keyVault 'modules/key-vault.bicep' = {
  name: 'keyVault-deployment'
  params: {
    keyVaultName: keyVaultName
    location: location
    tags: tags
    secretKey: secretKey
    encryptionKey: encryptionKey
  }
}

// ============================================
// Storage Account
// ============================================

module storage 'modules/storage.bicep' = {
  name: 'storage-deployment'
  params: {
    storageAccountName: storageAccountName
    location: location
    tags: tags
  }
}

// ============================================
// PostgreSQL Flexible Server
// ============================================

module postgres 'modules/postgres.bicep' = {
  name: 'postgres-deployment'
  params: {
    serverName: postgresServerName
    location: location
    tags: tags
    administratorLogin: postgresAdminUsername
    administratorPassword: postgresAdminPassword
    databaseName: 'tuel_ai_db'
    skuName: environment == 'prod' ? 'Standard_B1ms' : 'Standard_B1ms'
    storageSizeGB: environment == 'prod' ? 32 : 32
  }
}

// ============================================
// Redis Cache
// ============================================

module redis 'modules/redis.bicep' = {
  name: 'redis-deployment'
  params: {
    redisName: redisName
    location: location
    tags: tags
    skuName: environment == 'prod' ? 'Basic' : 'Basic'
    skuFamily: 'C'
    skuCapacity: 0
  }
}

// ============================================
// Container Registry
// ============================================

resource containerRegistry 'Microsoft.ContainerRegistry/registries@2023-01-01-preview' = {
  name: containerRegistryName
  location: location
  tags: tags
  sku: {
    name: 'Basic'
  }
  properties: {
    adminUserEnabled: true
    publicNetworkAccess: 'Enabled'
  }
}

// ============================================
// Azure OpenAI
// ============================================

module openAi 'modules/openai.bicep' = {
  name: 'openai-deployment'
  params: {
    accountName: openAiAccountName
    location: location
    tags: tags
    deployments: [
      {
        name: 'gpt-4o'
        modelName: 'gpt-4o'
        modelVersion: '2024-05-13'
        capacity: 10
      }
      {
        name: 'gpt-35-turbo'
        modelName: 'gpt-35-turbo'
        modelVersion: '0125'
        capacity: 30
      }
      {
        name: 'text-embedding-ada-002'
        modelName: 'text-embedding-ada-002'
        modelVersion: '2'
        capacity: 50
      }
    ]
  }
}

// ============================================
// AI Search
// ============================================

module aiSearch 'modules/ai-search.bicep' = {
  name: 'aiSearch-deployment'
  params: {
    searchServiceName: searchServiceName
    location: location
    tags: tags
    sku: environment == 'prod' ? 'basic' : 'free'
  }
}

// ============================================
// Container Apps Environment
// ============================================

resource containerAppEnv 'Microsoft.App/managedEnvironments@2023-05-01' = {
  name: containerAppEnvName
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logAnalytics.properties.customerId
        sharedKey: logAnalytics.listKeys().primarySharedKey
      }
    }
  }
}

// ============================================
// Container App (Backend)
// ============================================

module containerApp 'modules/container-app.bicep' = {
  name: 'containerApp-deployment'
  params: {
    containerAppName: containerAppName
    location: location
    tags: tags
    environmentId: containerAppEnv.id
    containerRegistryName: containerRegistryName
    containerImage: '${containerRegistryName}.azurecr.io/tuel-ai-backend:latest'
    keyVaultName: keyVaultName
    databaseHost: postgres.outputs.serverFqdn
    postgresAdminUsername: postgresAdminUsername
    redisHost: redis.outputs.redisHostname
    storageConnectionString: storage.outputs.connectionString
    openAiEndpoint: openAi.outputs.endpoint
    searchEndpoint: aiSearch.outputs.endpoint
    appInsightsConnectionString: appInsights.outputs.connectionString
  }
  dependsOn: [
    keyVault
    containerRegistry
  ]
}

// ============================================
// Static Web App (Frontend)
// ============================================

module staticWebApp 'modules/static-web-app.bicep' = {
  name: 'staticWebApp-deployment'
  params: {
    staticWebAppName: staticWebAppName
    location: 'eastus2'
    tags: tags
    sku: environment == 'prod' ? 'Standard' : 'Free'
    customDomain: customDomain
    backendApiUrl: containerApp.outputs.fqdn
  }
}

// ============================================
// Outputs
// ============================================

output resourceGroupName string = resourceGroup().name
output staticWebAppUrl string = staticWebApp.outputs.defaultHostname
output staticWebAppCustomDomain string = customDomain
output containerAppFqdn string = containerApp.outputs.fqdn
output postgresServerFqdn string = postgres.outputs.serverFqdn
output redisHostname string = redis.outputs.redisHostname
output keyVaultName string = keyVaultName
output storageAccountName string = storageAccountName
output containerRegistryName string = containerRegistryName
output containerRegistryLoginServer string = containerRegistry.properties.loginServer
output openAiEndpoint string = openAi.outputs.endpoint
output searchEndpoint string = aiSearch.outputs.endpoint
output appInsightsConnectionString string = appInsights.outputs.connectionString
output appInsightsInstrumentationKey string = appInsights.outputs.instrumentationKey

// Azure Static Web App module for Next.js frontend

param staticWebAppName string
param location string
param tags object
param sku string
param customDomain string
param backendApiUrl string

resource staticWebApp 'Microsoft.Web/staticSites@2023-01-01' = {
  name: staticWebAppName
  location: location
  tags: tags
  sku: {
    name: sku
    tier: sku
  }
  properties: {
    buildProperties: {
      appLocation: '/chatbot-frontend'
      apiLocation: ''
      outputLocation: 'out'
      appBuildCommand: 'npm run build'
    }
    repositoryUrl: '' // Will be set via GitHub Actions
    branch: 'main'
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
    provider: 'GitHub'
  }
}

// Add custom domain if specified
resource customDomainResource 'Microsoft.Web/staticSites/customDomains@2023-01-01' = if (!empty(customDomain)) {
  name: customDomain
  parent: staticWebApp
  properties: {}
}

// Configure app settings
resource appSettings 'Microsoft.Web/staticSites/config@2023-01-01' = {
  name: 'appsettings'
  parent: staticWebApp
  properties: {
    NEXT_PUBLIC_API_URL: 'https://${backendApiUrl}'
    NEXT_PUBLIC_APP_URL: empty(customDomain) ? 'https://${staticWebApp.properties.defaultHostname}' : 'https://${customDomain}'
  }
}

output defaultHostname string = staticWebApp.properties.defaultHostname
output id string = staticWebApp.id
output apiKey string = staticWebApp.listSecrets().properties.apiKey

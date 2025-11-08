// Azure Key Vault module

param keyVaultName string
param location string
param tags object
@secure()
param secretKey string
@secure()
param encryptionKey string

resource keyVault 'Microsoft.KeyVault/vaults@2023-02-01' = {
  name: keyVaultName
  location: location
  tags: tags
  properties: {
    sku: {
      family: 'A'
      name: 'standard'
    }
    tenantId: subscription().tenantId
    enableRbacAuthorization: false
    enabledForDeployment: false
    enabledForDiskEncryption: false
    enabledForTemplateDeployment: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    accessPolicies: []
    networkAcls: {
      defaultAction: 'Allow'
      bypass: 'AzureServices'
    }
  }
}

// Store SECRET_KEY
resource secretKeySecret 'Microsoft.KeyVault/vaults/secrets@2023-02-01' = {
  name: 'SECRET-KEY'
  parent: keyVault
  properties: {
    value: secretKey
    contentType: 'text/plain'
  }
}

// Store ENCRYPTION_KEY
resource encryptionKeySecret 'Microsoft.KeyVault/vaults/secrets@2023-02-01' = {
  name: 'ENCRYPTION-KEY'
  parent: keyVault
  properties: {
    value: encryptionKey
    contentType: 'text/plain'
  }
}

output keyVaultName string = keyVault.name
output keyVaultUri string = keyVault.properties.vaultUri

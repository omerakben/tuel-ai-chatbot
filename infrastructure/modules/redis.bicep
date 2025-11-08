// Azure Cache for Redis module

param redisName string
param location string
param tags object
param skuName string
param skuFamily string
param skuCapacity int

resource redis 'Microsoft.Cache/redis@2023-08-01' = {
  name: redisName
  location: location
  tags: tags
  properties: {
    sku: {
      name: skuName
      family: skuFamily
      capacity: skuCapacity
    }
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
    publicNetworkAccess: 'Enabled'
    redisConfiguration: {
      'maxmemory-policy': 'allkeys-lru'
    }
  }
}

output redisHostname string = redis.properties.hostName
output redisPrimaryKey string = redis.listKeys().primaryKey

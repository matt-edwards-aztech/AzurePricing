# Azure Pricing Calculator MCP Server

A remote Model Context Protocol (MCP) server that provides AI agents with access to the Azure Pricing Calculator REST API. This server enables AI systems to query Azure service pricing information across different regions, services, and pricing models.

## Features

- **Remote MCP Server**: Deployed on Azure Functions for global accessibility
- **Azure Pricing API Integration**: Access to real-time Azure service pricing
- **Multi-Currency Support**: Default to GBP with support for other currencies
- **Comprehensive Filtering**: Filter by service, region, pricing type, and more
- **Rate Limiting**: Built-in protection against API abuse
- **Health Monitoring**: Health check endpoints for monitoring
- **Security**: Optional API key authentication

## API Tools

### 1. `get_azure_pricing`
Get Azure service pricing information with comprehensive filtering options.

**Parameters:**
- `serviceName` (optional): Filter by specific Azure service (e.g., "Virtual Machines")
- `serviceFamily` (optional): Filter by service family (e.g., "Compute", "Storage")
- `priceType` (optional): Pricing model - "Consumption", "Reservation", or "Spot"
- `currencyCode` (optional): Currency code (default: "GBP")
- `region` (optional): Azure region ARM name (e.g., "uksouth", "ukwest")
- `skuName` (optional): Filter by SKU name (partial match)
- `meterName` (optional): Filter by meter name (partial match)
- `productName` (optional): Filter by product name (partial match)
- `limit` (optional): Maximum results (1-1000, default: 100)

### 2. `get_azure_service_families`
Get list of available Azure service families (e.g., Compute, Storage, Networking).

### 3. `get_azure_services`
Get list of available Azure services, optionally filtered by service family.

**Parameters:**
- `serviceFamily` (optional): Filter services by service family

### 4. `get_azure_regions`
Get list of available Azure regions.

## Deployment

### Prerequisites

- Azure CLI installed and configured
- Node.js 20.x or later
- Azure Functions Core Tools

### Local Development

1. Clone and install dependencies:
```bash
npm install
```

2. Configure local settings:
```bash
cp local.settings.json.example local.settings.json
# Edit local.settings.json with your configuration
```

3. Build and run locally:
```bash
npm run build
npm start
```

4. Test the health endpoint:
```bash
curl http://localhost:7071/api/health
```

### Azure Deployment

#### Option 1: Using Bicep Templates

1. Deploy infrastructure:
```bash
az group create --name rg-mcp-servers --location uksouth
az deployment group create \
  --resource-group rg-mcp-servers \
  --template-file bicep/main.bicep \
  --parameters functionAppName=azure-pricing-mcp
```

2. Deploy function code:
```bash
npm run build
func azure functionapp publish azure-pricing-mcp
```

#### Option 2: Using Azure DevOps Pipeline

1. Set up the pipeline using `azure-pipelines.yml`
2. Configure the following variables:
   - `azureSubscription`: Your Azure service connection
   - `functionAppName`: Name of your function app
   - `resourceGroupName`: Resource group name

### Configuration

#### Environment Variables

- `MCP_API_KEYS`: Comma-separated list of valid API keys (optional)
- `MCP_SERVER_NAME`: Server identification name
- `MCP_SERVER_VERSION`: Server version

#### Security Configuration

For production deployment:

1. **API Keys**: Set the `MCP_API_KEYS` environment variable with comma-separated API keys
2. **CORS**: Configure appropriate CORS origins in the Bicep template
3. **HTTPS Only**: Ensured by default in the deployment template

## Usage

### Claude Desktop Configuration

Add to your Claude Desktop MCP configuration:

```json
{
  "mcpServers": {
    "azure-pricing": {
      "command": "node",
      "args": ["/path/to/mcp-client.js"],
      "env": {
        "MCP_SERVER_URL": "https://your-function-app.azurewebsites.net/api/mcp",
        "API_KEY": "your-api-key"
      }
    }
  }
}
```

### Direct API Usage

```bash
# Health check
curl https://your-function-app.azurewebsites.net/api/health

# MCP JSON-RPC request
curl -X POST https://your-function-app.azurewebsites.net/api/mcp \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "get_azure_pricing",
      "arguments": {
        "serviceName": "Virtual Machines",
        "region": "uksouth",
        "currencyCode": "GBP",
        "limit": 10
      }
    }
  }'
```

## Example Queries

### Get VM Pricing in UK South
```json
{
  "serviceName": "Virtual Machines",
  "region": "uksouth",
  "currencyCode": "GBP",
  "priceType": "Consumption"
}
```

### Get Storage Pricing
```json
{
  "serviceFamily": "Storage",
  "region": "uksouth",
  "currencyCode": "GBP"
}
```

### Get Reservation Pricing
```json
{
  "priceType": "Reservation",
  "currencyCode": "GBP",
  "limit": 50
}
```

## Monitoring

- **Health Endpoint**: `GET /api/health`
- **Application Insights**: Configured for logging and monitoring
- **Rate Limiting**: 1000 requests per minute per client

## Rate Limits

- **Default**: 1000 requests per minute per client
- **Azure Pricing API**: Up to 1000 records per request
- **Configurable**: Rate limits can be adjusted in the `AuthManager` class

## Development

### Project Structure

```
src/
├── index.ts              # Azure Functions entry point
├── mcp-server.ts         # MCP server implementation
├── azure-pricing-client.ts # Azure Pricing API client
├── auth.ts               # Authentication and rate limiting
├── health.ts             # Health check implementation
└── types.ts              # TypeScript type definitions

bicep/
└── main.bicep            # Azure infrastructure template

azure-pipelines.yml       # CI/CD pipeline
```

### Testing

```bash
npm test
```

### Linting

```bash
npm run lint
```

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## Support

For issues and questions:
- Create an issue in the repository
- Check the health endpoint for service status
- Review Azure Function logs in Application Insights
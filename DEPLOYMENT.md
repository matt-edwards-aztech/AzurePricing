# Deployment Guide

This guide covers deploying the Azure Pricing Calculator MCP Server to Azure Functions.

## Quick Deploy

### Step 1: Create Azure Resources

```bash
# Login to Azure
az login

# Create resource group
az group create --name rg-mcp-servers --location uksouth

# Deploy infrastructure using Bicep
az deployment group create \
  --resource-group rg-mcp-servers \
  --template-file bicep/main.bicep \
  --parameters functionAppName=azure-pricing-mcp-$(date +%s)
```

### Step 2: Deploy Function Code

```bash
# Install dependencies and build
npm install
npm run build

# Deploy to Azure Functions
func azure functionapp publish azure-pricing-mcp-$(date +%s)
```

### Step 3: Configure Environment Variables

```bash
# Set API keys (optional but recommended for production)
az functionapp config appsettings set \
  --name azure-pricing-mcp-$(date +%s) \
  --resource-group rg-mcp-servers \
  --settings MCP_API_KEYS="key1,key2,key3"
```

### Step 4: Verify Deployment

```bash
# Get function app URL
FUNCTION_URL=$(az functionapp show \
  --name azure-pricing-mcp-$(date +%s) \
  --resource-group rg-mcp-servers \
  --query defaultHostName -o tsv)

# Test health endpoint
curl https://$FUNCTION_URL/api/health
```

## Detailed Deployment Options

### Option 1: Azure CLI Deployment

#### 1. Resource Creation

```bash
# Variables
RESOURCE_GROUP="rg-mcp-servers"
LOCATION="uksouth"
FUNCTION_APP_NAME="azure-pricing-mcp-$RANDOM"
STORAGE_ACCOUNT="stmcp$RANDOM"
APP_INSIGHTS="ai-mcp-$RANDOM"

# Create resource group
az group create --name $RESOURCE_GROUP --location $LOCATION

# Create storage account
az storage account create \
  --name $STORAGE_ACCOUNT \
  --resource-group $RESOURCE_GROUP \
  --location $LOCATION \
  --sku Standard_LRS

# Create Application Insights
az monitor app-insights component create \
  --app $APP_INSIGHTS \
  --location $LOCATION \
  --resource-group $RESOURCE_GROUP

# Create Function App
az functionapp create \
  --resource-group $RESOURCE_GROUP \
  --consumption-plan-location $LOCATION \
  --runtime node \
  --runtime-version 20 \
  --functions-version 4 \
  --name $FUNCTION_APP_NAME \
  --storage-account $STORAGE_ACCOUNT \
  --app-insights $APP_INSIGHTS
```

#### 2. Code Deployment

```bash
# Build the project
npm run build

# Deploy using Azure Functions Core Tools
func azure functionapp publish $FUNCTION_APP_NAME
```

### Option 2: Using Bicep Templates

```bash
# Deploy everything at once
az deployment group create \
  --resource-group rg-mcp-servers \
  --template-file bicep/main.bicep \
  --parameters @bicep/parameters.json
```

### Option 3: Azure DevOps Pipeline

1. **Create Service Connection**: Set up Azure service connection in Azure DevOps
2. **Import Pipeline**: Import `azure-pipelines.yml`
3. **Configure Variables**:
   - `azureSubscription`: Service connection name
   - `functionAppName`: Your function app name
   - `resourceGroupName`: Resource group name

## Configuration

### Environment Variables

Set these in Azure Function App Configuration:

```bash
# Required
FUNCTIONS_WORKER_RUNTIME=node
WEBSITE_NODE_DEFAULT_VERSION=~20

# Optional - for enhanced security
MCP_API_KEYS=your-comma-separated-api-keys

# Monitoring
APPINSIGHTS_INSTRUMENTATIONKEY=your-app-insights-key
```

### CORS Configuration

For web-based MCP clients:

```bash
az functionapp cors add \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --allowed-origins https://claude.ai https://your-domain.com
```

### Custom Domain (Optional)

```bash
# Add custom domain
az functionapp config hostname add \
  --webapp-name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --hostname mcp.yourdomain.com

# Bind SSL certificate
az functionapp config ssl bind \
  --certificate-thumbprint $CERT_THUMBPRINT \
  --ssl-type SNI \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP
```

## Security Configuration

### 1. API Key Setup

```bash
# Generate secure API keys
API_KEY_1=$(openssl rand -hex 32)
API_KEY_2=$(openssl rand -hex 32)

# Set in Function App
az functionapp config appsettings set \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --settings MCP_API_KEYS="$API_KEY_1,$API_KEY_2"
```

### 2. Network Security

```bash
# Restrict access to specific IPs (optional)
az functionapp config access-restriction add \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --rule-name "Office IP" \
  --action Allow \
  --ip-address 203.0.113.0/24 \
  --priority 100
```

### 3. Managed Identity (Optional)

```bash
# Enable system-assigned managed identity
az functionapp identity assign \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP
```

## Monitoring Setup

### Application Insights Alerts

```bash
# Create availability test
az monitor app-insights web-test create \
  --resource-group $RESOURCE_GROUP \
  --name "MCP Health Check" \
  --location $LOCATION \
  --web-test-kind ping \
  --url "https://$FUNCTION_APP_NAME.azurewebsites.net/api/health" \
  --frequency 300 \
  --timeout 30
```

### Log Analytics Queries

Common queries for monitoring:

```kusto
// Function execution times
FunctionAppLogs
| where FunctionName == "mcp"
| summarize avg(DurationMs) by bin(TimeGenerated, 5m)

// Error rate
FunctionAppLogs
| where Level == "Error"
| summarize count() by bin(TimeGenerated, 1h)

// Rate limiting events
traces
| where message contains "Rate limit exceeded"
| summarize count() by bin(timestamp, 1h)
```

## Scaling Configuration

### Consumption Plan (Default)
- Automatic scaling
- Pay per execution
- 10-minute timeout limit

### Premium Plan (For High Load)

```bash
# Create Premium plan
az functionapp plan create \
  --resource-group $RESOURCE_GROUP \
  --name premium-plan \
  --location $LOCATION \
  --sku EP1

# Update function app to use Premium plan
az functionapp update \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --plan premium-plan
```

## Backup and Recovery

### Code Backup

```bash
# Download function app settings
az functionapp config appsettings list \
  --name $FUNCTION_APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --output json > settings-backup.json

# Download function app source
func azure functionapp fetch-app-settings $FUNCTION_APP_NAME
```

### Data Backup

```bash
# Backup Application Insights data
# (Use continuous export or Azure Monitor APIs)
```

## Troubleshooting

### Common Issues

1. **Function not starting**:
   ```bash
   # Check logs
   az functionapp log tail --name $FUNCTION_APP_NAME --resource-group $RESOURCE_GROUP
   ```

2. **CORS errors**:
   ```bash
   # Check CORS settings
   az functionapp cors show --name $FUNCTION_APP_NAME --resource-group $RESOURCE_GROUP
   ```

3. **Authentication failures**:
   ```bash
   # Verify API keys
   az functionapp config appsettings list --name $FUNCTION_APP_NAME --resource-group $RESOURCE_GROUP
   ```

### Diagnostic Commands

```bash
# Function app status
az functionapp show --name $FUNCTION_APP_NAME --resource-group $RESOURCE_GROUP --query state

# Recent logs
az functionapp log tail --name $FUNCTION_APP_NAME --resource-group $RESOURCE_GROUP

# Performance metrics
az monitor metrics list \
  --resource "/subscriptions/{subscription}/resourceGroups/$RESOURCE_GROUP/providers/Microsoft.Web/sites/$FUNCTION_APP_NAME" \
  --metric "FunctionExecutionCount,FunctionExecutionUnits"
```

## Cost Optimization

### Monitoring Costs

```bash
# Set up budget alerts
az consumption budget create \
  --resource-group $RESOURCE_GROUP \
  --budget-name "MCP Server Budget" \
  --amount 50 \
  --time-grain Monthly \
  --start-date 2024-01-01T00:00:00Z \
  --end-date 2024-12-31T23:59:59Z
```

### Cost-Saving Tips

1. **Use Consumption Plan** for variable workloads
2. **Monitor function execution units** in Application Insights
3. **Implement caching** for frequently requested data
4. **Set appropriate timeout values** to avoid long-running functions
5. **Use reserved instances** for Premium plans if usage is predictable

## Updates and Maintenance

### Updating the Function

```bash
# Pull latest code
git pull origin main

# Build and deploy
npm run build
func azure functionapp publish $FUNCTION_APP_NAME
```

### Monitoring Health

```bash
# Automated health check script
#!/bin/bash
HEALTH_URL="https://$FUNCTION_APP_NAME.azurewebsites.net/api/health"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL)

if [ $RESPONSE -eq 200 ]; then
    echo "Health check passed"
else
    echo "Health check failed with status: $RESPONSE"
    # Send alert
fi
```

This deployment guide provides comprehensive instructions for deploying and managing the Azure Pricing Calculator MCP Server in production environments.
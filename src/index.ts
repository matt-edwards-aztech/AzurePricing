import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { AzurePricingMcpServer } from './mcp-server';
import { AuthManager } from './auth';
import { healthHandler } from './health';

const mcpServer = new AzurePricingMcpServer();
const authManager = new AuthManager();

export async function mcpHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log('HTTP trigger function processed a request.');

  const method = request.method;
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
  };

  if (method === 'OPTIONS') {
    return {
      status: 200,
      headers,
    };
  }

  if (method !== 'POST') {
    return {
      status: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  // Authentication and rate limiting
  const authResult = authManager.validateRequest(request);
  if (!authResult.isValid) {
    return {
      status: authResult.error === 'Rate limit exceeded' ? 429 : 401,
      headers,
      body: JSON.stringify({ 
        error: authResult.error,
        code: authResult.error === 'Rate limit exceeded' ? 'RATE_LIMIT_EXCEEDED' : 'UNAUTHORIZED'
      }),
    };
  }

  try {
    const body = await request.text();
    const jsonRpcRequest = JSON.parse(body);

    // Simple MCP server processing simulation
    const server = mcpServer.getServer();
    
    // For now, let's handle the requests directly
    if (jsonRpcRequest.method === 'tools/list') {
      const tools = [
        {
          name: 'get_azure_pricing',
          description: 'Get Azure service pricing information with optional filters',
          inputSchema: {
            type: 'object',
            properties: {
              serviceName: { type: 'string', description: 'Filter by specific Azure service name' },
              currencyCode: { type: 'string', default: 'GBP', description: 'Currency code for pricing' },
              limit: { type: 'number', minimum: 1, maximum: 1000, default: 100 }
            }
          }
        }
      ];
      
      return {
        status: 200,
        headers,
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: jsonRpcRequest.id,
          result: { tools }
        }),
      };
    }

    return {
      status: 200,
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: jsonRpcRequest.id,
        result: { message: 'MCP server is running' }
      }),
    };
  } catch (error) {
    context.log('Error processing request:', error);
    
    return {
      status: 500,
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal error',
          data: error instanceof Error ? error.message : String(error),
        },
        id: null,
      }),
    };
  }
}

app.http('mcp', {
  methods: ['GET', 'POST', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: mcpHandler,
});

app.http('health', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: healthHandler,
});
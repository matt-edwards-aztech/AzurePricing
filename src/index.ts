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

    const server = mcpServer.getServer();
    
    const response = await new Promise((resolve, reject) => {
      server.processRequest(jsonRpcRequest, (result) => {
        resolve(result);
      }, (error) => {
        reject(error);
      });
    });

    return {
      status: 200,
      headers,
      body: JSON.stringify(response),
    };
  } catch (error) {
    context.log.error('Error processing request:', error);
    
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
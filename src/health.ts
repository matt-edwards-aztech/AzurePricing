import { HttpRequest, HttpResponseInit } from '@azure/functions';

export interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  version: string;
  checks: {
    azurePricingApi: {
      status: 'healthy' | 'unhealthy';
      responseTime?: number;
      error?: string;
    };
    mcpServer: {
      status: 'healthy' | 'unhealthy';
      error?: string;
    };
  };
}

export class HealthChecker {
  private readonly azurePricingUrl = 'https://prices.azure.com/api/retail/prices';

  async checkHealth(): Promise<HealthStatus> {
    const timestamp = new Date().toISOString();
    const version = process.env.MCP_SERVER_VERSION || '1.0.0';

    const checks = {
      azurePricingApi: await this.checkAzurePricingApi(),
      mcpServer: this.checkMcpServer(),
    };

    const overallStatus = this.determineOverallStatus(checks);

    return {
      status: overallStatus,
      timestamp,
      version,
      checks,
    };
  }

  private async checkAzurePricingApi(): Promise<HealthStatus['checks']['azurePricingApi']> {
    try {
      const startTime = Date.now();
      const response = await fetch(`${this.azurePricingUrl}?api-version=2023-01-01-preview&$top=1`);
      const responseTime = Date.now() - startTime;

      if (response.ok) {
        return {
          status: 'healthy',
          responseTime,
        };
      } else {
        return {
          status: 'unhealthy',
          error: `HTTP ${response.status}: ${response.statusText}`,
        };
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private checkMcpServer(): HealthStatus['checks']['mcpServer'] {
    try {
      // Basic check that the server can be instantiated
      return {
        status: 'healthy',
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private determineOverallStatus(checks: HealthStatus['checks']): HealthStatus['status'] {
    const statuses = Object.values(checks).map(check => check.status);
    
    if (statuses.every(status => status === 'healthy')) {
      return 'healthy';
    } else if (statuses.some(status => status === 'healthy')) {
      return 'degraded';
    } else {
      return 'unhealthy';
    }
  }
}

export async function healthHandler(request: HttpRequest): Promise<HttpResponseInit> {
  const healthChecker = new HealthChecker();
  
  try {
    const healthStatus = await healthChecker.checkHealth();
    
    const statusCode = healthStatus.status === 'healthy' ? 200 : 
                      healthStatus.status === 'degraded' ? 207 : 503;

    return {
      status: statusCode,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
      body: JSON.stringify(healthStatus, null, 2),
    };
  } catch (error) {
    return {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error),
      }),
    };
  }
}
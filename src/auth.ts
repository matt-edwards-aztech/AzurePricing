import { HttpRequest } from '@azure/functions';

export interface AuthResult {
  isValid: boolean;
  clientId?: string;
  error?: string;
}

export class AuthManager {
  private readonly validApiKeys: Set<string>;
  private readonly rateLimitMap: Map<string, { count: number; resetTime: number }>;
  private readonly rateLimitWindow = 60 * 1000; // 1 minute
  private readonly rateLimitMax = 1000; // requests per minute

  constructor() {
    // In production, load from Azure Key Vault or environment variables
    this.validApiKeys = new Set(
      (process.env.MCP_API_KEYS || '').split(',').filter(key => key.length > 0)
    );
    this.rateLimitMap = new Map();
  }

  validateRequest(request: HttpRequest): AuthResult {
    // Check for API key in header
    const authHeader = request.headers.get('authorization');
    const apiKeyHeader = request.headers.get('x-api-key');
    
    let apiKey: string | undefined;
    
    if (authHeader?.startsWith('Bearer ')) {
      apiKey = authHeader.substring(7);
    } else if (apiKeyHeader) {
      apiKey = apiKeyHeader;
    }

    // Allow requests without API key for now (can be changed for production)
    if (!apiKey && this.validApiKeys.size === 0) {
      return { isValid: true, clientId: 'anonymous' };
    }

    if (!apiKey) {
      return { isValid: false, error: 'API key required' };
    }

    if (!this.validApiKeys.has(apiKey)) {
      return { isValid: false, error: 'Invalid API key' };
    }

    // Rate limiting
    const clientId = this.hashApiKey(apiKey);
    if (!this.checkRateLimit(clientId)) {
      return { isValid: false, error: 'Rate limit exceeded' };
    }

    return { isValid: true, clientId };
  }

  private hashApiKey(apiKey: string): string {
    // Simple hash for client identification
    return Buffer.from(apiKey).toString('base64').substring(0, 8);
  }

  private checkRateLimit(clientId: string): boolean {
    const now = Date.now();
    const clientData = this.rateLimitMap.get(clientId);

    if (!clientData || now > clientData.resetTime) {
      this.rateLimitMap.set(clientId, {
        count: 1,
        resetTime: now + this.rateLimitWindow
      });
      return true;
    }

    if (clientData.count >= this.rateLimitMax) {
      return false;
    }

    clientData.count++;
    return true;
  }

  cleanupExpiredEntries(): void {
    const now = Date.now();
    for (const [clientId, data] of this.rateLimitMap.entries()) {
      if (now > data.resetTime) {
        this.rateLimitMap.delete(clientId);
      }
    }
  }
}
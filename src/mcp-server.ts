import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { AzurePricingClient } from './azure-pricing-client';
import { PricingFilterSchema } from './types';

export class AzurePricingMcpServer {
  private server: Server;
  private pricingClient: AzurePricingClient;

  constructor() {
    this.server = new Server(
      {
        name: 'azure-pricing-calculator',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.pricingClient = new AzurePricingClient();
    this.setupToolHandlers();
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'get_azure_pricing',
            description: 'Get Azure service pricing information with optional filters',
            inputSchema: {
              type: 'object',
              properties: {
                serviceName: {
                  type: 'string',
                  description: 'Filter by specific Azure service name (e.g., "Virtual Machines")'
                },
                serviceFamily: {
                  type: 'string',
                  description: 'Filter by service family (e.g., "Compute", "Storage")'
                },
                priceType: {
                  type: 'string',
                  enum: ['Consumption', 'Reservation', 'Spot'],
                  description: 'Type of pricing model'
                },
                currencyCode: {
                  type: 'string',
                  default: 'GBP',
                  description: 'Currency code for pricing (default: GBP)'
                },
                region: {
                  type: 'string',
                  description: 'Azure region ARM name (e.g., "uksouth", "ukwest")'
                },
                skuName: {
                  type: 'string',
                  description: 'Filter by SKU name (partial match supported)'
                },
                meterName: {
                  type: 'string',
                  description: 'Filter by meter name (partial match supported)'
                },
                productName: {
                  type: 'string',
                  description: 'Filter by product name (partial match supported)'
                },
                limit: {
                  type: 'number',
                  minimum: 1,
                  maximum: 1000,
                  default: 100,
                  description: 'Maximum number of results to return'
                }
              }
            }
          },
          {
            name: 'get_azure_service_families',
            description: 'Get list of available Azure service families',
            inputSchema: {
              type: 'object',
              properties: {}
            }
          },
          {
            name: 'get_azure_services',
            description: 'Get list of available Azure services, optionally filtered by service family',
            inputSchema: {
              type: 'object',
              properties: {
                serviceFamily: {
                  type: 'string',
                  description: 'Filter services by service family'
                }
              }
            }
          },
          {
            name: 'get_azure_regions',
            description: 'Get list of available Azure regions',
            inputSchema: {
              type: 'object',
              properties: {}
            }
          }
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'get_azure_pricing': {
            const filter = PricingFilterSchema.parse(args || {});
            const result = await this.pricingClient.getPricing(filter);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(result, null, 2),
                },
              ],
            };
          }

          case 'get_azure_service_families': {
            const families = await this.pricingClient.getServiceFamilies();
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({ serviceFamilies: families }, null, 2),
                },
              ],
            };
          }

          case 'get_azure_services': {
            const serviceFamily = args?.serviceFamily as string | undefined;
            const services = await this.pricingClient.getServices(serviceFamily);
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({ 
                    services,
                    filteredBy: serviceFamily ? { serviceFamily } : null
                  }, null, 2),
                },
              ],
            };
          }

          case 'get_azure_regions': {
            const regions = await this.pricingClient.getRegions();
            
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify({ regions }, null, 2),
                },
              ],
            };
          }

          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }
        
        throw new McpError(
          ErrorCode.InternalError,
          `Tool execution failed: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    });
  }

  async connect(transport: any) {
    await this.server.connect(transport);
  }

  getServer() {
    return this.server;
  }
}
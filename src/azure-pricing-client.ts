import axios, { AxiosInstance } from 'axios';
import { PricingFilter, PricingResponse } from './types';

export class AzurePricingClient {
  private client: AxiosInstance;
  private readonly baseUrl = 'https://prices.azure.com/api/retail/prices';
  private readonly apiVersion = '2023-01-01-preview';

  constructor() {
    this.client = axios.create({
      timeout: 30000,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Azure-Pricing-MCP-Server/1.0.0'
      }
    });
  }

  async getPricing(filter: PricingFilter): Promise<PricingResponse> {
    const params = new URLSearchParams();
    params.append('api-version', this.apiVersion);
    
    if (filter.currencyCode) {
      params.append('currencyCode', filter.currencyCode);
    }

    const filterConditions: string[] = [];
    
    if (filter.serviceName) {
      filterConditions.push(`serviceName eq '${filter.serviceName}'`);
    }
    
    if (filter.serviceFamily) {
      filterConditions.push(`serviceFamily eq '${filter.serviceFamily}'`);
    }
    
    if (filter.priceType) {
      filterConditions.push(`priceType eq '${filter.priceType}'`);
    }
    
    if (filter.region) {
      filterConditions.push(`armRegionName eq '${filter.region}'`);
    }
    
    if (filter.skuName) {
      filterConditions.push(`contains(skuName, '${filter.skuName}')`);
    }
    
    if (filter.meterName) {
      filterConditions.push(`contains(meterName, '${filter.meterName}')`);
    }
    
    if (filter.productName) {
      filterConditions.push(`contains(productName, '${filter.productName}')`);
    }

    if (filterConditions.length > 0) {
      params.append('$filter', filterConditions.join(' and '));
    }

    const response = await this.client.get(this.baseUrl, { params });
    
    const limitedItems = response.data.Items.slice(0, filter.limit);
    
    return {
      ...response.data,
      Items: limitedItems,
      Count: limitedItems.length
    };
  }

  async getServiceFamilies(): Promise<string[]> {
    const response = await this.client.get(this.baseUrl, {
      params: {
        'api-version': this.apiVersion,
        '$select': 'serviceFamily'
      }
    });

    const uniqueFamilies = [...new Set(
      response.data.Items.map((item: any) => item.serviceFamily).filter(Boolean)
    )] as string[];

    return uniqueFamilies.sort();
  }

  async getServices(serviceFamily?: string): Promise<string[]> {
    const params: any = {
      'api-version': this.apiVersion,
      '$select': 'serviceName'
    };

    if (serviceFamily) {
      params['$filter'] = `serviceFamily eq '${serviceFamily}'`;
    }

    const response = await this.client.get(this.baseUrl, { params });

    const uniqueServices = [...new Set(
      response.data.Items.map((item: any) => item.serviceName).filter(Boolean)
    )] as string[];

    return uniqueServices.sort();
  }

  async getRegions(): Promise<string[]> {
    const response = await this.client.get(this.baseUrl, {
      params: {
        'api-version': this.apiVersion,
        '$select': 'armRegionName,location'
      }
    });

    const uniqueRegions = [...new Set(
      response.data.Items.map((item: any) => item.armRegionName).filter(Boolean)
    )] as string[];

    return uniqueRegions.sort();
  }
}
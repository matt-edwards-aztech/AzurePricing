import { z } from 'zod';

export const PricingFilterSchema = z.object({
  serviceName: z.string().optional(),
  serviceFamily: z.string().optional(),
  priceType: z.enum(['Consumption', 'Reservation', 'Spot']).optional(),
  currencyCode: z.string().default('GBP'),
  region: z.string().optional(),
  skuName: z.string().optional(),
  meterName: z.string().optional(),
  productName: z.string().optional(),
  limit: z.number().min(1).max(1000).default(100)
});

export type PricingFilter = z.infer<typeof PricingFilterSchema>;

export interface PricingItem {
  currencyCode: string;
  tierMinimumUnits: number;
  retailPrice: number;
  unitPrice: number;
  armRegionName: string;
  location: string;
  effectiveStartDate: string;
  meterId: string;
  meterName: string;
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  serviceName: string;
  serviceId: string;
  serviceFamily: string;
  unitOfMeasure: string;
  type: string;
  isPrimaryMeterRegion: boolean;
  armSkuName: string;
  reservationTerm?: string;
  savingsPlan?: any;
}

export interface PricingResponse {
  BillingCurrency: string;
  CustomerEntityId: string;
  CustomerEntityType: string;
  Items: PricingItem[];
  NextPageLink?: string;
  Count: number;
}
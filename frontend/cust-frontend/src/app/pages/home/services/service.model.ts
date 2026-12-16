export interface EnglishContent {
    name?: string;
    summary?: string;
    description?: string;
    inclusions?: string[];
}
export interface ServiceSummary {
    english?: EnglishContent | null;
    englishOverrides?: EnglishContent | null;
    autoTranslate?: boolean;
    serviceId: string;
    name: string;
    summary: string;
    minDuration?: number | null;
    maxDuration?: number | null;
    imageUrl?: string | null;
}
export interface ServicePrice {
    servicePriceId: string;
    vehicleType: 'CAR' | 'SUV' | 'TRUCK' | 'PICKUP_TRUCK';
    methodType: 'BY_HAND' | 'BY_MACHINE' | 'NOT_APPLICABLE';
    pricingType: string | null;
    englishPricingLabel?: string | null;
    amount: number;
    currency: string;
}
export interface ServiceDetails extends ServiceSummary {
    description: string;
    inclusions: string[];
    active?: boolean;
    prices?: ServicePrice[];
}
export interface Discount {
    percentageOff: number;
    description: string;
    startDate: string;
    endDate: string;
    active: boolean;
    serviceIds: string[];
}

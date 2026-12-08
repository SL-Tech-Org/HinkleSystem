export interface ServiceSummary {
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
    amount: number;
    currency: string;
}
export interface ServiceDetails extends ServiceSummary {
    description: string;
    inclusions: string[];
    active?: boolean;
    prices?: ServicePrice[];
}

export interface EnglishContent {
    name?: string;
    summary?: string;
    description?: string;
    inclusions?: string[];
}
export const VEHICLE_TYPES = [
    { value: 'CAR', label: 'Car' },
    { value: 'SUV', label: 'SUV' },
    { value: 'TRUCK', label: 'Truck' },
    { value: 'PICKUP_TRUCK', label: 'Pickup truck' }
] as const;
export const METHOD_TYPES = [
    { value: 'BY_HAND', label: 'By hand' },
    { value: 'BY_MACHINE', label: 'By machine' },
    { value: 'NOT_APPLICABLE', label: 'Not applicable' }
] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number]['value'];
export type MethodType = (typeof METHOD_TYPES)[number]['value'];
export interface ServicePriceRequest {
    vehicleType: VehicleType;
    methodType: MethodType;
    pricingType: string | null;
    englishPricingOverride?: string | null;
    amount: number;
    currency: 'CAD';
}
export interface ServicePriceResponse extends ServicePriceRequest {
    servicePriceId: string;
    englishPricingLabel?: string | null;
}
export interface CreateServiceRequest {
    english?: EnglishContent | null;
    englishOverrides?: EnglishContent | null;
    autoTranslate?: boolean;
    name: string;
    summary: string;
    description: string;
    minDuration: number;
    maxDuration: number;
    inclusions: string[];
    prices: ServicePriceRequest[];
    imageDataUrl: string | null;
}
export type UpdateServiceRequest = Pick<
    CreateServiceRequest,
    'summary' | 'description' | 'inclusions' | 'prices'
> & {
    minDuration: number | null;
    maxDuration: number | null;
    autoTranslate?: boolean;
    englishOverrides?: EnglishContent;
    imageDataUrl?: string;
    removeImage?: boolean;
};

export interface ServiceResponse {
    english?: EnglishContent | null;
    englishOverrides?: EnglishContent | null;
    autoTranslate?: boolean;
    serviceId: string;
    name: string;
    summary: string;
    description: string;
    minDuration: number | null;
    maxDuration: number | null;
    inclusions: string[];
    prices: ServicePriceResponse[];
    imageUrl: string | null;
    active: boolean;
}
export interface Discount {
    percentageOff: number;
    description: string;
    startDate: string;
    endDate: string;
    active: boolean;
    serviceIds: string[];
}
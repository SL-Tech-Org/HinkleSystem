export interface DiscountRequest {
    percentageOff: number;
    description: string;
    startDate: string;
    endDate: string;
    serviceIds: string[];
}


export interface DiscountResponse {
    discountId: string;
    percentageOff: number;
    description: string;
    startDate: string;
    endDate: string;
    active: boolean;
    serviceIds: string[];
}
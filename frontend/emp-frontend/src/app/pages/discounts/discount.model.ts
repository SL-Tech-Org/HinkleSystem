export interface DiscountRequest {
    percentageOff: number;
    description: string;
    startDate: string;
    endDate: string;
    serviceIds: string[];
}

export interface DiscountResponse extends DiscountRequest {
    discountId: string;
    active: boolean;
}
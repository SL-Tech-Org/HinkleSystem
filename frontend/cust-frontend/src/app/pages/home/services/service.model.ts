export interface ServiceSummary {
    serviceId: string;
    name: string;
    summary: string;
}

export interface ServiceDetails extends ServiceSummary {
    description: string;
    inclusions: string[];
}
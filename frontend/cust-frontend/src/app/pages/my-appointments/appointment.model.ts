export interface CustomerAppointment {
    id: number;
    startsAt: string;
    endsAt: string;
    status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | string;
    serviceName: string;
    serviceNameEnglish: string | null;
    vehicleLabel: string;
    vehicleType: string | null;
}

export interface RescheduleAppointmentRequest {
    startsAt: string;
}
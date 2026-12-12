export interface EnglishContent {
    name?: string;
    summary?: string;
    description?: string;
    inclusions?: string[];
}
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface ServiceOption {
    english?: EnglishContent | null;
    englishOverrides?: EnglishContent | null;
    autoTranslate?: boolean;
    id: string;
    name: string;
    summary: string;
    description: string;
    inclusions: string[];
    durationMinutes: number;
    minDuration?: number;
    maxDuration?: number;
}

export interface AvailabilitySlot {
    startsAt: string;
    endsAt: string;
    available: boolean;
    availableCapacity: number;
}

export interface AvailabilityResponse {
    serviceId: string;
    date: string;
    durationMinutes: number;
    slots: AvailabilitySlot[];
}

export interface CreateAppointmentRequest {
    serviceId: string;
    vehicleId: string;
    startsAt: string;
}

export interface AppointmentConfirmation {
    id: number;
    serviceId: string;
    vehicleId: string;
    startsAt: string;
    endsAt: string;
    status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
}

@Injectable({ providedIn: 'root' })
export class AppointmentAvailabilityService {
    private readonly http = inject(HttpClient);
    private readonly endpoint = '/api/appointments/availability';

    getServices(): Observable<ServiceOption[]> {
        return this.http.get<ServiceOption[]>(this.endpoint + '/services');
    }

    getAvailability(serviceId: string, date: string): Observable<AvailabilityResponse> {
        const params = new HttpParams().set('serviceId', serviceId).set('date', date);
        return this.http.get<AvailabilityResponse>(this.endpoint, { params });
    }

    createAppointment(request: CreateAppointmentRequest): Observable<AppointmentConfirmation> {
        return this.http.post<AppointmentConfirmation>('/api/appointments', request);
    }
}

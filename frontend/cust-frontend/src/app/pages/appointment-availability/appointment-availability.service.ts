import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface ServiceOption {
    id: string;
    name: string;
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
}

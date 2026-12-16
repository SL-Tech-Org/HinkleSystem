import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { CustomerAppointment, RescheduleAppointmentRequest } from './appointment.model';

import type { AvailabilityResponse, AppointmentConfirmation } from '../appointment-availability/appointment-availability.service';

@Injectable({ providedIn: 'root' })
export class CustomerAppointmentService {
    private readonly http = inject(HttpClient);
    private readonly endpoint = '/api/appointments';

    getMyAppointments(): Observable<CustomerAppointment[]> {
        return this.http.get<CustomerAppointment[]>(this.endpoint);
    }


    cancelAppointment(id: number, reason: string): Observable<unknown> {
        return this.http.post<unknown>(
            `/api/appointments/${id}/cancellation`,
            { reason }
        );
    }


    getReschedulingAvailability( appointmentId: number, date: string ): Observable<AvailabilityResponse> {
        const params = new HttpParams().set('date', date);

        return this.http.get<AvailabilityResponse>(
            `${this.endpoint}/${appointmentId}/reschedule/availability`,
            { params },
        );
    }

    rescheduleAppointment( appointmentId: number, request: RescheduleAppointmentRequest ): Observable<AppointmentConfirmation> {
        return this.http.patch<AppointmentConfirmation>(
            `${this.endpoint}/${appointmentId}/reschedule`,
            request,
        );
    }
}
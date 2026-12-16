
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CustomerAppointmentService } from '../../app/pages/my-appointments/appointment.service';

describe('CustomerAppointmentService cancellation', () => {
    let service: CustomerAppointmentService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                CustomerAppointmentService,
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(CustomerAppointmentService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should cancel an appointment with the provided reason', () => {
        const appointmentId = 42;
        const reason = 'I can no longer make it.';

        service.cancelAppointment(appointmentId, reason).subscribe();

        const req = httpMock.expectOne(
            '/api/appointments/42/cancellation'
        );

        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ reason });

        req.flush({});
    });

    it('should propagate a conflict error when cancellation is not allowed', () => {
        let errorStatus = 0;

        service.cancelAppointment(42, 'I can no longer make it.').subscribe({
            error: error => errorStatus = error.status
        });

        const req = httpMock.expectOne(
            '/api/appointments/42/cancellation'
        );

        expect(req.request.method).toBe('POST');

        req.flush(
            { message: 'Appointment can no longer be cancelled.' },
            { status: 409, statusText: 'Conflict' }
        );

        expect(errorStatus).toBe(409);
    });

    it('should propagate a forbidden error when the customer cannot cancel the appointment', () => {
        let errorStatus = 0;

        service.cancelAppointment(42, 'I can no longer make it.').subscribe({
            error: error => errorStatus = error.status
        });

        const req = httpMock.expectOne(
            '/api/appointments/42/cancellation'
        );

        expect(req.request.method).toBe('POST');

        req.flush(
            { message: 'Forbidden' },
            { status: 403, statusText: 'Forbidden' }
        );

        expect(errorStatus).toBe(403);
    });
});

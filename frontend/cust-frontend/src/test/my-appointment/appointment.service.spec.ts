import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CustomerAppointmentService } from '../../app/pages/my-appointments/appointment.service';

describe('CustomerAppointmentService', () => {
    let service: CustomerAppointmentService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(CustomerAppointmentService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('loads appointments from the authenticated customer endpoint', () => {
        const appointments = [{
            id: 7,
            startsAt: '2030-05-01T09:00:00',
            endsAt: '2030-05-01T09:30:00',
            status: 'CONFIRMED',
            serviceName: 'Lavage extérieur',
            serviceNameEnglish: 'Exterior wash',
            vehicleLabel: 'Civic',
            vehicleType: 'CAR',
        }];
        let result: unknown;

        service.getMyAppointments().subscribe(value => result = value);

        const request = http.expectOne('/api/appointments');
        expect(request.request.method).toBe('GET');
        request.flush(appointments);
        expect(result).toEqual(appointments);
    });

    it('loads available replacement slots for the selected appointment and date', () => {
        const availability = {
            serviceId: 'service-1',
            date: '2030-05-06',
            durationMinutes: 30,
            slots: [
                {
                    startsAt: '2030-05-06T10:00:00',
                    endsAt: '2030-05-06T10:30:00',
                    available: true,
                    availableCapacity: 1,
                },
            ],
        };

        let result: unknown;

        service.getReschedulingAvailability(42, '2030-05-06')
            .subscribe(value => result = value);

        const request = http.expectOne(
            '/api/appointments/42/reschedule/availability?date=2030-05-06',
        );

        expect(request.request.method).toBe('GET');

        request.flush(availability);

        expect(result).toEqual(availability);
    });

    it('reschedules an appointment using the selected replacement time', () => {
        const requestBody = {
            startsAt: '2030-05-06T10:00:00',
        };

        const confirmation = {
            id: 42,
            serviceId: 'service-1',
            vehicleId: 'vehicle-1',
            startsAt: '2030-05-06T10:00:00',
            endsAt: '2030-05-06T10:30:00',
            status: 'CONFIRMED',
        };

        let result: unknown;

        service.rescheduleAppointment(42, requestBody)
            .subscribe(value => result = value);

        const request = http.expectOne(
            '/api/appointments/42/reschedule',
        );

        expect(request.request.method).toBe('PATCH');
        expect(request.request.body).toEqual(requestBody);

        request.flush(confirmation);

        expect(result).toEqual(confirmation);
    });

    it('propagates a conflict when the replacement slot is no longer available', () => {
        let errorStatus: number | undefined;

        service.rescheduleAppointment(42, {
            startsAt: '2030-05-06T10:00:00',
        }).subscribe({
            next: () => {
                throw new Error('Expected rescheduling to fail');
            },
            error: failure => {
                errorStatus = failure.status;
            },
        });

        const request = http.expectOne(
            '/api/appointments/42/reschedule',
        );

        request.flush(
            {
                message: 'That time is no longer available.',
            },
            {
                status: 409,
                statusText: 'Conflict',
            },
        );

        expect(errorStatus).toBe(409);
    });

    it('propagates an error when the appointment does not belong to the customer', () => {
        let errorStatus: number | undefined;

        service.getReschedulingAvailability(42, '2030-05-06')
            .subscribe({
                next: () => {
                    throw new Error('Expected availability request to fail');
                },
                error: failure => {
                    errorStatus = failure.status;
                },
            });

        const request = http.expectOne(
            '/api/appointments/42/reschedule/availability?date=2030-05-06',
        );

        request.flush(
            {
                message: 'Appointment not found.',
            },
            {
                status: 404,
                statusText: 'Not Found',
            },
        );

        expect(errorStatus).toBe(404);
    });

    
});

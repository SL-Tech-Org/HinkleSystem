import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    AppointmentAvailabilityService,
    AppointmentConfirmation,
    ServiceOption,
} from '../../app/pages/appointment-availability/appointment-availability.service';

describe('AppointmentAvailabilityService', () => {
    let service: AppointmentAvailabilityService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(AppointmentAvailabilityService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('loads the bookable services', () => {
        const expected = [{
            id: 'a1000000-0000-4000-8000-000000000001',
            name: 'Exterior Wash',
            summary: 'Hand wash the exterior.',
            description: 'A detailed exterior hand wash.',
            inclusions: ['Rinse the vehicle'],
            durationMinutes: 20,
            minDuration: 10,
            maxDuration: 20,
        }];
        let actual: ServiceOption[] | undefined;

        service.getServices().subscribe(result => actual = result);
        http.expectOne('/api/appointments/availability/services').flush(expected);

        expect(actual).toEqual(expected);
    });

    it('requests availability for the selected service and date', () => {
        const expected = {
            serviceId: 'a1000000-0000-4000-8000-000000000001',
            date: '2030-05-14',
            durationMinutes: 30,
            slots: [{
                startsAt: '2030-05-14T09:00:00',
                endsAt: '2030-05-14T09:30:00',
                available: true,
                availableCapacity: 1,
            }],
        };
        let actual: typeof expected | undefined;

        service.getAvailability('a1000000-0000-4000-8000-000000000001', '2030-05-14').subscribe(result => actual = result);
        const request = http.expectOne(req => req.url === '/api/appointments/availability');

        expect(request.request.method).toBe('GET');
        expect(request.request.params.get('serviceId')).toBe('a1000000-0000-4000-8000-000000000001');
        expect(request.request.params.get('date')).toBe('2030-05-14');
        request.flush(expected);
        expect(actual).toEqual(expected);
    });

    it('submits a booking request for the selected service, vehicle, and time', () => {
        const requestBody = {
            serviceId: 'a1000000-0000-4000-8000-000000000001',
            vehicleId: 'b1000000-0000-4000-8000-000000000001',
            startsAt: '2030-05-14T09:00:00',
        };
        const expected: AppointmentConfirmation = {
            id: 10,
            ...requestBody,
            endsAt: '2030-05-14T09:30:00',
            status: 'CONFIRMED',
        };
        let actual: AppointmentConfirmation | undefined;

        service.createAppointment(requestBody).subscribe(result => actual = result);
        const request = http.expectOne('/api/appointments');

        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual(requestBody);
        request.flush(expected);
        expect(actual).toEqual(expected);
    });
});

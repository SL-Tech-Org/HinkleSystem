import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CustomerAppointmentService } from './appointment.service';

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
});

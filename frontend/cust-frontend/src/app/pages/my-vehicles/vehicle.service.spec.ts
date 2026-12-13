import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { VehicleService } from './vehicle.service';
import { SavedVehicle } from './vehicle.model';

describe('VehicleService', () => {
    let service: VehicleService;
    let http: HttpTestingController;
    const url = '/api/customers/me/vehicles';
    const saved: SavedVehicle = { vehicleId: '123', label: 'Civic', vehicleType: 'CAR' };

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        service = TestBed.inject(VehicleService);
        http = TestBed.inject(HttpTestingController);
    });
    afterEach(() => http.verify());

    it('completes the profile using the existing registration endpoint', () => {
        const profile = { firstName: 'Test', lastName: 'Customer', phoneNumber: '5145550123' };
        service.completeProfile(profile).subscribe();
        const req = http.expectOne('/api/customers/register');
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(profile);
        req.flush({});
    });

    it('retrieves the current customer list', () => {
        let actual: SavedVehicle[] | undefined;
        service.getMyVehicles().subscribe(value => actual = value);
        const req = http.expectOne(url);
        expect(req.request.method).toBe('GET');
        req.flush([saved]);
        expect(actual).toEqual([saved]);
    });

    it('posts only label and vehicle type, not an owner id', () => {
        let actual: SavedVehicle | undefined;
        service.addVehicle({ label: 'Civic', vehicleType: 'CAR' }).subscribe(value => actual = value);
        const req = http.expectOne(url);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual({ label: 'Civic', vehicleType: 'CAR' });
        req.flush(saved, { status: 201, statusText: 'Created' });
        expect(actual).toEqual(saved);
    });

    it('updates and removes a vehicle by its id', () => {
        service.updateVehicle(saved.vehicleId, { label: 'SUV', vehicleType: 'SUV' }).subscribe();
        const update = http.expectOne(`${url}/${saved.vehicleId}`);
        expect(update.request.method).toBe('PUT');
        expect(update.request.body).toEqual({ label: 'SUV', vehicleType: 'SUV' });
        update.flush({ ...saved, label: 'SUV', vehicleType: 'SUV' });

        service.removeVehicle(saved.vehicleId).subscribe();
        const remove = http.expectOne(`${url}/${saved.vehicleId}`);
        expect(remove.request.method).toBe('DELETE');
        remove.flush(null, { status: 204, statusText: 'No Content' });
    });
});

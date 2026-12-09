import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { ServiceManagementService } from '../../app/pages/services/service-management.service';
import { CreateServiceRequest } from '../../app/pages/services/service.model';
describe('ServiceManagementService', () => {
    let api: ServiceManagementService, http: HttpTestingController;
    const payload: CreateServiceRequest = {
        name: 'Rims',
        summary: 'Rims',
        description: 'Clean rims',
        minDuration: 30,
        maxDuration: 60,
        inclusions: ['Rim cleaning'],
        prices: [
            {
                vehicleType: 'CAR',
                methodType: 'BY_HAND',
                pricingType: 'Per rim',
                amount: 4,
                currency: 'CAD'
            }
        ],
        imageDataUrl: null
    };
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()]
        });
        api = TestBed.inject(ServiceManagementService);
        http = TestBed.inject(HttpTestingController);
    });
    afterEach(() => http.verify());
    it('loads owner management catalog', () => {
        api.getAllServices().subscribe((result) => expect(result).toEqual([]));
        const request = http.expectOne('/api/services/manage');
        expect(request.request.method).toBe('GET');
        request.flush([]);
    });
    it('posts the full service with price records', () => {
        api.createService(payload).subscribe((result) => expect(result.serviceId).toBe('new-id'));
        const request = http.expectOne('/api/services');
        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual(payload);
        request.flush({ serviceId: 'new-id' }, { status: 201, statusText: 'Created' });
    });
    it('propagates server validation errors', () => {
        api.createService(payload).subscribe({
            next: () => {
                throw new Error('Expected failure');
            },
            error: (e) => expect(e.status).toBe(400)
        });
        http.expectOne('/api/services').flush(
            { errors: { prices: 'Invalid price' } },
            { status: 400, statusText: 'Bad Request' }
        );
    });

    it('sends the editable fields to the service update endpoint', () => {
        const update = {
            summary: 'Updated summary',
            description: 'Updated description',
            minDuration: 40,
            maxDuration: 55,
            inclusions: ['Exterior Wash'],
            prices: payload.prices
        };

        api.updateService('service-id', update).subscribe((result) => {
            expect(result.description).toBe(update.description);
        });

        const request = http.expectOne('/api/services/service-id');
        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual(update);
        request.flush({ serviceId: 'service-id', ...update });
    });

    it.each([
        [false, 'deactivate'],
        [true, 'activate']
    ] as const)('sends status %s to the %s endpoint', (active, action) => {
        api.setServiceActive('service-id', active).subscribe();

        const request = http.expectOne(`/api/services/service-id/${action}`);
        expect(request.request.method).toBe('PATCH');
        expect(request.request.body).toBeNull();
        request.flush(null, { status: 204, statusText: 'No Content' });
    });
});

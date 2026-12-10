import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { OfferedServiceService } from '../../../app/pages/home/services/offered-service.service';
import { ServiceSummary } from '../../../app/pages/home/services/service.model';

describe('OfferedServiceService', () => {

    let service: OfferedServiceService;
    let httpMock: HttpTestingController;

    const mockServices: ServiceSummary[] = [
        {
            serviceId: 'a1000000-0000-4000-8000-000000000001',
            name: 'Exterior Wash',
            summary: 'Enjoy a clean exterior.'
        },
        {
            serviceId: 'a1000000-0000-4000-8000-000000000003',
            name: 'Interior & Exterior Wash',
            summary: 'Complete cleaning inside and out.'
        }
    ];

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                OfferedServiceService,
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(OfferedServiceService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should create the offered service service', () => {
        expect(service).toBeTruthy();
    });

    it('should retrieve all active services', () => {
        service.getAllActiveServices().subscribe(services => {
            expect(services).toEqual(mockServices);
        });

        const request = httpMock.expectOne('/api/services');

        expect(request.request.method).toBe('GET');

        request.flush(mockServices);
    });

    it('should return an empty array when no active services exist', () => {
        service.getAllActiveServices().subscribe(services => {
            expect(services).toEqual([]);
        });

        const request = httpMock.expectOne('/api/services');

        expect(request.request.method).toBe('GET');

        request.flush([]);
    });

    it('should propagate a server error when retrieving services fails', () => {
        let errorStatus: number | undefined;

        service.getAllActiveServices().subscribe({
            next: () => {
                throw new Error('Expected the request to fail');
            },
            error: error => {
                errorStatus = error.status;
            }
        });

        const request = httpMock.expectOne('/api/services');

        request.flush('Internal Server Error', {
            status: 500,
            statusText: 'Internal Server Error'
        });

        expect(errorStatus).toBe(500);
    });

    it('should propagate a network error when the backend is unavailable', () => {
        let errorStatus: number | undefined;

        service.getAllActiveServices().subscribe({
            next: () => {
                throw new Error('Expected the request to fail');
            },
            error: error => {
                errorStatus = error.status;
            }
        });

        const request = httpMock.expectOne('/api/services');

        request.error(new ProgressEvent('error'));

        expect(errorStatus).toBe(0);
    });

    it('fetches the full customer-facing description by service ID', () => {
        const details = {
            ...mockServices[0],
            description: 'The latest description saved by the owner.',
            inclusions: ['Window cleaning']
        };

        service.getServiceById(details.serviceId).subscribe((result) => {
            expect(result).toEqual(details);
        });

        const request = httpMock.expectOne(`/api/services/${details.serviceId}`);
        expect(request.request.method).toBe('GET');
        request.flush(details);
    });

});
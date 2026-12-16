import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { DiscountManagementService } from '../../app/pages/discounts/discount-management.service';
import {
    DiscountRequest,
    DiscountResponse
} from '../../app/pages/discounts/discount.model';

describe('DiscountManagementService', () => {
    let service: DiscountManagementService;
    let httpMock: HttpTestingController;

    const discountId = 'discount-123';

    const request: DiscountRequest = {
        percentageOff: 15,
        description: 'Summer promotion',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        serviceIds: ['service-123']
    };

    const response: DiscountResponse = {
        discountId,
        ...request,
        active: false
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(DiscountManagementService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should retrieve all discounts', () => {
        service.getAllDiscounts().subscribe(result => {
            expect(result).toEqual([response]);
        });

        const req = httpMock.expectOne('/api/services/discounts');

        expect(req.request.method).toBe('GET');
        req.flush([response]);
    });

    it('should create a discount', () => {
        service.createDiscount(request).subscribe(result => {
            expect(result).toEqual(response);
        });

        const req = httpMock.expectOne('/api/services/discounts');

        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(request);

        req.flush(response);
    });

    it('should update a discount', () => {
        service.updateDiscount(discountId, request).subscribe(result => {
            expect(result).toEqual(response);
        });

        const req = httpMock.expectOne(
            `/api/services/discounts/${discountId}`
        );

        expect(req.request.method).toBe('PUT');
        expect(req.request.body).toEqual(request);

        req.flush(response);
    });

    it('should update discount active status', () => {
        service.setDiscountActive(discountId, true).subscribe();

        const req = httpMock.expectOne(
            `/api/services/discounts/${discountId}/active?active=true`
        );

        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toBeNull();

        req.flush(null);
    });

    it('should delete a discount', () => {
        service.deleteDiscount(discountId).subscribe();

        const req = httpMock.expectOne(
            `/api/services/discounts/${discountId}`
        );

        expect(req.request.method).toBe('DELETE');

        req.flush(null);
    });
});

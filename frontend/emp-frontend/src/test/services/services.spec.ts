import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { Services } from '../../app/pages/services/services';
import { ServiceManagementService } from '../../app/pages/services/service-management.service';
import { ServiceResponse } from '../../app/pages/services/service.model';
describe('Owner service creation', () => {
    let fixture: ComponentFixture<Services>, component: Services;
    const saved: ServiceResponse = {
        serviceId: 'new-id',
        name: 'Rims',
        summary: 'Clean rims',
        description: 'Full clean',
        minDuration: 30,
        maxDuration: 60,
        inclusions: [],
        prices: [
            {
                servicePriceId: 'price-id',
                vehicleType: 'CAR',
                methodType: 'NOT_APPLICABLE',
                pricingType: 'Per rim',
                amount: 4,
                currency: 'CAD'
            }
        ],
        imageUrl: null,
        active: true
    };
    const api = { getAllServices: vi.fn(), createService: vi.fn() };
    beforeEach(async () => {
        vi.resetAllMocks();
        api.getAllServices.mockReturnValue(of([]));
        api.createService.mockReturnValue(of(saved));
        await TestBed.configureTestingModule({
            imports: [Services],
            providers: [{ provide: ServiceManagementService, useValue: api }]
        }).compileComponents();
        fixture = TestBed.createComponent(Services);
        component = fixture.componentInstance;
        fixture.detectChanges();
        const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
        Object.defineProperty(dialog, 'showModal', { configurable: true, value: vi.fn() });
        Object.defineProperty(dialog, 'close', { configurable: true, value: vi.fn() });
    });
    function validForm() {
        component.form.patchValue({
            name: ' Rims ',
            summary: 'Clean rims',
            description: 'Full clean',
            minDuration: 30,
            maxDuration: 60
        });
        component.prices.at(0).patchValue({ amount: 4, pricingType: 'Per rim' });
    }
    it('rejects missing required fields', () => {
        component.submit();
        expect(api.createService).not.toHaveBeenCalled();
        expect(component.errorMessage()).toContain('required');
    });
    it('rejects reversed duration and negative price', () => {
        validForm();
        component.form.controls.maxDuration.setValue(20);
        component.submit();
        expect(api.createService).not.toHaveBeenCalled();
        component.form.controls.maxDuration.setValue(60);
        component.prices.at(0).controls.amount.setValue(-1);
        component.submit();
        expect(api.createService).not.toHaveBeenCalled();
    });
    it('rejects duplicate price combinations', () => {
        validForm();
        component.addPrice();
        component.prices
            .at(1)
            .patchValue({ vehicleType: 'CAR', methodType: 'NOT_APPLICABLE', amount: 8 });
        component.submit();
        expect(component.duplicatePrice(0)).toBe(true);
        expect(api.createService).not.toHaveBeenCalled();
    });
    it('saves full data, accepts zero, closes popup and refreshes', () => {
        validForm();
        component.prices.at(0).controls.amount.setValue(0);
        component.addInclusion();
        component.inclusions.at(0).setValue(' Rim cleaning ');
        api.getAllServices.mockReturnValue(of([saved]));
        component.submit();
        expect(api.createService).toHaveBeenCalledWith(
            expect.objectContaining({
                name: 'Rims',
                minDuration: 30,
                maxDuration: 60,
                inclusions: ['Rim cleaning'],
                prices: [
                    {
                        vehicleType: 'CAR',
                        methodType: 'NOT_APPLICABLE',
                        pricingType: 'Per rim',
                        amount: 0,
                        currency: 'CAD'
                    }
                ]
            })
        );
        expect(component.successMessage()).toContain('created successfully');
        expect(component.services()).toEqual([saved]);
        expect(component.form.controls.name.value).toBe('');
        expect(api.getAllServices).toHaveBeenCalledTimes(2);
    });
    it('preserves entered values after a server error', () => {
        validForm();
        api.createService.mockReturnValue(
            throwError(() => ({ status: 400, error: { errors: { prices: 'Invalid price' } } }))
        );
        component.submit();
        expect(component.errorMessage()).toContain('Invalid price');
        expect(component.form.controls.name.value).toBe(' Rims ');
    });
    it('rejects unsupported image and allows removal', () => {
        const file = new File(['bad'], 'bad.svg', { type: 'image/svg+xml' });
        component.onImageSelected({ target: { files: [file] } } as unknown as Event);
        expect(component.imageError()).toContain('JPG or PNG');
        component.removeImage();
        expect(component.imageError()).toBe('');
    });
});

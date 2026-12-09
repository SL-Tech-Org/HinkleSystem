import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { Services } from '../../app/pages/services/services';
import { ServiceManagementService } from '../../app/pages/services/service-management.service';
import { ServiceResponse } from '../../app/pages/services/service.model';
describe('Owner service management', () => {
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
    const api = { getAllServices: vi.fn(), createService: vi.fn(), updateService: vi.fn() };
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
    it('prefills the saved service so the owner can edit only its description', () => {
        const existing = { ...saved, inclusions: ['Rim cleaning'] };
        api.getAllServices.mockReturnValue(of([existing]));
        component.loadServices();
        fixture.detectChanges();
        const edit = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
            .find((button) => button.textContent?.trim() === 'Edit');
        expect(edit).toBeDefined();
        edit!.click();
        expect(component.form.controls.description.value).toBe(existing.description);
        expect(api.getAllServices).toHaveBeenCalledTimes(2);
        expect(component.form.controls.summary.value).toBe(existing.summary);
        api.updateService.mockReturnValue(of({ ...existing, description: 'Updated' }));

        component.form.controls.description.setValue('Updated');
        component.submit();

        expect(api.updateService).toHaveBeenCalledWith(existing.serviceId, {
            summary: existing.summary,
            description: 'Updated',
            minDuration: 30,
            maxDuration: 60,
            inclusions: ['Rim cleaning'],
            prices: [{
                vehicleType: 'CAR',
                methodType: 'NOT_APPLICABLE',
                pricingType: 'Per rim',
                amount: 4,
                currency: 'CAD'
            }]
        });
    });

    it('shows an edited short summary on the owner card', () => {
        component.openEditDialog(saved);
        fixture.detectChanges();
        const updated = { ...saved, summary: 'A shorter summary' };
        api.updateService.mockReturnValue(of(updated));
        api.getAllServices.mockReturnValue(of([updated]));

        const input = fixture.nativeElement.querySelector('#service-summary') as HTMLInputElement;
        expect(input.value).toBe(saved.summary);
        input.value = updated.summary;
        input.dispatchEvent(new Event('input'));
        component.submit();
        fixture.detectChanges();

        expect(api.updateService).toHaveBeenCalledWith(saved.serviceId, expect.objectContaining({
            summary: updated.summary,
            description: saved.description
        }));
        expect(fixture.nativeElement.querySelector('.service-card p')?.textContent).toBe(updated.summary);
    });

    it('lets owners edit a legacy service with no duration or prices', () => {
        const legacy = { ...saved, minDuration: null, maxDuration: null, prices: [] };
        api.updateService.mockReturnValue(of({ ...legacy, description: 'Updated' }));
        component.openEditDialog(legacy);
        fixture.detectChanges();
        component.form.controls.description.setValue('Updated');
        component.submit();

        expect(api.updateService).toHaveBeenCalledWith(legacy.serviceId, {
            summary: legacy.summary,
            description: 'Updated',
            minDuration: null,
            maxDuration: null,
            inclusions: [],
            prices: []
        });
    });

    it('filters included service suggestions and copies a selected result into the entry', () => {
        component.services.set([{ ...saved, inclusions: ['Window cleaning', 'Seat cleaning'] }]);
        component.addIncludedService();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        const search = host.querySelector<HTMLInputElement>('input[aria-label="Included service 1"]')!;
        search.value = 'WINDOW';
        search.dispatchEvent(new Event('input'));
        fixture.detectChanges();

        const results = host.querySelectorAll<HTMLButtonElement>('.inclusion-options button');
        expect(Array.from(results, (button) => button.textContent?.trim())).toEqual(['Window cleaning']);
        results[0].click();
        fixture.detectChanges();

        expect(component.inclusions.at(0).value).toBe('Window cleaning');
        expect(host.querySelector('.inclusion-options')).toBeNull();
    });

    it('closes included service suggestions only when clicking outside the controls', () => {
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('button[data-inclusion-controls]')!.click();
        fixture.detectChanges();

        host.querySelector<HTMLInputElement>('input[aria-label="Included service 1"]')!.click();
        expect(component.browsingInclusion()).toBe(component.inclusions.at(0));

        host.querySelector<HTMLTextAreaElement>('#service-description')!.click();
        fixture.detectChanges();
        expect(component.browsingInclusion()).toBeNull();
        expect(host.querySelector('.inclusion-picker')).toBeNull();
        expect(host.querySelector('input[aria-label="Included service 1"]')).not.toBeNull();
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

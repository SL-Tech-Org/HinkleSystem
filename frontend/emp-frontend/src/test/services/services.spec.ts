import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageService } from 'shared';
import { of, Subject, throwError } from 'rxjs';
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
    const api = {
        getAllServices: vi.fn(),
        createService: vi.fn(),
        updateService: vi.fn(),
        setServiceActive: vi.fn()
    };
    beforeEach(async () => {
    localStorage.setItem('hinkle.language', 'en');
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
        const host = fixture.nativeElement as HTMLElement;
        for (const dialog of host.querySelectorAll('dialog')) {
            Object.defineProperty(dialog, 'showModal', { configurable: true, value: vi.fn() });
            Object.defineProperty(dialog, 'close', { configurable: true, value: vi.fn() });
        }
    });
    function validForm() {
        component.form.patchValue({
            name: ' Rims ',
            summary: 'Clean rims',
            description: 'Full clean',
            minDuration: 30,
            maxDuration: 60
        });
        component.prices.at(0).patchValue({ amount: 4, pricingTypeOption: 'CUSTOM', pricingType: 'Per rim' });
    }
    it('uses the current portal language in service details', () => {
        const bilingual = {
            ...saved,
            name: 'Lavage des jantes',
            summary: 'Des jantes propres',
            english: { name: 'Rim cleaning', summary: 'Clean rims' }
        };
        component.services.set([bilingual]);
        component.openDetails(bilingual);
        fixture.detectChanges();
        const heading = fixture.nativeElement.querySelector('#service-details-heading');
        expect(heading.textContent.trim()).toBe('Rim cleaning');

        expect(fixture.nativeElement.querySelector('.details-dialog lib-language-switch')).toBeNull();
        TestBed.inject(LanguageService).setLanguage('fr');
        fixture.detectChanges();
        expect(heading.textContent.trim()).toBe('Lavage des jantes');
    });

    it('saves the pricing type selected from the dropdown', () => {
        validForm();
        fixture.detectChanges();
        const select = fixture.nativeElement.querySelector('#pricing-type-0') as HTMLSelectElement;
        select.value = 'PER_UNIT';
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('#custom-pricing-type-0')).toBeNull();
        component.submit();

        expect(api.createService).toHaveBeenCalledWith(expect.objectContaining({
            prices: [expect.objectContaining({ amount: 4, pricingType: 'PER_UNIT' })]
        }));
    });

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
        component.openEditDialog(existing);
        expect(component.form.controls.description.value).toBe(existing.description);
        expect(api.getAllServices).toHaveBeenCalledTimes(2);
        expect(component.form.controls.summary.value).toBe(existing.summary);
        api.updateService.mockReturnValue(of({ ...existing, description: 'Updated' }));

        component.form.controls.description.setValue('Updated');
        component.submit();

        expect(api.updateService).toHaveBeenCalledWith(existing.serviceId, {
            autoTranslate: true, englishOverrides: {name: '', summary: '', description: '', inclusions: ['']},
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

    it('opens a service card popup with working status and edit actions', () => {
        const existing = {
            ...saved,
            inclusions: ['Wheel cleaning'],
            prices: [{ ...saved.prices[0], pricingType: 'PER_UNIT' }]
        };
        component.services.set([existing]);
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        const dialog = host.querySelector<HTMLDialogElement>('.details-dialog')!;
        const showModal = vi.fn();
        const close = vi.fn();
        Object.defineProperty(dialog, 'showModal', { configurable: true, value: showModal });
        Object.defineProperty(dialog, 'close', { configurable: true, value: close });

        expect(host.querySelector('.service-card .price-list')).toBeNull();
        expect(host.querySelector('.service-card .card-actions')).toBeNull();
        host.querySelector<HTMLButtonElement>('.service-card-trigger')!.click();
        fixture.detectChanges();
        expect(showModal).toHaveBeenCalledOnce();
        expect(dialog.querySelector('h2')?.textContent).toBe(saved.name);
        expect(dialog.querySelector('.details-description')?.textContent).toBe(saved.description);
        expect(dialog.textContent).toContain('Wheel cleaning');
        expect(dialog.textContent).toContain('per unit');

        api.setServiceActive.mockReturnValue(of(undefined));
        api.getAllServices.mockReturnValue(of([{ ...existing, active: false }]));
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
        try {
            dialog.querySelector<HTMLButtonElement>('.card-actions button:last-child')!.click();
            fixture.detectChanges();
            expect(api.setServiceActive).toHaveBeenCalledWith(saved.serviceId, false);
            expect(dialog.querySelector('.success')?.textContent).toContain('was deactivated');
            expect(dialog.querySelector('.card-actions button:last-child')?.textContent).toContain('Reactivate');
        } finally {
            confirm.mockRestore();
        }

        dialog.querySelector<HTMLButtonElement>('.card-actions button:first-child')!.click();
        expect(close).toHaveBeenCalledOnce();
        expect(component.editing()?.serviceId).toBe(saved.serviceId);
        expect(component.form.controls.description.value).toBe(saved.description);
    });

    it('closes service details when clicking the backdrop', () => {
        component.services.set([saved]);
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        const dialog = host.querySelector<HTMLDialogElement>('.details-dialog')!;
        const close = vi.fn();
        Object.defineProperty(dialog, 'showModal', { configurable: true, value: vi.fn() });
        Object.defineProperty(dialog, 'close', { configurable: true, value: close });
        vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 200, 200));

        host.querySelector<HTMLButtonElement>('.service-card-trigger')!.click();
        fixture.detectChanges();
        dialog.dispatchEvent(new MouseEvent('click', { clientX: 20, clientY: 20 }));
        expect(close).not.toHaveBeenCalled();

        dialog.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 20 }));
        expect(close).toHaveBeenCalledOnce();
        expect(component.selectedService()).toBeUndefined();
    });

    it('dismisses the update success message after five seconds', () => {
        vi.useFakeTimers();
        try {
            api.updateService.mockReturnValue(of(saved));
            component.openEditDialog(saved);
            component.submit();
            fixture.detectChanges();
            expect(component.successMessage()).toContain('was updated');

            vi.advanceTimersByTime(5000);
            fixture.detectChanges();
            expect(component.successMessage()).toBe('');
        } finally {
            vi.useRealTimers();
        }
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
            autoTranslate: true, englishOverrides: {name: '', summary: '', description: '', inclusions: []},
            summary: legacy.summary,
            description: 'Updated',
            minDuration: null,
            maxDuration: null,
            inclusions: [],
            prices: []
        });
    });

    it('preserves manual English text and leaves blank fields for automatic translation', () => {
        validForm();
        component.englishOverrides.controls.description.setValue('My preferred English description');
        component.submit();
        expect(api.createService).toHaveBeenCalledWith(expect.objectContaining({
            autoTranslate: true,
            englishOverrides: {
                name: '', summary: '', description: 'My preferred English description', inclusions: []
            }
        }));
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

    it('focuses the maximum duration when the duration range is reversed', () => {
        const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
        dialog.open = true;
        validForm();
        component.form.controls.maxDuration.setValue(20);
        component.submit();
        fixture.detectChanges();

        expect(document.activeElement?.id).toBe('max-duration');
    });

    it('preserves entered values and focuses the field named in a server error', () => {
        const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
        dialog.open = true;
        validForm();
        api.createService.mockReturnValue(
            throwError(() => ({ status: 400, error: { errors: { 'prices[0].amount': 'Invalid price' } } }))
        );
        component.submit();
        fixture.detectChanges();
        expect(document.activeElement?.id).toBe('amount-0');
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

    function element<T extends HTMLElement>(selector: string): T {
        return (fixture.nativeElement as HTMLElement).querySelector<T>(selector)!;
    }

    function click(selector: string): void {
        element<HTMLButtonElement>(selector).click();
        fixture.detectChanges();
    }

    function submitForm(): void {
        element<HTMLFormElement>('.create-dialog form').dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
        );
        fixture.detectChanges();
    }

    it('shows catalog loading and retry states, then displays the service image', () => {
        const responses = new Subject<ServiceResponse[]>();
        api.getAllServices.mockReturnValueOnce(responses);
        component.loadServices();
        fixture.detectChanges();
        expect(element('[aria-labelledby="catalog-heading"] [role="status"]').textContent)
            .toContain('Loading services');

        responses.error(new Error('offline'));
        fixture.detectChanges();
        expect(element('[aria-labelledby="catalog-heading"] [role="alert"]').textContent)
            .toContain('Unable to load services');

        const imageUrl = '/images/rims.png';
        api.getAllServices.mockReturnValueOnce(of([{ ...saved, imageUrl }]));
        click('[aria-labelledby="catalog-heading"] button.secondary-button');
        expect(element<HTMLImageElement>('.service-card img').getAttribute('src')).toBe(imageUrl);
        click('.service-card-trigger');
        expect(element<HTMLImageElement>('.details-dialog img').alt).toBe(saved.name);
    });

    it('renders an inactive legacy service with no duration or pricing and closes on Escape or through the header', () => {
        const legacy = { ...saved, active: false, minDuration: null, maxDuration: null, prices: [] };
        component.services.set([legacy]);
        fixture.detectChanges();
        click('.service-card-trigger');
        const details = element<HTMLDialogElement>('.details-dialog');
        const close = details.close;
        expect(details.textContent).toContain('Not specified');
        expect(details.textContent).toContain('Pricing not yet available');
        expect(details.textContent).toContain('Reactivate');

        const escape = new Event('cancel', { cancelable: true });
        details.dispatchEvent(escape);
        fixture.detectChanges();
        expect(escape.defaultPrevented).toBe(true);
        expect(close).toHaveBeenCalledOnce();
        expect(component.selectedService()).toBeUndefined();

        click('.service-card-trigger');
        click('[aria-label="Close service details"]');
        expect(close).toHaveBeenCalledTimes(2);
    });

    it('cancels the create dialog with either button or Escape and resets the draft on reopening', () => {
        const dialog = element<HTMLDialogElement>('.create-dialog');
        click('.page-heading .primary-button');
        expect(dialog.showModal).toHaveBeenCalledOnce();
        validForm();
        click('.form-actions button[type="button"]');
        expect(dialog.close).toHaveBeenCalledOnce();
        expect(component.form.controls.name.value).toBe('');

        click('.page-heading .primary-button');
        validForm();
        click('[aria-label="Close service dialog"]');
        expect(dialog.close).toHaveBeenCalledTimes(2);

        click('.page-heading .primary-button');
        const escape = new Event('cancel', { cancelable: true });
        dialog.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(true);
        expect(dialog.close).toHaveBeenCalledTimes(3);
    });

    it('prevents duplicate creates and keeps the dialog open while saving', () => {
        const response = new Subject<ServiceResponse>();
        api.createService.mockReturnValueOnce(response);
        click('.page-heading .primary-button');
        validForm();
        submitForm();

        const dialog = element<HTMLDialogElement>('.create-dialog');
        expect(element<HTMLFieldSetElement>('.form-fields').disabled).toBe(true);
        expect(element<HTMLButtonElement>('.form-actions button[type="submit"]').textContent)
            .toContain('Creating');
        const escape = new Event('cancel', { cancelable: true });
        dialog.dispatchEvent(escape);
        submitForm();
        expect(escape.defaultPrevented).toBe(true);
        expect(dialog.close).not.toHaveBeenCalled();
        expect(api.createService).toHaveBeenCalledOnce();

        response.next(saved);
        response.complete();
        fixture.detectChanges();
        expect(dialog.close).toHaveBeenCalledOnce();
        expect(element('.services-page > [role="status"]').textContent).toContain('was created');
    });

    it.each([
        [401, 'Please sign in again.'],
        [403, 'Only owners can manage services.'],
        [400, 'Please verify your service details.'],
        [500, 'Unable to create service. Please try again.'],
    ])('preserves the draft and focuses the validation summary on HTTP %s', (status, message) => {
        element<HTMLDialogElement>('.create-dialog').open = true;
        validForm();
        api.createService.mockReturnValueOnce(throwError(() => ({
            status, error: status === 400 ? { errors: { unexpected: false } } : undefined,
        })));
        submitForm();
        expect(element('.validation-summary').textContent).toContain(message);
        expect(document.activeElement).toBe(element('.validation-summary'));
        expect(component.form.controls.name.value).toBe(' Rims ');
        expect(component.saving()).toBe(false);
    });

    it('uses the generic validation message when a bad request has no field details', () => {
        validForm();
        api.createService.mockReturnValueOnce(throwError(() => ({ status: 400 })));
        submitForm();
        expect(element('.validation-summary').textContent).toContain('Please verify your service details');
    });

    it('keeps an edited draft available after a failed update', () => {
        const pending = new Subject<ServiceResponse>();
        api.updateService.mockReturnValueOnce(pending);
        component.openEditDialog(saved);
        component.form.controls.description.setValue('Revised description');
        submitForm();
        expect(element<HTMLButtonElement>('.form-actions button[type="submit"]').textContent)
            .toContain('Saving');

        pending.error({ status: 500 });
        fixture.detectChanges();
        expect(element('.validation-summary').textContent).toContain('Unable to update service');
        expect(element<HTMLTextAreaElement>('#service-description').value).toBe('Revised description');
        expect(component.editing()).toBe(saved);
    });

    it.each([true, false])('recovers from a service status error (active=%s)', (active) => {
        const existing = { ...saved, active };
        const pending = new Subject<void>();
        api.setServiceActive.mockReturnValueOnce(pending).mockReturnValueOnce(of(undefined));
        api.getAllServices.mockReturnValue(of([{ ...existing, active: !active }]));
        component.services.set([existing]);
        fixture.detectChanges();
        click('.service-card-trigger');
        const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
        try {
            if (active) {
                click('.details-dialog .card-actions button:last-child');
                expect(api.setServiceActive).not.toHaveBeenCalled();
            }
            click('.details-dialog .card-actions button:last-child');
            expect(element<HTMLButtonElement>('.details-dialog .card-actions button:last-child').disabled)
                .toBe(true);
            component.toggleServiceStatus(existing);
            expect(api.setServiceActive).toHaveBeenCalledExactlyOnceWith(saved.serviceId, !active);

            pending.error(new Error('offline'));
            fixture.detectChanges();
            const message = active ? 'Unable to deactivate' : 'Unable to reactivate';
            expect(element('.services-page > [role="alert"]').textContent).toContain(message);
            expect(element('.details-dialog [role="alert"]').textContent).toContain(message);
            expect(element<HTMLButtonElement>('.details-dialog .card-actions button:last-child').disabled)
                .toBe(false);
            click('.details-dialog .card-actions button:last-child');
            expect(element('.details-dialog [role="status"]').textContent)
                .toContain(active ? 'was deactivated' : 'was reactivated');
            expect(element('.details-dialog [role="alert"]')).toBeNull();
            if (!active) expect(confirm).not.toHaveBeenCalled();
        } finally {
            confirm.mockRestore();
        }
    });

    it('offers unique prices up to the limit and keeps one pricing row during creation', () => {
        click('.page-heading .primary-button');
        expect(element<HTMLButtonElement>('[aria-label="Remove pricing option 1"]').disabled).toBe(true);
        component.removePrice(0);
        expect(component.prices.length).toBe(1);
        for (let index = 1; index < 12; index++) click('button[data-validation-field="prices"]');
        expect(new Set(component.prices.getRawValue().map(({ vehicleType, methodType }) =>
            vehicleType + ':' + methodType,
        )).size).toBe(12);
        expect(element<HTMLButtonElement>('button[data-validation-field="prices"]').disabled).toBe(true);
        component.addPrice();
        expect(component.prices.length).toBe(12);

        click('[aria-label="Remove pricing option 2"]');
        expect(component.prices.length).toBe(11);
        click('button[data-validation-field="prices"]');
        expect(component.prices.length).toBe(12);
    });

    it('shows errors for a missing price list, blank custom labels and duplicate prices', () => {
        validForm();
        component.prices.at(0).controls.pricingType.setValue(' ');
        submitForm();
        expect(element('.price-row').textContent).toContain('Enter a custom pricing label');

        component.prices.at(0).controls.pricingType.setValue('Per rim');
        component.addPrice();
        component.prices.at(1).patchValue({ vehicleType: 'CAR', methodType: 'NOT_APPLICABLE', amount: -1 });
        submitForm();
        expect(element('.price-row').textContent).toContain('Duplicate vehicle and method combination');
        expect(element('[aria-label="Pricing option 2"]').textContent).toContain('Enter a nonnegative amount');

        component.prices.clear();
        submitForm();
        expect(element('.form-fields').textContent).toContain('Add at least one pricing option');
        expect(api.createService).not.toHaveBeenCalled();
    });

    it('lets an owner remove the last price in edit mode and retains an unspecified type on save', () => {
        const legacy = { ...saved, prices: [{ ...saved.prices[0], pricingType: null }] };
        api.updateService.mockReturnValue(of(legacy));
        component.openEditDialog(legacy);
        fixture.detectChanges();
        expect(element<HTMLSelectElement>('#pricing-type-0').value).toBe('');
        submitForm();
        expect(api.updateService).toHaveBeenCalledWith(saved.serviceId, expect.objectContaining({
            prices: [expect.objectContaining({ pricingType: null })],
        }));

        component.openEditDialog(legacy);
        fixture.detectChanges();
        click('[aria-label="Remove pricing option 1"]');
        submitForm();
        expect(api.updateService).toHaveBeenLastCalledWith(saved.serviceId, expect.objectContaining({ prices: [] }));
    });

    it('filters inactive services and the service being edited out of the inclusion search', () => {
        component.services.set([
            { ...saved, inclusions: ['Wheel cleaning'] },
            { ...saved, serviceId: 'active', name: 'Glass cleaning' },
            { ...saved, serviceId: 'inactive', name: 'Discontinued', active: false },
        ]);
        component.openEditDialog({ ...saved, inclusions: [] });
        fixture.detectChanges();
        click('button[data-inclusion-controls]');
        const input = element<HTMLInputElement>('[aria-label="Included service 1"]');
        input.dispatchEvent(new FocusEvent('focus'));
        fixture.detectChanges();
        expect(element('.inclusion-options').textContent).toContain('Glass cleaning');
        expect(element('.inclusion-options').textContent).toContain('Wheel cleaning');
        expect(element('.inclusion-options').textContent).not.toContain(saved.name);
        expect(element('.inclusion-options').textContent).not.toContain('Discontinued');

        const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        input.dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(true);

        component.addInclusion('Existing inclusion');
        fixture.detectChanges();
        click('[aria-label="Remove included service 2"]');
        expect(component.browsingInclusion()).toBe(component.inclusions.at(0));
        submitForm();
        expect(element('.form-fields').textContent).toContain('Enter an included service');
        click('[aria-label="Remove included service 1"]');
        expect(component.browsingInclusion()).toBeNull();
    });

    it('stops adding inclusions when the maximum is reached', () => {
        for (let index = 0; index < 99; index++) component.addInclusion('Service ' + index);
        click('button[data-inclusion-controls]');
        expect(element<HTMLButtonElement>('button[data-inclusion-controls]').disabled).toBe(true);
        component.addInclusion('Extra');
        component.addIncludedService();
        expect(component.inclusions.length).toBe(100);
        expect(component.browsingInclusion()).toBe(component.inclusions.at(99));
    });

    it('formats fixed durations and prices, and falls back to labels from newer catalog entries', () => {
        const existing: ServiceResponse = {
            ...saved,
            maxDuration: saved.minDuration,
            prices: ['STARTING_AT', 'FIXED', '', null].map((pricingType, index) => ({
                ...saved.prices[0],
                servicePriceId: 'price-' + index,
                vehicleType: 'VAN' as ServiceResponse['prices'][number]['vehicleType'],
                methodType: 'STEAM' as ServiceResponse['prices'][number]['methodType'],
                pricingType,
            })),
        };
        component.services.set([existing]);
        fixture.detectChanges();
        click('.service-card-trigger');
        expect(element('.details-dialog').textContent).toContain('30 min');
        expect(element('.price-list').textContent).toContain('VAN · STEAM');
        expect(element('.price-list').textContent).toContain('Starting at');
        expect(element('.price-list').querySelectorAll('li')).toHaveLength(4);
        expect(component.priceLabel(null, null)).toBe('');
    });


    describe('service image', () => {
        const dataUrl = 'data:image/png;base64,AA==';
        const png = new File(['image'], 'service.png', { type: 'image/png' });
        let readers: StubFileReader[];
        let images: StubImage[];

        class StubFileReader {
            result: string | null = null;
            onload?: () => void;
            onerror?: () => void;
            readAsDataURL = vi.fn();

            constructor() {
                readers.push(this);
            }

            succeed() {
                this.result = dataUrl;
                this.onload?.();
            }

            fail() {
                this.onerror?.();
            }
        }

        class StubImage {
            src = '';
            naturalWidth = 200;
            naturalHeight = 100;
            onload?: () => void;
            onerror?: () => void;

            constructor() {
                images.push(this);
            }

            succeed(width = 200, height = 100) {
                this.naturalWidth = width;
                this.naturalHeight = height;
                this.onload?.();
            }

            fail() {
                this.onerror?.();
            }
        }

        function selectFile(file?: File): void {
            const input = element<HTMLInputElement>('#service-image');
            Object.defineProperty(input, 'files', { configurable: true, value: file ? [file] : [] });
            input.dispatchEvent(new Event('change'));
            fixture.detectChanges();
        }

        beforeEach(() => {
            readers = [];
            images = [];
            vi.stubGlobal('FileReader', StubFileReader);
            vi.stubGlobal('Image', StubImage);
            click('.page-heading .primary-button');
        });

        afterEach(() => vi.unstubAllGlobals());

        it('keeps the saved image on a text edit and discards a canceled removal', () => {
            const existing = { ...saved, imageUrl: '/api/services/new-id/image?v=old' };
            component.openEditDialog(existing);
            fixture.detectChanges();
            expect(element<HTMLImageElement>('.image-preview').getAttribute('src')).toBe(existing.imageUrl);
            click('[data-action="remove-service-image"]');
            fixture.detectChanges();
            expect(element('.image-preview')).toBeNull();

            component.closeCreateDialog();
            component.openEditDialog(existing);
            fixture.detectChanges();
            expect(element<HTMLImageElement>('.image-preview').getAttribute('src')).toBe(existing.imageUrl);
            api.updateService.mockReturnValue(of(existing));
            component.submit();
            expect(api.updateService.mock.calls[0][1]).not.toHaveProperty('removeImage');
            expect(api.updateService.mock.calls[0][1]).not.toHaveProperty('imageDataUrl');
        });

        it('replaces or removes an existing image only when saved', () => {
            const existing = { ...saved, imageUrl: '/api/services/new-id/image?v=old' };
            api.updateService.mockReturnValue(of(existing));
            component.openEditDialog(existing);
            fixture.detectChanges();
            selectFile(png);
            readers[0].succeed();
            images[0].succeed();
            fixture.detectChanges();
            expect(element<HTMLImageElement>('.image-preview').getAttribute('src')).toBe(dataUrl);
            component.submit();
            expect(api.updateService).toHaveBeenCalledWith(existing.serviceId,
                expect.objectContaining({ imageDataUrl: dataUrl }));

            component.openEditDialog(existing);
            fixture.detectChanges();
            click('[data-action="remove-service-image"]');
            component.submit();
            expect(api.updateService).toHaveBeenLastCalledWith(existing.serviceId,
                expect.objectContaining({ removeImage: true }));
        });

        it('ignores a canceled selection, waits for validation and submits the preview data', () => {
            selectFile();
            expect(readers).toHaveLength(0);
            validForm();
            selectFile(png);
            expect(readers[0].readAsDataURL).toHaveBeenCalledExactlyOnceWith(png);
            expect(element('.image-field [role="status"]').textContent).toContain('Reading image');
            expect(element<HTMLButtonElement>('.form-actions button[type="submit"]').disabled).toBe(true);
            submitForm();
            expect(api.createService).not.toHaveBeenCalled();

            readers[0].succeed();
            expect(images[0].src).toBe(dataUrl);
            images[0].succeed(4096, 4096);
            fixture.detectChanges();
            expect(element<HTMLImageElement>('.image-preview').getAttribute('src')).toBe(dataUrl);
            expect(element<HTMLButtonElement>('.form-actions button[type="submit"]').disabled).toBe(false);

            submitForm();
            expect(api.createService).toHaveBeenCalledWith(expect.objectContaining({ imageDataUrl: dataUrl }));
        });

        it('rejects an oversized file and allows the owner to clear the validation error', () => {
            const oversized = new File([new Uint8Array(1048577)], 'oversized.png', { type: 'image/png' });
            selectFile(oversized);
            expect(readers).toHaveLength(0);
            expect(element('.image-field [role="alert"]').textContent).toContain('Image size cannot exceed 1 MB');

            validForm();
            element<HTMLDialogElement>('.create-dialog').open = true;
            submitForm();
            expect(api.createService).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(element('#choose-service-image'));

            click('[data-action="remove-service-image"]');
            expect(element('.image-field [role="alert"]')).toBeNull();
            expect(element<HTMLInputElement>('#service-image').value).toBe('');
        });

        it.each([[4097, 100], [100, 4097]])('rejects dimensions of %d × %d', (width, height) => {
            selectFile(png);
            readers[0].succeed();
            images[0].succeed(width, height);
            fixture.detectChanges();
            expect(element('.image-field [role="alert"]').textContent)
                .toContain('Image dimensions cannot exceed 4096');
            expect(element('.image-preview')).toBeNull();
        });

        it.each([false, true])('reports image read or decode failures (decode=%s)', (decode) => {
            selectFile(png);
            if (decode) {
                readers[0].succeed();
                images[0].fail();
            } else {
                readers[0].fail();
            }
            fixture.detectChanges();

            expect(element('.image-field [role="alert"]').textContent)
                .toContain(decode ? 'Unable to decode this image' : 'Unable to read the selected image');
            expect(element('.image-field [role="status"]')).toBeNull();
            expect(element('.image-preview')).toBeNull();
        });

        it.each(['read success', 'read error', 'decode success', 'decode error'])(
            'ignores stale callbacks after replacing a selection (%s)',
            (stage) => {
                selectFile(png);
                if (stage.startsWith('decode')) readers[0].succeed();
                click('[data-action="remove-service-image"]');
                selectFile(png);

                if (stage === 'read success') readers[0].succeed();
                if (stage === 'read error') readers[0].fail();
                if (stage === 'decode success') images[0].succeed();
                if (stage === 'decode error') images[0].fail();
                fixture.detectChanges();

                expect(element('.image-field [role="status"]').textContent).toContain('Reading image');
                expect(element('.image-field [role="alert"]')).toBeNull();
                expect(element('.image-preview')).toBeNull();
                readers[1].succeed();
                images.at(-1)!.succeed();
                fixture.detectChanges();
                expect(element<HTMLImageElement>('.image-preview').getAttribute('src')).toBe(dataUrl);
            },
        );
    });


    it('shows required service field messages and focuses the first invalid field', () => {
        element<HTMLDialogElement>('.create-dialog').open = true;
        submitForm();

        const form = element('.form-fields');
        expect(form.textContent).toContain('Enter a service name');
        expect(form.textContent).toContain('Enter a short summary');
        expect(form.textContent).toContain('Enter a description');
        expect(document.activeElement).toBe(element('#service-name'));
        expect(api.createService).not.toHaveBeenCalled();
    });

    it('does not move focus for validation after the draft is canceled before rendering', () => {
        const dialog = element<HTMLDialogElement>('.create-dialog');
        dialog.open = true;
        const nameFocus = vi.spyOn(element('#service-name'), 'focus');
        const summaryFocus = vi.spyOn(element('.validation-summary'), 'focus');
        element<HTMLFormElement>('.create-dialog form').dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
        );
        expect(component.errorMessage()).toContain('required');

        click('[aria-label="Close service dialog"]');
        expect(dialog.close).toHaveBeenCalledOnce();
        expect(component.errorMessage()).toBe('');
        expect(nameFocus).not.toHaveBeenCalled();
        expect(summaryFocus).not.toHaveBeenCalled();
    });

});

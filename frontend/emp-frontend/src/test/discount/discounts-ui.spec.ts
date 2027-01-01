import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LanguageService } from 'shared';
import { Discounts } from '../../app/pages/discounts/discounts';
import { DiscountManagementService } from '../../app/pages/discounts/discount-management.service';
import {
    DiscountRequest,
    DiscountResponse
} from '../../app/pages/discounts/discount.model';
import { ServiceManagementService } from '../../app/pages/services/service-management.service';
import { ServiceResponse } from '../../app/pages/services/service.model';

describe('Discounts UI', () => {
    let fixture: ComponentFixture<Discounts>;
    let component: Discounts;
    let page: HTMLElement;

    const discount: DiscountResponse = {
        discountId: 'discount-1',
        percentageOff: 15,
        description: 'Summer promotion',
        startDate: '2026-06-01',
        endDate: '2099-06-30',
        active: true,
        serviceIds: ['service-1']
    };

    const service: ServiceResponse = {
        serviceId: 'service-1',
        name: 'Exterior wash',
        summary: 'Exterior cleaning',
        description: 'Complete exterior cleaning',
        minDuration: 30,
        maxDuration: 45,
        inclusions: [],
        prices: [],
        imageUrl: null,
        active: true
    };

    const services: ServiceResponse[] = [
        service,
        {
            ...service,
            serviceId: 'service-2',
            name: 'Interior wash'
        },
        {
            ...service,
            serviceId: 'service-3',
            name: 'Inactive service',
            active: false
        }
    ];

    let api: {
        getAllDiscounts: ReturnType<typeof vi.fn>;
        createDiscount: ReturnType<typeof vi.fn>;
        updateDiscount: ReturnType<typeof vi.fn>;
        deleteDiscount: ReturnType<typeof vi.fn>;
        setDiscountActive: ReturnType<typeof vi.fn>;
    };

    let serviceApi: {
        getAllServices: ReturnType<typeof vi.fn>;
    };

    beforeEach(() => {
        api = {
            getAllDiscounts: vi.fn(() => of([discount])),
            createDiscount: vi.fn(() => of(discount)),
            updateDiscount: vi.fn(() => of(discount)),
            deleteDiscount: vi.fn(() => of(void 0)),
            setDiscountActive: vi.fn(() => of(void 0))
        };

        serviceApi = {
            getAllServices: vi.fn(() => of(services))
        };

        TestBed.configureTestingModule({
            imports: [Discounts],
            providers: [
                {
                    provide: DiscountManagementService,
                    useValue: api
                },
                {
                    provide: ServiceManagementService,
                    useValue: serviceApi
                },
                {
                    provide: LanguageService,
                    useValue: {
                        text: signal({ percentageOff: '%' }),
                        language: signal('en'),
                        translate: (value: string) => value,
                        serviceText: (service: ServiceResponse) => service.name
                    }
                }
            ]
        });

        fixture = TestBed.createComponent(Discounts);
        component = fixture.componentInstance;
        page = fixture.nativeElement as HTMLElement;

        fixture.detectChanges();

        page.querySelectorAll<HTMLDialogElement>('dialog').forEach(dialog => {
            Object.defineProperty(dialog, 'showModal', {
                configurable: true,
                value: () => dialog.setAttribute('open', '')
            });

            Object.defineProperty(dialog, 'close', {
                configurable: true,
                value: () => dialog.removeAttribute('open')
            });
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    function openCreateDialog(): HTMLDialogElement {
        page.querySelector<HTMLButtonElement>(
            '.page-heading .primary-button'
        )!.click();

        fixture.detectChanges();

        return page.querySelector<HTMLDialogElement>(
            'dialog[aria-labelledby="discount-dialog-heading"]'
        )!;
    }

    function submitForm(dialog: HTMLDialogElement): void {
        dialog.querySelector('form')!.dispatchEvent(
            new Event('submit', {
                bubbles: true,
                cancelable: true
            })
        );

        fixture.detectChanges();
    }

    it('displays the existing discount with its percentage and status', () => {
        const card = page.querySelector('.discount-card');

        expect(card).not.toBeNull();
        expect(card?.textContent).toContain('Summer promotion');

        expect(card?.querySelector('.discount-badge')?.textContent)
            .toContain('15%');

        expect(card?.querySelector('.status-badge')?.textContent?.trim())
            .toBe('Active');
    });

    it('displays a loading message while discounts are being retrieved', () => {
        const response = new Subject<DiscountResponse[]>();

        api.getAllDiscounts.mockReturnValue(response.asObservable());

        component.loadDiscounts();
        fixture.detectChanges();

        expect(page.querySelector('[role="status"]')?.textContent)
            .toContain('Loading discounts');

        expect(page.querySelector('.discount-card')).toBeNull();

        response.next([discount]);
        response.complete();

        fixture.detectChanges();

        expect(page.querySelector('.discount-card')).not.toBeNull();
    });

    it('displays an empty state when no discounts exist', () => {
        api.getAllDiscounts.mockReturnValue(of([]));

        component.loadDiscounts();
        fixture.detectChanges();

        expect(page.querySelector('.empty-state')?.textContent)
            .toContain('No discounts yet');

        expect(page.querySelectorAll('.discount-card')).toHaveLength(0);
    });

    it('displays an error when discounts cannot be loaded', () => {
        api.getAllDiscounts.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        component.loadDiscounts();
        fixture.detectChanges();

        expect(page.querySelector('[role="alert"]')?.textContent)
            .toContain('Unable to load discounts');
    });

    it('opens and closes the create discount dialog', () => {
        const dialog = openCreateDialog();

        expect(dialog.open).toBe(true);

        expect(dialog.querySelector('h2')?.textContent)
            .toContain('Create a discount');

        dialog.querySelector<HTMLButtonElement>('.close-button')!.click();

        fixture.detectChanges();

        expect(dialog.open).toBe(false);
    });

    it('displays validation errors when required fields are missing', () => {
        const dialog = openCreateDialog();

        submitForm(dialog);

        expect(dialog.textContent)
            .toContain('Enter a percentage between 0.01 and 100.');

        expect(dialog.textContent)
            .toContain('Description is required');

        expect(dialog.textContent)
            .toContain('Select at least one service.');

        expect(api.createDiscount).not.toHaveBeenCalled();
    });

    it('displays an error when the end date is before the start date', () => {
        const dialog = openCreateDialog();

        component.form.patchValue({
            startDate: '2027-06-30',
            endDate: '2027-06-01'
        });

        fixture.detectChanges();

        expect(dialog.textContent)
            .toContain('The end date must be on or after the start date.');

        submitForm(dialog);

        expect(api.createDiscount).not.toHaveBeenCalled();
    });

    it('allows selecting and deselecting all active services', () => {
        const dialog = openCreateDialog();

        const checkboxes = dialog.querySelectorAll<HTMLInputElement>(
            '.service-selection input[type="checkbox"]'
        );

        expect(checkboxes).toHaveLength(3);

        checkboxes[0].click();
        fixture.detectChanges();

        expect(component.selectedServiceIds()).toEqual([
            'service-1',
            'service-2'
        ]);

        expect(checkboxes[1].checked).toBe(true);
        expect(checkboxes[2].checked).toBe(true);

        expect(dialog.textContent).not.toContain('Inactive service');

        checkboxes[1].click();
        fixture.detectChanges();

        expect(component.selectedServiceIds()).toEqual([
            'service-2'
        ]);

        expect(checkboxes[0].checked).toBe(false);

        checkboxes[0].click();
        fixture.detectChanges();

        checkboxes[0].click();
        fixture.detectChanges();

        expect(component.selectedServiceIds()).toEqual([]);
    });

    it('displays a message when no active services are available', () => {
        component.services.set([{
            ...service,
            active: false
        }]);

        fixture.detectChanges();

        const dialog = openCreateDialog();

        expect(dialog.textContent)
            .toContain('No active services available.');
    });

    it('creates a discount and displays a success message', () => {
        const dialog = openCreateDialog();

        const request: DiscountRequest = {
            percentageOff: 15,
            description: 'Summer promotion',
            startDate: '2026-06-01',
            endDate: '2099-06-30',
            serviceIds: ['service-1']
        };

        component.form.setValue({
            percentageOff: request.percentageOff,
            description: request.description,
            startDate: request.startDate,
            endDate: request.endDate
        });

        component.selectedServiceIds.set(['service-1']);

        fixture.detectChanges();

        submitForm(dialog);

        expect(api.createDiscount).toHaveBeenCalledWith(request);
        expect(dialog.open).toBe(false);

        expect(page.querySelector('.success')?.textContent)
            .toContain('Discount created successfully.');
    });

    it('disables the form controls while saving a discount', () => {
        const response = new Subject<DiscountResponse>();

        api.createDiscount.mockReturnValue(response.asObservable());

        const dialog = openCreateDialog();

        component.form.setValue({
            percentageOff: 15,
            description: 'Summer promotion',
            startDate: '2026-06-01',
            endDate: '2099-06-30'
        });

        component.selectedServiceIds.set(['service-1']);

        fixture.detectChanges();

        submitForm(dialog);

        expect(dialog.querySelector<HTMLButtonElement>(
            'button[type="submit"]'
        )?.disabled).toBe(true);

        expect(dialog.querySelector<HTMLButtonElement>(
            '.close-button'
        )?.disabled).toBe(true);

        expect(dialog.querySelector<HTMLFieldSetElement>(
            '.form-fields'
        )?.disabled).toBe(true);

        expect(dialog.textContent).toContain('Saving...');

        response.next(discount);
        response.complete();

        fixture.detectChanges();

        expect(dialog.open).toBe(false);
        expect(component.saving()).toBe(false);
    });

    it('keeps the dialog open when saving fails', () => {
        api.createDiscount.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        const dialog = openCreateDialog();

        component.form.setValue({
            percentageOff: 15,
            description: 'Summer promotion',
            startDate: '2026-06-01',
            endDate: '2099-06-30'
        });

        component.selectedServiceIds.set(['service-1']);

        fixture.detectChanges();

        submitForm(dialog);

        expect(dialog.open).toBe(true);

        expect(dialog.querySelector('[role="alert"]')?.textContent)
            .toContain('Unable to save the discount');

        expect(dialog.querySelector<HTMLButtonElement>(
            'button[type="submit"]'
        )?.disabled).toBe(false);
    });

    it('opens the edit dialog with the existing discount information', () => {
        const buttons = page.querySelectorAll<HTMLButtonElement>(
            '.menu-options button'
        );

        buttons[1].click();
        fixture.detectChanges();

        const dialog = page.querySelector<HTMLDialogElement>(
            'dialog[aria-labelledby="discount-dialog-heading"]'
        )!;

        expect(dialog.open).toBe(true);

        expect(dialog.querySelector('h2')?.textContent)
            .toContain('Edit discount');

        expect(dialog.querySelector<HTMLInputElement>('#percentage')?.value)
            .toBe('15');

        expect(dialog.querySelector<HTMLTextAreaElement>('#description')?.value)
            .toBe('Summer promotion');

        expect(dialog.querySelector('button[type="submit"]')?.textContent)
            .toContain('Save changes');
    });

    it('opens and closes the discount details dialog', () => {
        page.querySelector<HTMLButtonElement>(
            '.menu-options button'
        )!.click();

        fixture.detectChanges();

        const dialog = page.querySelector<HTMLDialogElement>(
            '.details-dialog'
        )!;

        expect(dialog.open).toBe(true);
        expect(dialog.textContent).toContain('Summer promotion');
        expect(dialog.textContent).toContain('Exterior wash');

        dialog.querySelector<HTMLButtonElement>('.close-button')!.click();

        fixture.detectChanges();

        expect(dialog.open).toBe(false);
        expect(component.selectedDiscount()).toBeNull();
    });

    it('displays a message when the discount has no associated services', () => {
        component.discounts.set([{
            ...discount,
            serviceIds: []
        }]);

        fixture.detectChanges();

        page.querySelector<HTMLButtonElement>(
            '.menu-options button'
        )!.click();

        fixture.detectChanges();

        expect(page.querySelector('.details-dialog')?.textContent)
            .toContain('No services found.');
    });

    it('allows an active discount to be deactivated', () => {
        page.querySelector<HTMLButtonElement>('.toggle-button')!.click();

        fixture.detectChanges();

        expect(api.setDiscountActive)
            .toHaveBeenCalledWith('discount-1', false);

        expect(page.querySelector('.status-badge')?.textContent?.trim())
            .toBe('Inactive');

        expect(page.querySelector('.toggle-button')?.textContent?.trim())
            .toBe('Reactivate');
    });

    it('prevents an expired inactive discount from being reactivated', () => {
        component.discounts.set([{
            ...discount,
            active: false,
            startDate: '2000-01-01',
            endDate: '2000-01-31'
        }]);

        fixture.detectChanges();

        expect(page.querySelector<HTMLButtonElement>(
            '.toggle-button'
        )?.disabled).toBe(true);

        expect(page.querySelector('.status-badge')?.textContent?.trim())
            .toBe('Inactive');

        expect(api.setDiscountActive).not.toHaveBeenCalled();
    });

    it('allows the owner to delete a discount after confirmation', () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);

        page.querySelector<HTMLButtonElement>('.delete-option')!.click();

        fixture.detectChanges();

        expect(api.deleteDiscount)
            .toHaveBeenCalledWith('discount-1');

        expect(page.querySelector('.discount-card')).toBeNull();
        expect(page.querySelector('.empty-state')).not.toBeNull();

        expect(page.querySelector('.success')?.textContent)
            .toContain('Discount deleted successfully.');
    });

    it('closes an open discount action menu when clicking outside', () => {
        const menu = page.querySelector<HTMLDetailsElement>(
            '.card-menu details'
        )!;

        menu.setAttribute('open', '');

        expect(menu.open).toBe(true);

        document.dispatchEvent(new MouseEvent('click', {
            bubbles: true
        }));

        fixture.detectChanges();

        expect(menu.open).toBe(false);
    });
});

import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { LanguageService } from 'shared';
import { Discounts } from '../../app/pages/discounts/discounts';
import { DiscountManagementService } from '../../app/pages/discounts/discount-management.service';
import {
    DiscountRequest,
    DiscountResponse
} from '../../app/pages/discounts/discount.model';
import { ServiceManagementService } from '../../app/pages/services/service-management.service';
import { ServiceResponse } from '../../app/pages/services/service.model';

describe('Discounts', () => {
    let component: Discounts;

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

    const discount: DiscountResponse = {
        discountId: 'discount-123',
        percentageOff: 15,
        description: 'Summer promotion',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        active: false,
        serviceIds: ['service-1']
    };

    const services: ServiceResponse[] = [
        {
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
        },
        {
            serviceId: 'service-2',
            name: 'Interior wash',
            summary: 'Interior cleaning',
            description: 'Complete interior cleaning',
            minDuration: 30,
            maxDuration: 45,
            inclusions: [],
            prices: [],
            imageUrl: null,
            active: true
        },
        {
            serviceId: 'service-3',
            name: 'Inactive service',
            summary: 'Inactive service',
            description: 'Inactive service',
            minDuration: 30,
            maxDuration: 45,
            inclusions: [],
            prices: [],
            imageUrl: null,
            active: false
        }
    ];

    const validRequest: DiscountRequest = {
        percentageOff: 15,
        description: 'Summer promotion',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        serviceIds: ['service-1']
    };

    function fillValidForm(): void {
        component.form.setValue({
            percentageOff: validRequest.percentageOff,
            description: validRequest.description,
            startDate: validRequest.startDate,
            endDate: validRequest.endDate
        });

        component.selectedServiceIds.set(['service-1']);
    }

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
                { provide: DiscountManagementService, useValue: api },
                { provide: ServiceManagementService, useValue: serviceApi },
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
        }).overrideComponent(Discounts, {
            set: { template: '' }
        });

        const fixture = TestBed.createComponent(Discounts);
        component = fixture.componentInstance;

        fixture.detectChanges();

        const dialog = {
            showModal: vi.fn(),
            close: vi.fn()
        };

        Object.defineProperty(component, 'discountDialog', {
            value: { nativeElement: dialog },
            configurable: true
        });

        Object.defineProperty(component, 'detailsDialog', {
            value: { nativeElement: dialog },
            configurable: true
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should load discounts and services on initialization', () => {
        expect(api.getAllDiscounts).toHaveBeenCalled();
        expect(serviceApi.getAllServices).toHaveBeenCalled();
        expect(component.discounts()).toEqual([discount]);
        expect(component.services()).toEqual(services);
        expect(component.loading()).toBe(false);
    });

    it('should display an error when discounts cannot load', () => {
        api.getAllDiscounts.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        component.loadDiscounts();

        expect(component.errorMessage()).toBe(
            'Unable to load discounts. Please try again.'
        );
        expect(component.loading()).toBe(false);
    });

    it('should display an error when services cannot load', () => {
        serviceApi.getAllServices.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        component.loadServices();

        expect(component.errorMessage()).toBe(
            'Unable to load services. Please try again.'
        );
    });

    it('should reset the form and open the create dialog', () => {
        component.form.controls.description.setValue('Old description');
        component.selectedServiceIds.set(['service-1']);

        component.openCreateDialog();

        expect(component.editing()).toBeNull();
        expect(component.form.controls.description.value).toBe('');
        expect(component.selectedServiceIds()).toEqual([]);
    });

    it('should populate the form when editing a discount', () => {
        component.openEditDialog(discount);

        expect(component.editing()).toEqual(discount);
        expect(component.form.getRawValue()).toEqual({
            percentageOff: 15,
            description: 'Summer promotion',
            startDate: '2026-06-01',
            endDate: '2026-06-30'
        });
        expect(component.selectedServiceIds()).toEqual(['service-1']);
    });

    it('should not close the dialog while saving', () => {
        component.saving.set(true);

        component.closeDialog();

        expect(component.saving()).toBe(true);
    });

    it('should close and reset the dialog when not saving', () => {
        component.form.controls.description.setValue('Test');

        component.closeDialog();

        expect(component.form.controls.description.value).toBe('');
        expect(component.selectedServiceIds()).toEqual([]);
        expect(component.errorMessage()).toBe('');
    });

    it('should add and remove an individual service', () => {
        component.toggleService('service-1', true);
        component.toggleService('service-2', true);

        expect(component.selectedServiceIds()).toEqual([
            'service-1',
            'service-2'
        ]);

        component.toggleService('service-1', false);

        expect(component.selectedServiceIds()).toEqual(['service-2']);
    });

    it('should select all active services', () => {
        component.toggleAllServices(true);

        expect(component.selectedServiceIds()).toEqual([
            'service-1',
            'service-2'
        ]);
        expect(component.allServicesSelected()).toBe(true);
    });

    it('should clear all selected services', () => {
        component.toggleAllServices(true);
        component.toggleAllServices(false);

        expect(component.selectedServiceIds()).toEqual([]);
        expect(component.allServicesSelected()).toBe(false);
    });

    it('should not select inactive services', () => {
        component.toggleAllServices(true);

        expect(component.selectedServiceIds()).not.toContain('service-3');
    });

    it('should not select all when there are no active services', () => {
        component.services.set([{ ...services[2], active: false }]);

        component.toggleAllServices(true);

        expect(component.selectedServiceIds()).toEqual([]);
        expect(component.allServicesSelected()).toBe(false);
    });

    it('should reject an invalid form without calling the API', () => {
        component.submit();

        expect(component.form.touched).toBe(true);
        expect(component.errorMessage()).toBe(
            'Please complete all required fields correctly.'
        );
        expect(api.createDiscount).not.toHaveBeenCalled();
    });

    it('should reject an end date before the start date', () => {
        component.form.setValue({
            percentageOff: 15,
            description: 'Summer promotion',
            startDate: '2026-06-30',
            endDate: '2026-06-01'
        });
        component.selectedServiceIds.set(['service-1']);

        component.submit();

        expect(api.createDiscount).not.toHaveBeenCalled();
        expect(component.errorMessage()).toBe(
            'Please complete all required fields correctly.'
        );
    });

    it('should reject a discount without selected services', () => {
        fillValidForm();
        component.selectedServiceIds.set([]);

        component.submit();

        expect(api.createDiscount).not.toHaveBeenCalled();
    });

    it('should create a discount successfully', () => {
        fillValidForm();

        component.submit();

        expect(api.createDiscount).toHaveBeenCalledWith(validRequest);
        expect(component.saving()).toBe(false);
        expect(component.successMessage()).toBe(
            'Discount created successfully.'
        );
        expect(component.editing()).toBeNull();
    });

    it('should display an error when creating a discount fails', () => {
        api.createDiscount.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        fillValidForm();
        component.submit();

        expect(component.saving()).toBe(false);
        expect(component.errorMessage()).toBe(
            'Unable to save the discount. Please try again.'
        );
    });

    it('should update an existing discount successfully', () => {
        component.openEditDialog(discount);

        component.submit();

        expect(api.updateDiscount).toHaveBeenCalledWith(
            discount.discountId,
            validRequest
        );
        expect(component.successMessage()).toBe(
            'Discount updated successfully.'
        );
    });

    it('should display an error when updating a discount fails', () => {
        api.updateDiscount.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        component.openEditDialog(discount);
        component.submit();

        expect(component.saving()).toBe(false);
        expect(component.errorMessage()).toBe(
            'Unable to save the discount. Please try again.'
        );
    });

    it('should delete a discount after confirmation', () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        component.discounts.set([discount]);

        component.deleteDiscount(discount);

        expect(api.deleteDiscount).toHaveBeenCalledWith(
            discount.discountId
        );
        expect(component.discounts()).toEqual([]);
        expect(component.deleting()).toBe(false);
        expect(component.successMessage()).toBe(
            'Discount deleted successfully.'
        );
    });

    it('should not delete a discount when confirmation is cancelled', () => {
        vi.spyOn(window, 'confirm').mockReturnValue(false);

        component.deleteDiscount(discount);

        expect(api.deleteDiscount).not.toHaveBeenCalled();
    });

    it('should not start another deletion while one is in progress', () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        component.deleting.set(true);

        component.deleteDiscount(discount);

        expect(api.deleteDiscount).not.toHaveBeenCalled();
    });

    it('should display an error when deleting a discount fails', () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);

        api.deleteDiscount.mockReturnValue(
            throwError(() => new Error('Request failed'))
        );

        component.deleteDiscount(discount);

        expect(component.deleting()).toBe(false);
        expect(component.errorMessage()).toBe(
            'Unable to delete the discount. Please try again.'
        );
    });

    it('should open and close the details dialog', () => {
        component.openDetailsDialog(discount);

        expect(component.selectedDiscount()).toEqual(discount);

        component.closeDetailsDialog();

        expect(component.selectedDiscount()).toBeNull();
    });

    it('should return service names for selected service IDs', () => {
        expect(
            component.getServiceNames(['service-1', 'service-2'])
        ).toEqual(['Exterior wash', 'Interior wash']);
    });

    it('should return an empty list when no service IDs are provided', () => {
        expect(component.getServiceNames([])).toEqual([]);
        expect(component.getServiceNames(null)).toEqual([]);
    });

it('should activate an inactive discount', () => {
    const activeDiscount = {
        ...discount,
        active: false,
        endDate: '2027-06-30'
    };

    component.discounts.set([activeDiscount]);

    component.toggleDiscountStatus(activeDiscount);

    expect(api.setDiscountActive).toHaveBeenCalledWith(
        activeDiscount.discountId,
        true
    );
    expect(component.togglingDiscountId()).toBeNull();
    expect(component.discounts()[0].active).toBe(true);
    expect(component.successMessage()).toBe(
        'Discount status updated.'
    );
});

    it('should deactivate an active discount', () => {
        const activeDiscount = { ...discount, active: true };
        component.discounts.set([activeDiscount]);

        component.toggleDiscountStatus(activeDiscount);

        expect(api.setDiscountActive).toHaveBeenCalledWith(
            discount.discountId,
            false
        );
        expect(component.discounts()[0].active).toBe(false);
    });
});

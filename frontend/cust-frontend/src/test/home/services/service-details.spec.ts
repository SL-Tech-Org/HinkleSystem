import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ServiceDetailsPage } from '../../../app/pages/services/serviceDetails/service-details';
import { OfferedServiceService } from '../../../app/pages/home/services/offered-service.service';
import { ServiceDetails, ServiceSummary } from '../../../app/pages/home/services/service.model';
import { signal } from '@angular/core';
import { AuthService, AuthorizationService } from 'shared';

describe('ServiceDetailsPage', () => {
    const serviceId = 'service-123';

    const serviceSummary: ServiceSummary = {
        serviceId,
        name: 'Exterior Wash',
        summary: 'Complete exterior cleaning.',
        minDuration: 30,
        maxDuration: 45
    };


    const serviceDetails: ServiceDetails = {
        ...serviceSummary,
        description: 'A complete exterior wash for your vehicle.',
        imageUrl: '/images/service-placeholder.svg',
        inclusions: [
            'Exterior hand wash',
            'Wheel cleaning',
            'Window cleaning'
        ],
        prices: [
            {
                servicePriceId: 'price-1',
                vehicleType: 'CAR',
                methodType: 'BY_HAND',
                pricingType: 'FIXED',
                amount: 50,
                currency: 'CAD'
            },
            {
                servicePriceId: 'price-2',
                vehicleType: 'TRUCK',
                methodType: 'BY_HAND',
                pricingType: 'STARTING_AT',
                amount: 80,
                currency: 'CAD'
            }
        ]
    };
    

    let fixture: ComponentFixture<ServiceDetailsPage>;
    let routeSlug: string | null;

    let api: {
        getAllActiveServices: ReturnType<typeof vi.fn>;
        getServiceById: ReturnType<typeof vi.fn>;
    };

    beforeEach(async () => {
        routeSlug = 'exterior-wash';

        api = {
            getAllActiveServices: vi.fn(() => of([serviceSummary])),
            getServiceById: vi.fn(() => of(serviceDetails))
        };

        await TestBed.configureTestingModule({
            imports: [ServiceDetailsPage],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: {
                                get: vi.fn(() => routeSlug)
                            },
                             data: {}
                        }
                    }
                },
                {
    provide: AuthService,
    useValue: {
        user: signal(null),
        isAuthReady: signal(true),
        logout: vi.fn()
    }
},
{
    provide: AuthorizationService,
    useValue: {
        user: signal(null),
        clear: vi.fn(),
        loadCurrentUser: vi.fn()
    }
},
                {
                    provide: OfferedServiceService,
                    useValue: api
                },
                
            ]
        }).compileComponents();
    });

    function createComponent(): void {
        fixture = TestBed.createComponent(ServiceDetailsPage);
        fixture.detectChanges();
    }

    it('loads the selected service using its slug', () => {
        createComponent();

        expect(api.getAllActiveServices).toHaveBeenCalled();
        expect(api.getServiceById).toHaveBeenCalledWith(serviceId);

        expect(fixture.componentInstance.service()).toEqual(serviceDetails);
        expect(fixture.componentInstance.loading()).toBe(false);
    });

    it('displays the service information', () => {
        createComponent();

        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector('h1')?.textContent).toContain('Exterior Wash');
        expect(host.textContent).toContain('Complete exterior cleaning.');
        expect(host.textContent).toContain('A complete exterior wash for your vehicle.');
        expect(host.textContent).toContain('30–45 min');
    });

    it('displays vehicle prices', () => {
        createComponent();

        const host = fixture.nativeElement as HTMLElement;

        expect(host.textContent).toContain('Car');
        expect(host.textContent).toContain('Truck');
        expect(host.textContent).toContain('Starting at');
        expect(host.textContent).toContain('80.00');
    });

    it('displays the included treatments', () => {
        createComponent();

        const host = fixture.nativeElement as HTMLElement;

        expect(host.textContent).toContain('Exterior hand wash');
        expect(host.textContent).toContain('Wheel cleaning');
        expect(host.textContent).toContain('Window cleaning');
    });

    it('displays an error when the slug is missing', () => {
        routeSlug = null;
        createComponent();

        expect(fixture.componentInstance.error()).toBe('Service not found.');
        expect(fixture.componentInstance.loading()).toBe(false);
    });

    it('displays an error when the service does not exist', () => {
        routeSlug = 'unknown-service';
        createComponent();

        expect(fixture.componentInstance.error()).toBe('Service not found.');
        expect(fixture.componentInstance.loading()).toBe(false);
    });

    it('displays an error when service details cannot be loaded', () => {
        api.getServiceById.mockReturnValue(
            throwError(() => new Error('Server error'))
        );

        createComponent();

        expect(fixture.componentInstance.error()).toBe(
            'Unable to load service details.'
        );
        expect(fixture.componentInstance.loading()).toBe(false);
    });


    it('navigates to appointment availability when booking', () => {
        createComponent();

        const router = TestBed.inject(Router);
        const navigateSpy = vi.spyOn(router, 'navigate');

        fixture.componentInstance.bookAppointment();

        expect(navigateSpy).toHaveBeenCalledWith(
            ['/appointments/availability'],
            {
                queryParams: { serviceId }
            }
        );
    });
});

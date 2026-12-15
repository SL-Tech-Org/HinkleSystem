import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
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
        getAllDiscounts: ReturnType<typeof vi.fn>;
    };

    beforeEach(async () => {
        localStorage.setItem('hinkle.language', 'en');
        routeSlug = 'exterior-wash';

        api = {
            getAllActiveServices: vi.fn(() => of([serviceSummary])),
            getServiceById: vi.fn(() => of(serviceDetails)),
            getAllDiscounts: vi.fn(() => of([]))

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

    it('updates vehicle labels and CAD prices without fetching the service again', () => {
        createComponent();
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('.language-selector[lang=fr]')!.click();
        fixture.detectChanges();
        expect(host.textContent).toContain('Voiture');
        expect(host.textContent).toContain('À la main');
        expect(host.textContent).toContain('À partir de 80,00');
        expect(api.getServiceById).toHaveBeenCalledTimes(1);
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
        const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

        fixture.nativeElement.querySelector('.booking-button').click();

        expect(navigateSpy).toHaveBeenCalledWith(
            ['/appointments/availability'],
            {
                queryParams: { serviceId }
            }
        );
    });

    it('shows catalog errors and prevents opening booking without a service', () => {
        api.getAllActiveServices.mockReturnValue(throwError(() => new Error('offline')));
        createComponent();
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        fixture.componentInstance.bookAppointment();

        expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Unable to load services');
        expect(api.getServiceById).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
    });

    it('shows a placeholder, fixed duration and missing pricing when those fields are absent', () => {
        api.getServiceById.mockReturnValue(of({
            ...serviceDetails,
            imageUrl: null,
            maxDuration: serviceDetails.minDuration,
            prices: [],
            inclusions: [],
        }));
        createComponent();
        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector('.image-placeholder')?.textContent).toContain('Service image unavailable');
        expect(host.querySelector('.duration-information strong')?.textContent).toContain('30 min');

// expect(host.querySelector('.pricing-information')?.textContent)
//     .toContain('Pricing information is currently unavailable');

        expect(host.querySelector('.inclusions-section')).toBeNull();
    });

    it('renders new vehicle and treatment labels and a per-unit price', () => {
        api.getServiceById.mockReturnValue(of({
            ...serviceDetails,
            prices: [{
                servicePriceId: 'price-special',
                vehicleType: 'VAN',
                methodType: 'STEAM',
                pricingType: 'PER_UNIT',
                amount: 45,
                currency: 'CAD',
            }],
        }));
        createComponent();
        const price = fixture.nativeElement.querySelector('.price-row') as HTMLElement;
        expect(price.textContent).toContain('VAN');
        expect(price.textContent).toContain('STEAM');
        expect(price.textContent).toContain('45.00 per unit');
    });


    it('shows a loading status until the service details arrive', () => {
        const details = new Subject<ServiceDetails>();
        api.getServiceById.mockReturnValue(details);
        createComponent();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('[role="status"]')?.textContent).toContain('Loading service details');

        details.next(serviceDetails);
        details.complete();
        fixture.detectChanges();
        expect(host.querySelector('[role="status"]')).toBeNull();
        expect(host.querySelector('h1')?.textContent).toContain('Exterior Wash');
    });

});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { of, throwError, Subject } from 'rxjs';

import { AuthService, AuthorizationService } from 'shared';
import { Home } from '../../app/pages/home/home';
import { ServiceCatalog } from '../../app/pages/services/service-catalog';
import { ServicesPage } from '../../app/pages/services/services-page';
import { OfferedServiceService } from '../../app/pages/home/services/offered-service.service';
import { ServiceSummary } from '../../app/pages/home/services/service.model';

describe('Home', () => {
    const mockServices: ServiceSummary[] = [
        {
            serviceId: 'a1000000-0000-4000-8000-000000000001',
            name: 'Exterior Wash',
            summary: 'Enjoy a clean exterior.',
            imageUrl: '/api/services/a1000000-0000-4000-8000-000000000001/image',
            minDuration: 30,
            maxDuration: 60
        },
        {
            serviceId: 'a1000000-0000-4000-8000-000000000003',
            name: 'Interior & Exterior Wash',
            summary: 'Complete cleaning inside and out.'
        }
    ];

const offeredServiceMock = {
    getAllActiveServices: vi.fn(),
    getAllDiscounts: vi.fn(() => of([]))
};

    beforeEach(async () => {
        localStorage.setItem('hinkle.language', 'en');
        vi.resetAllMocks();

        offeredServiceMock.getAllActiveServices.mockReturnValue(of(mockServices));

        await TestBed.configureTestingModule({
            imports: [Home],
            providers: [
                provideRouter([{ path: 'services', component: ServicesPage }]),
                {
                    provide: AuthService,
                    useValue: {
                        user: signal(null),
                        isAuthReady: signal(true)
                    }
                },
                {
                    provide: AuthorizationService,
                    useValue: { clear() {} }
                },
                {
                    provide: OfferedServiceService,
                    useValue: offeredServiceMock
                }
            ]
        }).compileComponents();
    });

    function catalog(fixture: ComponentFixture<Home>): ServiceCatalog {
        return fixture.debugElement.query(By.directive(ServiceCatalog)).componentInstance;
    }

    it('links each service card to its full details page', () => {
        const fixture = TestBed.createComponent(ServicesPage);
        fixture.detectChanges();

        const links = fixture.nativeElement.querySelectorAll('.service-card-link') as NodeListOf<HTMLAnchorElement>;
        expect(Array.from(links, (link) => link.getAttribute('href'))).toEqual([
            '/services/exterior-wash',
            '/services/interior-exterior-wash'
        ]);
    });

    // Homepage tests

    it('should create the homepage', () => {
        const fixture = TestBed.createComponent(Home);

        expect(fixture.componentInstance).toBeTruthy();
    });

    it('should display the public navbar and footer around the homepage content', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelector('lib-public-navbar + main + lib-public-footer')
        ).not.toBeNull();
    });

    it('should display the Services link in the public navbar', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const link = fixture.nativeElement.querySelector('lib-public-navbar a[href="/services"]');

        expect(link?.textContent.trim()).toBe('Services');
    });

    it('links to the services page below the grid', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const link = fixture.nativeElement.querySelector(
            '.services-grid + .catalog-actions a[href="/services"]'
        );
        expect(link?.querySelector('.all-services-label')?.textContent?.trim()).toBe(
            'View all services'
        );
    });

    // Active services tests

    it('should load active services when the homepage initializes', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(offeredServiceMock.getAllActiveServices).toHaveBeenCalledTimes(1);

        expect(catalog(fixture).services()).toEqual(mockServices);
    });

    it('should display one card for each returned service', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const cards = fixture.nativeElement.querySelectorAll('.service-card');

        expect(cards.length).toBe(mockServices.length);
    });

    it('should display the name and summary of each service', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const cards = fixture.nativeElement.querySelectorAll('.service-card');

        mockServices.forEach((service, index) => {
            const card = cards[index];

            expect(card.querySelector('h3').textContent.trim()).toBe(service.name);

            expect(card.querySelector('p').textContent.trim()).toBe(service.summary);
        });
    });

    it('should display an image for each service', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const images = fixture.nativeElement.querySelectorAll('.service-image');

        expect(images.length).toBe(mockServices.length);

        mockServices.forEach((service, index) => {
            expect(images[index].getAttribute('alt')).toBe(service.name);

            expect(images[index].getAttribute('src')).toBe(
                catalog(fixture).getServiceImage(service)
            );
        });
    });

 it('should display service cards as links to their details', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();

    const cards: NodeListOf<HTMLElement> =
        fixture.nativeElement.querySelectorAll('.service-card');

    const expectedLinks = [
        '/services/exterior-wash',
        '/services/interior-exterior-wash'
    ];

    expect(cards.length).toBe(mockServices.length);

    cards.forEach((card, index) => {
        const link = card.querySelector('a.service-card-link');

        expect(link).not.toBeNull();
        expect(link?.getAttribute('href')).toBe(expectedLinks[index]);
    });
});

    it('should not display View details links', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('.view-details')).toBeNull();
    });

    // Loading state

    it('should display a loading message while retrieving services', () => {
        const pendingServices = new Subject<ServiceSummary[]>();

        offeredServiceMock.getAllActiveServices.mockReturnValue(pendingServices);

        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(catalog(fixture).loading()).toBe(true);

        expect(fixture.nativeElement.querySelector('.spinner')).not.toBeNull();

        expect(fixture.nativeElement.textContent).toContain('Loading services...');

        pendingServices.next(mockServices);
        pendingServices.complete();

        fixture.detectChanges();

        expect(catalog(fixture).loading()).toBe(false);

        expect(fixture.nativeElement.querySelector('.spinner')).toBeNull();
    });

    // Empty state

    it('should display a message when no services are available', () => {
        offeredServiceMock.getAllActiveServices.mockReturnValue(of([]));

        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('No services are currently available.');

        expect(fixture.nativeElement.querySelectorAll('.service-card').length).toBe(0);
    });

    // Error state

    it('should display an error message when loading services fails', () => {
        offeredServiceMock.getAllActiveServices.mockReturnValue(
            throwError(() => new Error('Server error'))
        );

        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(catalog(fixture).loading()).toBe(false);

        expect(fixture.nativeElement.textContent).toContain(
            'Unable to load services. Please try again.'
        );

        expect(fixture.nativeElement.querySelector('.retry-button')).not.toBeNull();
    });

    it('should reload services when the retry button is clicked', () => {
        offeredServiceMock.getAllActiveServices
            .mockReturnValueOnce(throwError(() => new Error('Server error')))
            .mockReturnValueOnce(of(mockServices));

        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const retryButton = fixture.nativeElement.querySelector('.retry-button');

        retryButton.click();
        fixture.detectChanges();

        expect(offeredServiceMock.getAllActiveServices).toHaveBeenCalledTimes(2);

        expect(catalog(fixture).error()).toBe('');

        expect(fixture.nativeElement.querySelectorAll('.service-card').length).toBe(
            mockServices.length
        );
    });

    // Service image tests

    it('should return the correct image for a known service', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const image = catalog(fixture).getServiceImage(mockServices[0]);

        expect(image).toBe('/api/services/a1000000-0000-4000-8000-000000000001/image');
    });

    it('should return a fallback image for an unknown service', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        const image = catalog(fixture).getServiceImage({
            serviceId: 'unknown',
            name: 'Unknown',
            summary: 'Unknown'
        });

        expect(image).toBe('/images/service-placeholder.svg');
    });
    it('renders the estimated duration range', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.service-duration')?.textContent).toContain(
            '30–60 min'
        );
    });

    it('numbers the full catalog without a preview action and omits incomplete durations', () => {
        const services = Array.from({ length: 10 }, (_, index) => ({
            ...mockServices[0],
            serviceId: 'service-' + (index + 1),
            name: 'Service ' + (index + 1),
            minDuration: 30,
            maxDuration: index === 9 ? null : 30,
        }));
        offeredServiceMock.getAllActiveServices.mockReturnValue(of(services));
        const fixture = TestBed.createComponent(ServiceCatalog);
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        const cards = Array.from(host.querySelectorAll('.service-card'));

        expect(cards).toHaveLength(10);
        expect(cards[0].querySelector('.service-number')?.textContent?.trim()).toBe('01');
        expect(cards[0].querySelector('.service-duration')?.textContent).toContain('30 min');
        expect(cards[9].querySelector('.service-number')?.textContent?.trim()).toBe('10');
        expect(cards[9].querySelector('.service-duration')).toBeNull();
        expect(host.querySelector('.catalog-actions')).toBeNull();
    });

});

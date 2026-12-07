import { Component, inject, OnInit, signal } from '@angular/core';
import { PublicFooter, PublicNavbar } from 'shared';
import { OfferedServiceService } from './services/offered-service.service';
import { ServiceSummary, ServiceDetails } from './services/service.model';

@Component({
    selector: 'app-home',
    imports: [PublicNavbar, PublicFooter],
    templateUrl: './home.html',
    styleUrl: './home.css'
})
export class Home implements OnInit {

    private readonly offeredService = inject(OfferedServiceService);

    readonly services = signal<ServiceSummary[]>([]);
    readonly selectedService = signal<ServiceDetails | null>(null);

    readonly loading = signal(true);
    readonly error = signal('');

    readonly detailsOpen = signal(false);
    readonly detailsLoading = signal(false);
    readonly detailsError = signal('');

    private detailRequestId = 0;

    ngOnInit(): void {
        this.loadServices();
    }

    loadServices(): void {
        this.loading.set(true);
        this.error.set('');

        this.offeredService.getAllActiveServices().subscribe({
            next: (services) => {
                this.services.set(services);
                this.loading.set(false);
            },
            error: () => {
                this.error.set(
                    'Unable to load services. Please try again.'
                );
                this.loading.set(false);
            }
        });
    }

    viewService(serviceId: string): void {
        const requestId = ++this.detailRequestId;

        this.detailsOpen.set(true);
        this.detailsLoading.set(true);
        this.detailsError.set('');
        this.selectedService.set(null);

        this.offeredService.getServiceById(serviceId).subscribe({
            next: (service) => {
                if (requestId !== this.detailRequestId) {
                    return;
                }

                this.selectedService.set(service);
                this.detailsLoading.set(false);
            },
            error: (error) => {
                if (requestId !== this.detailRequestId) {
                    return;
                }

                if (error.status === 404) {
                    this.detailsError.set(
                        'This service is no longer available or could not be found.'
                    );
                } else {
                    this.detailsError.set(
                        'Unable to load service details. Please try again.'
                    );
                }

                this.detailsLoading.set(false);
            }
        });
    }

    closeDetails(): void {
        this.detailRequestId++;
        this.detailsOpen.set(false);
        this.selectedService.set(null);
        this.detailsError.set('');
        this.detailsLoading.set(false);
    }

    getServiceImage(serviceId: string): string {
        const images: Record<string, string> = {
            'a1000000-0000-4000-8000-000000000001':
                '/images/services/exterior-wash.jpg',

            'a1000000-0000-4000-8000-000000000002':
                '/images/services/interior-cleaning.png',

            'a1000000-0000-4000-8000-000000000003':
                '/images/services/interior-exterior.jpg',

            'a1000000-0000-4000-8000-000000000004':
                '/images/services/professional-waxing.png',

            'a1000000-0000-4000-8000-000000000005':
                '/images/services/full-shampoo.png',

            'a1000000-0000-4000-8000-000000000006':
                '/images/services/floor-mat-shampooing.png'
        };

        return images[serviceId]
            ?? '/images/services/hand-exterior-wash.png';
    }
}
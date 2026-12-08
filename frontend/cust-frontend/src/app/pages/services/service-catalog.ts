import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OfferedServiceService } from '../home/services/offered-service.service';
import { ServiceSummary } from '../home/services/service.model';

@Component({
    selector: 'app-service-catalog',
    standalone: true,
    imports: [RouterLink],
    templateUrl: './service-catalog.html',
    styleUrl: './service-catalog.css',
})

export class ServiceCatalog implements OnInit {

    private readonly offeredService = inject(OfferedServiceService);

    readonly services = signal<ServiceSummary[]>([]);
    readonly limit = input<number>();
    readonly visibleServices = computed(() => this.services().slice(0, this.limit()));

    readonly loading = signal(true);
    readonly error = signal('');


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

    getServiceImage(serviceId: string): string {
        const images: Record<string, string> = {
            'a1000000-0000-4000-8000-000000000001':
                '/images/services/exterior-wash.jpg',

            'a1000000-0000-4000-8000-000000000003':
                '/images/services/interior-exterior.jpg',

            'a1000000-0000-4000-8000-000000000004':
                '/images/services/professional-waxing.png',

            'a1000000-0000-4000-8000-000000000005':
                '/images/services/full-shampoo.png',

            'a1000000-0000-4000-8000-000000000006':
                '/images/services/floor-mat-shampooing.png',

            'a1000000-0000-4000-8000-000000000007':
                '/images/services/leather-cleaning-and-treatment.png',

            'a1000000-0000-4000-8000-000000000009':
                '/images/services/salt-stain-removal.png',

            'a1000000-0000-4000-8000-000000000010':
                '/images/services/engine-cleaning.png',

            'a1000000-0000-4000-8000-000000000011':
                '/images/services/headlight-polishing.png',

            'a1000000-0000-4000-8000-000000000012':
                '/images/services/spot-stain-removal.png'
        };

        return images[serviceId]
            ?? '/images/services/hand-exterior-wash.png';
    }
}
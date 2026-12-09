import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OfferedServiceService } from '../home/services/offered-service.service';
import { ServiceSummary } from '../home/services/service.model';

interface DescriptionState {
    status: 'loading' | 'loaded' | 'error';
    description?: string;
}

@Component({
    selector: 'app-service-catalog',
    standalone: true,
    imports: [RouterLink],
    templateUrl: './service-catalog.html',
    styleUrl: './service-catalog.css'
})
export class ServiceCatalog implements OnInit {
    private readonly offeredService = inject(OfferedServiceService);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly descriptions = signal<Partial<Record<string, DescriptionState>>>({});

    readonly services = signal<ServiceSummary[]>([]);
    readonly limit = input<number>();
    readonly showDescriptions = input(false);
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
                this.error.set('Unable to load services. Please try again.');
                this.loading.set(false);
            }
        });
    }

    loadDescription(serviceId: string): void {
        if (this.descriptions()[serviceId]?.status === 'loading') return;
        this.descriptions.update((descriptions) => ({
            ...descriptions,
            [serviceId]: { status: 'loading' }
        }));
        this.offeredService.getServiceById(serviceId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ({ description }) => this.descriptions.update((descriptions) => ({
                    ...descriptions,
                    [serviceId]: { status: 'loaded', description }
                })),
                error: () => this.descriptions.update((descriptions) => ({
                    ...descriptions,
                    [serviceId]: { status: 'error' }
                }))
            });
    }

    getServiceImage(service: ServiceSummary): string {
        return service.imageUrl || '/images/service-placeholder.svg';
    }

    durationLabel(service: ServiceSummary): string {
        const min = service.minDuration,
            max = service.maxDuration;
        return min == null || max == null ? '' : min === max ? `${min} min` : `${min}–${max} min`;
    }
    
      serviceSlug(name: string): string {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
        // This converts a service name such as Engine Cleaning into engine-cleaning for the endpoints
      }
}

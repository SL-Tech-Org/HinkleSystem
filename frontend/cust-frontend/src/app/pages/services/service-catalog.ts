import { LanguageService, MessageKey } from 'shared';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OfferedServiceService } from '../home/services/offered-service.service';
import { ServiceSummary, Discount } from '../home/services/service.model';

@Component({
    selector: 'app-service-catalog',
    standalone: true,
    imports: [RouterLink],
    templateUrl: './service-catalog.html',
    styleUrl: './service-catalog.css'
})
export class ServiceCatalog implements OnInit {
    readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    private readonly offeredService = inject(OfferedServiceService);
    
    readonly discounts = signal<Discount[]>([]);
    readonly services = signal<ServiceSummary[]>([]);
    readonly limit = input<number>();
    readonly visibleServices = computed(() => this.services().slice(0, this.limit()));

    readonly loading = signal(true);
    private readonly errorKey = signal<MessageKey | null>(null);
    readonly error = this.i18n.message(this.errorKey);

    ngOnInit(): void {
        this.loadServices();
    }

   // loadServices(): void {
    //     this.loading.set(true);
    //     this.errorKey.set(null);

    //     this.offeredService.getAllActiveServices().subscribe({
    //         next: (services) => {
    //             this.services.set(services);
    //             this.loading.set(false);
    //         },
    //         error: () => {
    //             this.errorKey.set('catalogError');
    //             this.loading.set(false);
    //         }
    //     });
    // }

    loadServices(): void {
    this.loading.set(true);
    this.errorKey.set(null);

    this.offeredService.getAllActiveServices().subscribe({
        next: (services) => {
            this.services.set(services);

            this.offeredService.getAllDiscounts().subscribe({
                next: (discounts) => {
                    this.discounts.set(discounts);
                    this.loading.set(false);
                },
                error: () => {
                    this.discounts.set([]);
                    this.loading.set(false);
                }
            });
        },
        error: () => {
            this.errorKey.set('catalogError');
            this.loading.set(false);
        }
    });
}

getServiceDiscount(serviceId: string): Discount | undefined {
    const today = new Date();
    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0')
    ].join('-');

    return this.discounts().find(discount =>
        discount.active &&
        discount.serviceIds?.includes(serviceId) &&
        todayString >= discount.startDate &&
        todayString <= discount.endDate
    );
}

discountLabel(discount: Discount): string {
    return `${Math.round(discount.percentageOff)}% OFF`;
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

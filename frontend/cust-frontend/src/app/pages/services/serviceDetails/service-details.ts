import { LanguageService, MessageKey, PublicFooter, PublicNavbar } from 'shared';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { OfferedServiceService } from '../../home/services/offered-service.service';
import { ServiceDetails, Discount } from '../../home/services/service.model';
// import { ServiceDetailsPage } from '../../../home/services/serviceDetails';


@Component({
    selector: 'app-service-details',
    standalone: true,
    imports: [RouterLink, PublicNavbar, PublicFooter],
    templateUrl: './service-details.html',
    styleUrl: './service-details.css'
})
export class ServiceDetailsPage implements OnInit {
    readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly offeredService = inject(OfferedServiceService);

    readonly service = signal<ServiceDetails | null>(null);
    readonly loading = signal(true);
    private readonly errorKey = signal<MessageKey | null>(null);
    readonly error = this.i18n.message(this.errorKey);
    readonly discounts = signal<Discount[]>([]);
    ngOnInit(): void {
        const slug = this.route.snapshot.paramMap.get('slug');

        if (!slug) {
            this.errorKey.set('notFound');
            this.loading.set(false);
            return;
        }
this.offeredService.getAllDiscounts().subscribe({
    next: discounts => this.discounts.set(discounts),
    error: () => this.discounts.set([])
});
        this.offeredService.getAllActiveServices().subscribe({
            next: (services) => {
                const selectedService = services.find(
                    service => this.serviceSlug(service.name) === slug
                );

                if (!selectedService) {
                    this.errorKey.set('notFound');
                    this.loading.set(false);
                    return;
                }

                this.offeredService.getServiceById(selectedService.serviceId)
                    .subscribe({
                        next: (details) => {
                            this.service.set(details);
                            this.loading.set(false);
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
                            this.errorKey.set('detailsError');
                            this.loading.set(false);
                        }
                    });
            },
            error: () => {
                this.errorKey.set('servicesError');
                this.loading.set(false);
            }
        });
    }

    private serviceSlug(name: string): string {
        return name.toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
    }

    vehicleLabel(vehicleType: string): string {
        const labels: Record<string, string> = {
            CAR: this.text().car,
            SUV: this.text().suv,
            TRUCK: this.text().truck,
            PICKUP_TRUCK: this.text().pickup
        };

        return labels[vehicleType] ?? vehicleType;
    }

    methodLabel(methodType: string): string {
        const labels: Record<string, string> = {
            BY_HAND: this.text().hand,
            BY_MACHINE: this.text().machine,
            NOT_APPLICABLE: this.text().notApplicable
        };

        return labels[methodType] ?? methodType;
    }

    priceLabel(pricingType: string | null, amount: number, currency: string, englishPricingLabel?: string | null): string {
        const formattedPrice = new Intl.NumberFormat(this.i18n.locale(), {
            style: 'currency',
            currency
        }).format(amount);

        switch (pricingType) {
            case 'STARTING_AT': return this.text().startingAt + ' ' + formattedPrice;
            case 'PER_UNIT': return formattedPrice + ' ' + this.text().perUnit;
            case 'FIXED':
            case '':
            case null: return formattedPrice;
            default: return formattedPrice + ' ' + (this.i18n.language() === 'en'
                ? englishPricingLabel || pricingType
                : this.i18n.translate(pricingType));
        }
    }

    bookAppointment(): void {
        const serviceId = this.service()?.serviceId;

        if (serviceId) {
            this.router.navigate(['/appointments/availability'], {
                queryParams: { serviceId }
            });
        }
    }

getServiceDiscount(serviceId: string): Discount | undefined {
    const today = new Date().toISOString().split('T')[0];

    return this.discounts().find(discount =>
        discount.active &&
        discount.serviceIds.includes(serviceId) &&
        today >= discount.startDate &&
        today <= discount.endDate
    );
}

discountLabel(discount: Discount): string {
    return `${Math.round(discount.percentageOff)}% OFF`;
}


discountedAmount(amount: number, percentageOff: number): number {
    return amount * (1 - percentageOff / 100);
}
}


import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { OfferedServiceService } from '../../home/services/offered-service.service';
import { ServiceDetails } from '../../home/services/service.model';
// import { ServiceDetailsPage } from '../../../home/services/serviceDetails';

import { PublicFooter, PublicNavbar } from 'shared';

@Component({
    selector: 'app-service-details',
    standalone: true,
    imports: [RouterLink,PublicNavbar, PublicFooter],
    templateUrl: './service-details.html',
    styleUrl: './service-details.css'
})
export class ServiceDetailsPage implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly offeredService = inject(OfferedServiceService);

    readonly service = signal<ServiceDetails | null>(null);
    readonly loading = signal(true);
    readonly error = signal('');

    ngOnInit(): void {
        const slug = this.route.snapshot.paramMap.get('slug');

        if (!slug) {
            this.error.set('Service not found.');
            this.loading.set(false);
            return;
        }

        this.offeredService.getAllActiveServices().subscribe({
            next: (services) => {
                const selectedService = services.find(
                    service => this.serviceSlug(service.name) === slug
                );

                if (!selectedService) {
                    this.error.set('Service not found.');
                    this.loading.set(false);
                    return;
                }

                this.offeredService.getServiceById(selectedService.serviceId)
                    .subscribe({
                        next: (details) => {
                            this.service.set(details);
                            this.loading.set(false);
                        },
                        error: () => {
                            this.error.set('Unable to load service details.');
                            this.loading.set(false);
                        }
                    });
            },
            error: () => {
                this.error.set('Unable to load services.');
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
            CAR: 'Car',
            SUV: 'SUV',
            TRUCK: 'Truck',
            PICKUP_TRUCK: 'Pickup truck'
        };

        return labels[vehicleType] ?? vehicleType;
    }

    methodLabel(methodType: string): string {
        const labels: Record<string, string> = {
            BY_HAND: 'By hand',
            BY_MACHINE: 'By machine',
            NOT_APPLICABLE: 'Not applicable'
        };

        return labels[methodType] ?? methodType;
    }

    priceLabel(pricingType: string | null, amount: number, currency: string): string {
        const formattedPrice = new Intl.NumberFormat('en-CA', {
            style: 'currency',
            currency
        }).format(amount);

        return pricingType === 'STARTING_AT'
            ? `Starting at ${formattedPrice}`
            : pricingType === 'PER_UNIT'
                ? `${formattedPrice} per unit`
                : formattedPrice;
    }

    bookAppointment(): void {
        const serviceId = this.service()?.serviceId;

        if (serviceId) {
            this.router.navigate(['/appointments/availability'], {
                queryParams: { serviceId }
            });
        }
    }
}


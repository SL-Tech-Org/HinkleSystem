import { LanguageService } from 'shared';
import {Component,computed,DestroyRef,ElementRef,inject,OnInit,signal,ViewChild} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DiscountManagementService } from './discount-management.service';
import { DiscountRequest, DiscountResponse } from './discount.model';
import { ServiceManagementService } from '../services/service-management.service';
import { ServiceResponse } from '../services/service.model';
import { HostListener } from '@angular/core';
import  { finalize } from 'rxjs';

@Component({
    selector: 'app-discounts',
    imports: [ReactiveFormsModule],
    templateUrl: './discounts.html',
    styleUrl: './discounts.css'
})
export class Discounts implements OnInit {
    readonly i18n = inject(LanguageService);

    private readonly api = inject(DiscountManagementService);
    private readonly serviceApi = inject(ServiceManagementService);
    private readonly destroyRef = inject(DestroyRef);
    readonly togglingDiscountId = signal<string | null>(null);
    readonly selectedDiscount = signal<DiscountResponse | null>(null);
    readonly text = this.i18n.text;
    

    @ViewChild('detailsDialog')
private detailsDialog!: ElementRef<HTMLDialogElement>;
    @ViewChild('discountDialog')
    private discountDialog!: ElementRef<HTMLDialogElement>;

    readonly discounts = signal<DiscountResponse[]>([]);
    readonly services = signal<ServiceResponse[]>([]);

    readonly loading = signal(false);
    readonly saving = signal(false);
    readonly deleting = signal(false);

    readonly editing = signal<DiscountResponse | null>(null);
    readonly selectedServiceIds = signal<string[]>([]);

    readonly errorMessage = signal('');
    readonly successMessage = signal('');

    readonly activeServices = computed(() =>
        this.services().filter(service => service.active)
    );

    readonly allServicesSelected = computed(() => {
        const available = this.activeServices();
        return available.length > 0 &&
            available.every(service =>
                this.selectedServiceIds().includes(service.serviceId)
            );
    });

    @HostListener('document:click')
closeMenus(): void {
    document.querySelectorAll<HTMLDetailsElement>('.card-menu details[open]')
        .forEach(menu => menu.removeAttribute('open'));
}
    readonly form = new FormGroup({
        percentageOff: new FormControl<number | null>(null, [
            Validators.required,
            Validators.min(0.01),
            Validators.max(100)
        ]),
        description: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, Validators.maxLength(200)]
        }),
        startDate: new FormControl('', Validators.required),
        endDate: new FormControl('', Validators.required)
    });

    ngOnInit(): void {
        this.loadDiscounts();
        this.loadServices();
    }

    loadDiscounts(): void {
        this.loading.set(true);
        this.errorMessage.set('');

        this.api.getAllDiscounts()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: discounts => {
                    this.discounts.set(discounts);
                    this.loading.set(false);
                },
                error: () => {
                    this.errorMessage.set(
                        'Unable to load discounts. Please try again.'
                    );
                    this.loading.set(false);
                }
            });
    }

    loadServices(): void {
        this.serviceApi.getAllServices()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: services => this.services.set(services),
                error: () => this.errorMessage.set(
                    'Unable to load services. Please try again.'
                )
            });
    }

    openCreateDialog(): void {
        this.resetForm();
        this.editing.set(null);
        this.discountDialog.nativeElement.showModal();
    }

    openEditDialog(discount: DiscountResponse): void {
        this.resetForm();
        this.editing.set(discount);

        this.form.patchValue({
            percentageOff: discount.percentageOff,
            description: discount.description,
            startDate: discount.startDate,
            endDate: discount.endDate
        });

       this.selectedServiceIds.set([...discount.serviceIds]);

        this.discountDialog.nativeElement.showModal();
    }

    closeDialog(): void {
        if (this.saving()) return;

        this.discountDialog.nativeElement.close();
        this.resetForm();
    }

    resetForm(): void {
        this.form.reset();
        this.selectedServiceIds.set([]);
        this.errorMessage.set('');
    }

    toggleService(serviceId: string, checked: boolean): void {
        this.selectedServiceIds.update(ids =>
            checked
                ? [...ids, serviceId]
                : ids.filter(id => id !== serviceId)
        );
    }

    toggleAllServices(checked: boolean): void {
        this.selectedServiceIds.set(
            checked
                ? this.activeServices().map(service => service.serviceId)
                : []
        );
    }

    submit(): void {
        this.form.markAllAsTouched();
        this.errorMessage.set('');

        const { percentageOff, description, startDate, endDate } =
            this.form.getRawValue();

        if (
            this.form.invalid ||
            percentageOff === null ||
            !startDate ||
            !endDate ||
            endDate < startDate ||
            !this.selectedServiceIds().length
        ) {
            this.errorMessage.set(
                'Please complete all required fields correctly.'
            );
            return;
        }

        const request: DiscountRequest = {
            percentageOff,
            description: description.trim(),
            startDate,
            endDate,
            // active: this.editing()?.active ?? true,
            serviceIds: this.selectedServiceIds()
        };

        this.saving.set(true);

        const operation = this.editing()
            ? this.api.updateDiscount(this.editing()!.discountId, request)
            : this.api.createDiscount(request);

        operation
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.saving.set(false);
                    this.discountDialog.nativeElement.close();
                    this.successMessage.set(
                        this.editing()
                            ? 'Discount updated successfully.'
                            : 'Discount created successfully.'
                    );
                    this.resetForm();
                    this.editing.set(null);
                    this.loadDiscounts();
                },
                error: () => {
                    this.saving.set(false);
                    this.errorMessage.set(
                        'Unable to save the discount. Please try again.'
                    );
                }
            });
    }

deleteDiscount(discount: DiscountResponse): void {
    const message = this.i18n.translate(
        'Are you sure you want to delete this discount?'
    );

    if (!window.confirm(message) || this.deleting()) return;

    this.deleting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.api.deleteDiscount(discount.discountId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
            next: () => {
                this.discounts.update(discounts =>
                    discounts.filter(
                        item => item.discountId !== discount.discountId
                    )
                );

                this.deleting.set(false);
                this.successMessage.set(
                    'Discount deleted successfully.'
                );
            },
            error: () => {
                this.deleting.set(false);
                this.errorMessage.set(
                    'Unable to delete the discount. Please try again.'
                );
            }
        });
}

    openDetailsDialog(discount: DiscountResponse): void {
    this.selectedDiscount.set(discount);
    this.detailsDialog.nativeElement.showModal();
}

closeDetailsDialog(): void {
    this.detailsDialog.nativeElement.close();
    this.selectedDiscount.set(null);
}

getServiceNames(serviceIds: string[] | null | undefined): string[] {
    if (!serviceIds?.length) return [];

    return this.services()
        .filter(service => serviceIds.includes(service.serviceId))
        .map(service => this.i18n.serviceText(service, 'name'));
}


toggleDiscountStatus(discount: DiscountResponse): void {
    const active = !discount.active;

    if (active && this.isExpired(discount)) {
        this.errorMessage.set(
            'Update the end date before reactivating this discount.'
        );
        return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');
    this.togglingDiscountId.set(discount.discountId);

    this.api.setDiscountActive(discount.discountId, active).subscribe({
        next: () => {
            this.discounts.update(discounts =>
                discounts.map(item =>
                    item.discountId === discount.discountId
                        ? { ...item, active }
                        : item
                )
            );

            this.togglingDiscountId.set(null);
            this.successMessage.set('Discount status updated.');
        },
        error: () => {
            this.errorMessage.set('Could not update the discount status.');
            this.togglingDiscountId.set(null);
        }
    });
}

isExpired(discount: DiscountResponse): boolean {
    const today = new Date();
    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0')
    ].join('-');

    return discount.endDate < todayString;
}

}
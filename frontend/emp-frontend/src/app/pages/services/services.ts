import {
    Component,
    computed,
    DestroyRef,
    ElementRef,
    inject,
    OnInit,
    signal,
    ViewChild
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
    UpdateServiceRequest,
    METHOD_TYPES,
    MethodType,
    ServiceResponse,
    VEHICLE_TYPES,
    VehicleType
} from './service.model';
import { ServiceManagementService } from './service-management.service';

type PriceForm = FormGroup<{
    vehicleType: FormControl<VehicleType>;
    methodType: FormControl<MethodType>;
    pricingType: FormControl<string>;
    amount: FormControl<number | null>;
}>;
const nonBlank = Validators.pattern(/\S/);
const durationValidators = [
    Validators.min(1),
    Validators.max(2147483647),
    Validators.pattern(/^\d+$/)
];

@Component({
    selector: 'app-services',
    imports: [ReactiveFormsModule, CurrencyPipe],
    templateUrl: './services.html',
    styleUrl: './services.css'
})
export class Services implements OnInit {
    private readonly api = inject(ServiceManagementService);
    private readonly destroyRef = inject(DestroyRef);
    @ViewChild('createDialog') private createDialog!: ElementRef<HTMLDialogElement>;
    @ViewChild('imageInput') private imageInput!: ElementRef<HTMLInputElement>;
    readonly vehicleTypes = VEHICLE_TYPES;
    readonly methodTypes = METHOD_TYPES;
    readonly services = signal<ServiceResponse[]>([]);
    readonly loading = signal(false);
    readonly saving = signal(false);
    readonly editing = signal<ServiceResponse | null>(null);
    readonly includedServiceSuggestions = computed(() => {
        const editingId = this.editing()?.serviceId;
        const names = new Set<string>();
        for (const service of this.services()) {
            if (!service.active) continue;
            if (service.serviceId !== editingId) names.add(service.name);
            for (const inclusion of service.inclusions) names.add(inclusion);
        }
        return [...names].sort((first, second) => first.localeCompare(second));
    });
    readonly browsingInclusion = signal<FormControl<string> | null>(null);
    readonly inclusionSearch = signal('');
    readonly filteredInclusionSuggestions = computed(() => {
        const query = this.inclusionSearch().trim().toLocaleLowerCase();
        return this.includedServiceSuggestions().filter((name) =>
            name.toLocaleLowerCase().includes(query)
        );
    });
    readonly changingStatus = signal(false);
    readonly actionError = signal('');
    readonly submitted = signal(false);
    readonly successMessage = signal('');
    readonly errorMessage = signal('');
    readonly catalogError = signal('');
    readonly imageDataUrl = signal<string | null>(null);
    readonly imageError = signal('');
    readonly imageLoading = signal(false);
    private imageReadVersion = 0;


    readonly form = new FormGroup({
        name: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, nonBlank, Validators.maxLength(255)]
        }),
        summary: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, nonBlank, Validators.maxLength(255)]
        }),
        description: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, nonBlank]
        }),
        minDuration: new FormControl<number | null>(null, durationValidators),
        maxDuration: new FormControl<number | null>(null, durationValidators),
        inclusions: new FormArray<FormControl<string>>([]),
        prices: new FormArray<PriceForm>([this.newPrice()])
    });
    get prices() {
        return this.form.controls.prices;
    }
    get inclusions() {
        return this.form.controls.inclusions;
    }

    private newPrice(
        vehicleType: VehicleType = 'CAR',
        methodType: MethodType = 'NOT_APPLICABLE'
    ): PriceForm {
        return new FormGroup({
            vehicleType: new FormControl<VehicleType>(vehicleType, {
                nonNullable: true,
                validators: Validators.required
            }),
            methodType: new FormControl<MethodType>(methodType, {
                nonNullable: true,
                validators: Validators.required
            }),
            pricingType: new FormControl('', {
                nonNullable: true,
                validators: Validators.maxLength(100)
            }),
            amount: new FormControl<number | null>(null, [
                Validators.required,
                Validators.min(0),
                Validators.max(99999999.99),
                Validators.pattern(/^\d+(\.\d{1,2})?$/)
            ])
        });
    }
    addPrice(): void {
        if (this.prices.length >= 12) return;
        const used = new Set(
            this.prices.getRawValue().map((p) => `${p.vehicleType}:${p.methodType}`)
        );
        for (const vehicle of VEHICLE_TYPES) {
            for (const method of METHOD_TYPES) {
                if (!used.has(`${vehicle.value}:${method.value}`)) {
                    this.prices.push(this.newPrice(vehicle.value, method.value));
                    return;
                }
            }
        }
    }
    removePrice(index: number): void {
        if (this.editing() || this.prices.length > 1) this.prices.removeAt(index);
    }
    addInclusion(value = ''): void {
        if (this.inclusions.length < 100)
            this.inclusions.push(
                new FormControl(value, {
                    nonNullable: true,
                    validators: [Validators.required, nonBlank, Validators.maxLength(255)]
                })
            );
    }
    addIncludedService(): void {
        if (this.inclusions.length >= 100) return;
        this.addInclusion();
        this.searchInclusions(this.inclusions.at(this.inclusions.length - 1), '');
    }

    searchInclusions(item: FormControl<string>, query: string): void {
        this.browsingInclusion.set(item);
        this.inclusionSearch.set(query);
    }

    dismissInclusionSuggestions(event: MouseEvent): void {
        if (
            this.browsingInclusion() &&
            event.target instanceof Element &&
            !event.target.closest('[data-inclusion-controls]')
        ) {
            this.browsingInclusion.set(null);
        }
    }

    selectInclusion(item: FormControl<string>, name: string): void {
        item.setValue(name);
        item.markAsDirty();
        this.browsingInclusion.set(null);
    }

    removeInclusion(index: number): void {
        if (this.browsingInclusion() === this.inclusions.at(index)) {
            this.browsingInclusion.set(null);
        }
        this.inclusions.removeAt(index);
    }
    durationRangeValid(): boolean {
        const { minDuration, maxDuration } = this.form.getRawValue();
        if (minDuration === null && maxDuration === null) return this.editing() !== null;
        return minDuration !== null && maxDuration !== null && maxDuration >= minDuration;
    }
    duplicatePrice(index: number): boolean {
        const rows = this.prices.getRawValue();
        const current = rows[index];
        return rows.some(
            (p, i) =>
                i !== index &&
                p.vehicleType === current.vehicleType &&
                p.methodType === current.methodType
        );
    }
    ngOnInit(): void {
        this.loadServices();
    }
    loadServices(): void {
        this.loading.set(true);
        this.catalogError.set('');
        this.api
            .getAllServices()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (services) => {
                    this.services.set(services);
                    this.loading.set(false);
                },
                error: () => {
                    this.catalogError.set('Unable to load services. Please try again.');
                    this.loading.set(false);
                }
            });
    }
    openCreateDialog(): void {
        this.resetForm();
        this.successMessage.set('');
        this.createDialog.nativeElement.showModal();
    }
    openEditDialog(service: ServiceResponse): void {
        this.resetForm();
        this.successMessage.set('');
        this.editing.set(service);
        this.form.patchValue({
            name: service.name,
            summary: service.summary,
            description: service.description,
            minDuration: service.minDuration,
            maxDuration: service.maxDuration
        });
        for (const inclusion of service.inclusions) {
            this.addInclusion(inclusion);
        }
        this.prices.clear();
        for (const price of service.prices) {
            const row = this.newPrice(price.vehicleType, price.methodType);
            row.patchValue({ amount: price.amount, pricingType: price.pricingType ?? '' });
            this.prices.push(row);
        }
        this.createDialog.nativeElement.showModal();
    }

    toggleServiceStatus(service: ServiceResponse): void {
        if (this.changingStatus()) return;
        const active = !service.active;
        if (!active && !window.confirm('Deactivate ' + service.name + '?')) return;
        this.actionError.set('');
        this.successMessage.set('');
        this.changingStatus.set(true);
        this.api.setServiceActive(service.serviceId, active)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.changingStatus.set(false);
                    this.successMessage.set(service.name + (active ? ' was reactivated.' : ' was deactivated.'));
                    this.loadServices();
                },
                error: () => {
                    this.changingStatus.set(false);
                                        this.actionError.set(
                        active
                            ? 'Unable to reactivate the service. Please try again.'
                            : 'Unable to deactivate the service. Please try again.'
                    );
                }
            });
    }

    closeCreateDialog(): void {
        if (this.saving()) return;
        this.resetForm();
        this.createDialog.nativeElement.close();
    }
    onDialogCancel(event: Event): void {
        event.preventDefault();
        this.closeCreateDialog();
    }
    onImageSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;
        const version = ++this.imageReadVersion;
        this.imageError.set('');
        this.imageDataUrl.set(null);
        this.imageLoading.set(false);
        if (!['image/jpeg', 'image/png'].includes(file.type)) {
            this.imageError.set('Please select a JPG or PNG image.');
            return;
        }
        if (file.size > 1048576) {
            this.imageError.set('Image size cannot exceed 1 MB.');
            return;
        }
        this.imageLoading.set(true);
        const reader = new FileReader();
        reader.onload = () => {
            if (version !== this.imageReadVersion) return;
            const data = reader.result as string;
            const image = new Image();
            image.onload = () => {
                if (version !== this.imageReadVersion) return;
                this.imageLoading.set(false);
                if (image.naturalWidth > 4096 || image.naturalHeight > 4096) {
                    this.imageError.set('Image dimensions cannot exceed 4096 × 4096 pixels.');
                    return;
                }
                this.imageDataUrl.set(data);
            };
            image.onerror = () => {
                if (version !== this.imageReadVersion) return;
                this.imageLoading.set(false);
                this.imageError.set('Unable to decode this image.');
            };
            image.src = data;
        };
        reader.onerror = () => {
            if (version !== this.imageReadVersion) return;
            this.imageLoading.set(false);
            this.imageError.set('Unable to read the selected image.');
        };
        reader.readAsDataURL(file);
    }
    removeImage(): void {
        this.imageReadVersion++;
        this.imageDataUrl.set(null);
        this.imageError.set('');
        this.imageLoading.set(false);
        if (this.imageInput) this.imageInput.nativeElement.value = '';
    }
    resetForm(): void {
        this.editing.set(null);
        this.browsingInclusion.set(null);
        this.inclusionSearch.set('');
        this.form.reset();
        this.inclusions.clear();
        this.prices.clear();
        this.prices.push(this.newPrice());
        this.removeImage();
        this.submitted.set(false);
        this.errorMessage.set('');
    }
    submit(): void {
        if (this.saving() || this.imageLoading()) return;
        this.submitted.set(true);
        this.errorMessage.set('');
        this.form.markAllAsTouched();
        if (
            this.form.invalid ||
            !this.durationRangeValid() ||
            (!this.editing() && !this.prices.length) ||
            this.prices.controls.some((_, i) => this.duplicatePrice(i)) ||
            this.imageError()
        ) {
            this.errorMessage.set('Please complete all required fields correctly.');
            return;
        }
        const value = this.form.getRawValue();
        const fields: UpdateServiceRequest = {
            summary: value.summary.trim(),
            description: value.description.trim(),
            minDuration: value.minDuration,
            maxDuration: value.maxDuration,
            inclusions: value.inclusions.map((i) => i.trim()),
            prices: value.prices.map((p) => ({
                vehicleType: p.vehicleType,
                methodType: p.methodType,
                pricingType: p.pricingType.trim() || null,
                amount: p.amount!,
                currency: 'CAD'
            }))
        };
        const editing = this.editing();
        const request = editing
            ? this.api.updateService(editing.serviceId, fields)
            : this.api.createService({
                  ...fields,
                  minDuration: fields.minDuration!,
                  maxDuration: fields.maxDuration!,
                  name: value.name.trim(),
                  imageDataUrl: this.imageDataUrl()
              });
        this.saving.set(true);
        request
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (service) => {
                    this.saving.set(false);
                    this.resetForm();
                    this.successMessage.set(service.name + (editing ? ' was updated.' : ' was created successfully.'));
                    this.createDialog.nativeElement.close();
                    this.loadServices();
                },
                error: (error: HttpErrorResponse) => {
                    this.saving.set(false);
                    if (error.status === 403)
                        this.errorMessage.set('Only owners can manage services.');
                    else if (error.status === 401) this.errorMessage.set('Please sign in again.');
                    else if (error.status === 400) {
                        const messages = Object.values(error.error?.errors ?? {}).filter(
                            (v) => typeof v === 'string'
                        );
                        this.errorMessage.set(
                            messages.join(' ') || 'Please verify your service details.'
                        );
                    } else this.errorMessage.set(editing ? 'Unable to update service. Please try again.' : 'Unable to create service. Please try again.');
                }
            });
    }
    durationLabel(min: number | null, max: number | null): string {
        return min == null || max == null
            ? 'Not specified'
            : min === max
              ? `${min} min`
              : `${min}–${max} min`;
    }
    vehicleLabel(vehicle: VehicleType): string {
        return VEHICLE_TYPES.find((v) => v.value === vehicle)?.label ?? vehicle;
    }
    methodLabel(method: MethodType): string {
        return METHOD_TYPES.find((m) => m.value === method)?.label ?? method;
    }
}

import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PublicFooter, PublicNavbar } from 'shared';
import { SavedVehicle, VEHICLE_TYPES, VehicleType } from './vehicle.model';
import { VehicleService } from './vehicle.service';

@Component({
    selector: 'app-my-vehicles',
    imports: [PublicNavbar, PublicFooter, RouterLink, ReactiveFormsModule],
    templateUrl: './my-vehicles.html',
    styleUrl: './my-vehicles.css',
})
export class MyVehicles {
    private readonly api = inject(VehicleService);
    private readonly destroyRef = inject(DestroyRef);

    readonly types = VEHICLE_TYPES;
    readonly vehicles = signal<SavedVehicle[]>([]);
    readonly loading = signal(false);
    readonly saving = signal(false);
    readonly formOpen = signal(false);
    readonly attempted = signal(false);
    readonly listError = signal('');
    readonly saveError = signal('');
    readonly success = signal('');
    readonly fieldErrors = signal<Record<string, string>>({});

    readonly form = new FormGroup({
        label: new FormControl('', { nonNullable: true, validators: [
            Validators.required, Validators.pattern(/\S/), Validators.maxLength(100),
        ] }),
        vehicleType: new FormControl<VehicleType | ''>('', {
            nonNullable: true, validators: [Validators.required],
        }),
    });

    constructor() { this.loadVehicles(); }

    loadVehicles(): void {
        if (this.loading() || this.saving()) return;
        this.loading.set(true);
        this.listError.set('');
        this.api.getMyVehicles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: vehicles => { this.vehicles.set(vehicles); this.loading.set(false); },
            error: error => {
                this.loading.set(false);
                this.listError.set(this.errorMessage(error, 'Your vehicles could not be loaded. Please try again.'));
            },
        });
    }

    openForm(): void {
        this.success.set('');
        this.formOpen.set(true);
    }

    cancel(): void {
        if (this.saving()) return;
        this.resetForm();
    }

    private resetForm(): void {
        this.form.reset({ label: '', vehicleType: '' });
        this.attempted.set(false);
        this.fieldErrors.set({});
        this.saveError.set('');
        this.formOpen.set(false);
    }

    save(): void {
        if (this.saving() || this.loading()) return;
        this.attempted.set(true);
        this.fieldErrors.set({});
        this.saveError.set('');
        this.success.set('');
        const { label, vehicleType } = this.form.getRawValue();
        if (this.form.invalid || !vehicleType || !this.types.some(t => t.value === vehicleType)) {
            this.form.markAllAsTouched();
            if (vehicleType && !this.types.some(t => t.value === vehicleType)) {
                this.fieldErrors.set({ vehicleType: 'Choose a valid vehicle type.' });
            }
            return;
        }
        this.saving.set(true);
        this.form.disable();
        this.api.addVehicle({ label: label.trim(), vehicleType }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: vehicle => {
                this.vehicles.update(items => [...items, vehicle]);
                this.saving.set(false);
                this.form.enable();
                this.resetForm();
                this.success.set('Vehicle added successfully.');
                // Re-read the authoritative, owner-scoped list, including concurrent additions.
                this.loadVehicles();
            },
            error: error => {
                this.saving.set(false);
                this.form.enable();
                if (error instanceof HttpErrorResponse && error.status === 400) {
                    const errors = error.error?.errors;
                    if (errors && typeof errors === 'object') this.fieldErrors.set(errors);
                }
                this.saveError.set(this.errorMessage(error, 'Your vehicle could not be saved. Please try again.'));
            },
        });
    }

    typeLabel(type: VehicleType): string {
        return this.types.find(item => item.value === type)?.label ?? type;
    }

    private errorMessage(error: unknown, fallback: string): string {
        if (error instanceof HttpErrorResponse) {
            if (error.status === 401) return 'Your session has expired. Please sign in again.';
            if (error.status === 403) return 'Only customers can manage personal vehicles.';
            if (error.status === 404) return 'Your customer profile could not be found. Please contact support.';
            if (error.status === 400) return 'Check the vehicle information and try again.';
        }
        return fallback;
    }
}

import { LanguageService } from 'shared';
import { HttpErrorResponse } from '@angular/common/http';
import { afterRenderEffect, Component, DestroyRef, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PublicFooter, PublicNavbar } from 'shared';
import { SavedVehicle, VEHICLE_TYPES, VehicleType } from './vehicle.model';
import { VehicleService } from './vehicle.service';

@Component({
    selector: 'app-my-vehicles',
    imports: [PublicNavbar, PublicFooter, ReactiveFormsModule],
    templateUrl: './my-vehicles.html',
    styleUrl: './my-vehicles.css',
})
export class MyVehicles {
    readonly i18n = inject(LanguageService);
    private readonly api = inject(VehicleService);
    private readonly destroyRef = inject(DestroyRef);
    @ViewChild('vehicleDialog', { static: true })
    private vehicleDialog!: ElementRef<HTMLDialogElement>;

    readonly types = VEHICLE_TYPES;
    readonly vehicles = signal<SavedVehicle[]>([]);
    readonly loading = signal(false);
    readonly saving = signal(false);
    readonly removing = signal<string | null>(null);
    readonly editing = signal<string | null>(null);
    readonly formOpen = signal(false);
    readonly attempted = signal(false);
    readonly listError = signal('');
    readonly saveError = signal('');
    readonly removeError = signal('');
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

    readonly profileMissing = signal(false);
    readonly profileSaving = signal(false);
    readonly profileAttempted = signal(false);
    readonly profileError = signal('');

    readonly profileForm = new FormGroup({
        firstName: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, Validators.pattern(/^\S.{1,13}\S$/)],
        }),
        lastName: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, Validators.pattern(/^\S.{1,13}\S$/)],
        }),
        phoneNumber: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, Validators.pattern(/^(?=(?:\D*\d){10,11}\D*$)[0-9 ().+-]+$/)],
        }),
    });

    constructor() {
        afterRenderEffect(() => {
            const dialog = this.vehicleDialog.nativeElement;
            const shouldOpen = this.formOpen() && !this.profileMissing();
            if (shouldOpen && !dialog.open) {
                dialog.showModal();
            } else if (!shouldOpen && dialog.open) {
                dialog.close();
            }
        });

        this.loadVehicles();
    }

    loadVehicles(): void {
        if (this.loading() || this.saving() || this.removing() || this.profileSaving()) return;
        this.loading.set(true);
        this.listError.set('');
        this.api.getMyVehicles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: vehicles => {
                this.vehicles.set(vehicles);
                this.profileMissing.set(false);
                this.loading.set(false);
            },
            error: error => {
                this.loading.set(false);
                if (!this.handleMissingProfile(error)) {
                    this.listError.set(this.errorMessage(error, 'Your vehicles could not be loaded. Please try again.'));
                }
            },
        });
    }

    completeProfile(): void {
        if (!this.profileMissing() || this.profileSaving()) return;

        this.profileAttempted.set(true);
        this.profileError.set('');
        if (this.profileForm.invalid) {
            this.profileForm.markAllAsTouched();
            return;
        }

        const { firstName, lastName, phoneNumber } = this.profileForm.getRawValue();
        this.profileSaving.set(true);
        this.profileForm.disable();
        this.api.completeProfile({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phoneNumber: phoneNumber.trim(),
        }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.profileSaving.set(false);
                this.profileForm.enable();
                this.profileForm.reset();
                this.profileAttempted.set(false);
                this.profileMissing.set(false);
                this.success.set('Your profile is complete. You can now add vehicles.');
                this.loadVehicles();
            },
            error: error => {
                this.profileSaving.set(false);
                this.profileForm.enable();
                this.profileError.set(this.profileErrorMessage(error));
            },
        });
    }

    openForm(): void {
        if (this.profileMissing() || this.removing()) return;
        this.editing.set(null);
        this.success.set('');
        this.formOpen.set(true);
    }

    edit(vehicle: SavedVehicle): void {
        if (this.profileMissing() || this.saving() || this.removing()) return;
        this.editing.set(vehicle.vehicleId);
        this.form.setValue({ label: vehicle.label, vehicleType: vehicle.vehicleType });
        this.success.set('');
        this.removeError.set('');
        this.formOpen.set(true);
    }

    remove(vehicle: SavedVehicle): void {
        if (this.profileMissing() || this.saving() || this.removing() || this.loading()) return;
        if (!window.confirm(this.i18n.translate('Remove this vehicle? Past appointments will keep their vehicle details.'))) return;
        this.removeError.set('');
        this.success.set('');
        this.removing.set(vehicle.vehicleId);
        this.api.removeVehicle(vehicle.vehicleId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.removing.set(null);
                this.vehicles.update(items => items.filter(item => item.vehicleId !== vehicle.vehicleId));
                this.success.set('Vehicle removed successfully.');
                this.loadVehicles();
            },
            error: error => {
                this.removing.set(null);
                if (this.handleMissingProfile(error)) return;
                this.removeError.set(this.errorMessage(error, 'Your vehicle could not be removed. Please try again.'));
            },
        });
    }

    cancel(event?: Event): void {
        event?.preventDefault();
        if (this.saving()) return;
        this.resetForm();
    }

    private resetForm(): void {
        this.form.reset({ label: '', vehicleType: '' });
        this.attempted.set(false);
        this.fieldErrors.set({});
        this.saveError.set('');
        this.formOpen.set(false);
        this.editing.set(null);
    }

    save(): void {
        if (this.saving() || this.loading() || this.profileMissing() || this.profileSaving()) return;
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
        const editingId = this.editing();
        const request = { label: label.trim(), vehicleType };
        const operation = editingId ? this.api.updateVehicle(editingId, request) : this.api.addVehicle(request);
        operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: vehicle => {
                this.vehicles.update(items => editingId
                    ? items.map(item => item.vehicleId === editingId ? vehicle : item)
                    : [...items, vehicle]);
                this.saving.set(false);
                this.form.enable();
                this.resetForm();
                this.success.set(editingId ? 'Vehicle updated successfully.' : 'Vehicle added successfully.');
                // Re-read the authoritative, owner-scoped list, including concurrent additions.
                this.loadVehicles();
            },
            error: error => {
                this.saving.set(false);
                this.form.enable();
                if (this.handleMissingProfile(error)) return;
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

    private handleMissingProfile(error: unknown): boolean {
        if (!(error instanceof HttpErrorResponse)
            || error.status !== 404 || error.error?.code !== 'CUSTOMER_PROFILE_MISSING') {
            return false;
        }

        this.profileMissing.set(true);
        this.vehicles.set([]);
        this.listError.set('');
        this.saveError.set('');
        this.success.set('');
        return true;
    }

    private profileErrorMessage(error: unknown): string {
        if (error instanceof HttpErrorResponse) {
            if (error.status === 400) return 'Please check your profile information.';
            if (error.status === 401) return 'Your session has expired. Please sign in again.';
            if (error.status === 403) return 'Only customer accounts can complete this profile.';
        }
        return 'Your profile could not be completed. Please try again.';
    }

    private errorMessage(error: unknown, fallback: string): string {
        if (error instanceof HttpErrorResponse) {
            if (error.status === 401) return 'Your session has expired. Please sign in again.';
            if (error.status === 403) return 'Only customers can manage personal vehicles.';
            if (error.status === 400) return 'Check the vehicle information and try again.';
        }
        return fallback;
    }
}

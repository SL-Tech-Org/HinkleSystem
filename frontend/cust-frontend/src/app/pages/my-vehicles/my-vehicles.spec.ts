import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyVehicles } from './my-vehicles';
import { VehicleService } from './vehicle.service';
import { SavedVehicle } from './vehicle.model';

describe('MyVehicles', () => {
    let fixture: ComponentFixture<MyVehicles>;
    const api = { getMyVehicles: vi.fn(), addVehicle: vi.fn(), updateVehicle: vi.fn(), removeVehicle: vi.fn(), completeProfile: vi.fn() };
    const missingProfile = () => throwError(() => new HttpErrorResponse({
        status: 404, error: { code: 'CUSTOMER_PROFILE_MISSING' },
    }));
    const profile = { firstName: 'Test', lastName: 'Customer', phoneNumber: '5145550123' };
    const saved: SavedVehicle = { vehicleId: '123', label: 'Civic', vehicleType: 'CAR' };

    beforeEach(async () => {
    localStorage.setItem('hinkle.language', 'en');
        vi.resetAllMocks();
        api.getMyVehicles.mockReturnValue(of([]));
        await TestBed.configureTestingModule({
            imports: [MyVehicles],
            providers: [provideRouter([]), { provide: VehicleService, useValue: api }],
        }).compileComponents();
        fixture = TestBed.createComponent(MyVehicles);
        fixture.detectChanges();
        const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
        dialog.showModal = () => { dialog.open = true; };
        dialog.close = () => { dialog.open = false; };
    });

    it('edits a saved vehicle and refreshes its details', () => {
        const c = fixture.componentInstance;
        api.getMyVehicles.mockReturnValue(of([saved]));
        c.loadVehicles();
        fixture.detectChanges();
        fixture.nativeElement.querySelector('.vehicle-actions button').click();
        expect(c.form.getRawValue()).toEqual({ label: 'Civic', vehicleType: 'CAR' });
        c.form.setValue({ label: 'Family SUV', vehicleType: 'SUV' });
        const updated = { ...saved, label: 'Family SUV', vehicleType: 'SUV' };
        api.updateVehicle.mockReturnValue(of(updated));
        api.getMyVehicles.mockReturnValue(of([updated]));
        c.save();
        fixture.detectChanges();
        expect(api.updateVehicle).toHaveBeenCalledWith(saved.vehicleId, { label: 'Family SUV', vehicleType: 'SUV' });
        expect(c.vehicles()).toEqual([updated]);
    });

    it('confirms removal and hides the vehicle after success', () => {
        const c = fixture.componentInstance;
        api.getMyVehicles.mockReturnValue(of([saved]));
        c.loadVehicles();
        const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
        api.removeVehicle.mockReturnValue(of(undefined));
        c.remove(saved);
        expect(api.removeVehicle).not.toHaveBeenCalled();
        api.getMyVehicles.mockReturnValue(of([]));
        c.remove(saved);
        fixture.detectChanges();
        expect(api.removeVehicle).toHaveBeenCalledWith(saved.vehicleId);
        expect(c.vehicles()).toEqual([]);
        confirm.mockRestore();
    });

    it('shows the optional empty state without forcing vehicle registration', () => {
        expect(fixture.nativeElement.textContent).toContain('No vehicles associated with your account.');
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
        expect(fixture.nativeElement.querySelector('.breadcrumb')).toBeNull();
        expect(fixture.nativeElement.querySelector('.empty-message')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.profile-panel')).toBeNull();
        expect(api.getMyVehicles).toHaveBeenCalledOnce();
    });

    it('rejects missing and whitespace-only fields without making a request', () => {
        const c = fixture.componentInstance;
        c.openForm();
        c.form.controls.label.setValue('   ');
        c.save();
        fixture.detectChanges();
        expect(api.addVehicle).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('Vehicle type is required');
        expect(fixture.nativeElement.textContent).toContain('Enter a vehicle label');
    });

    it('saves trimmed input once, shows success and refreshes saved vehicles', () => {
        const c = fixture.componentInstance;
        const pending = new Subject<SavedVehicle>();
        api.addVehicle.mockReturnValue(pending);
        api.getMyVehicles.mockReturnValue(of([saved]));
        c.openForm();
        c.form.setValue({ label: '  Civic  ', vehicleType: 'CAR' });
        c.save();
        c.save();
        expect(api.addVehicle).toHaveBeenCalledExactlyOnceWith({ label: 'Civic', vehicleType: 'CAR' });
        pending.next(saved);
        pending.complete();
        fixture.detectChanges();
        expect(api.getMyVehicles).toHaveBeenCalledTimes(2);
        expect(c.formOpen()).toBe(false);
        expect(fixture.nativeElement.textContent).toContain('Vehicle added successfully');
        expect(fixture.nativeElement.querySelector('.vehicle-card').textContent).toContain('Civic');
    });

    it('preserves the form and displays backend validation errors on failure', () => {
        const c = fixture.componentInstance;
        api.addVehicle.mockReturnValue(throwError(() => new HttpErrorResponse({
            status: 400, error: { errors: { label: 'Invalid vehicle label.' } },
        })));
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'CAR' });
        c.save();
        fixture.detectChanges();
        expect(c.formOpen()).toBe(true);
        expect(c.form.controls.label.value).toBe('Civic');
        expect(c.vehicles()).toEqual([]);
        expect(fixture.nativeElement.textContent).toContain('Invalid vehicle label.');
    });

    it('uses the centered profile layout only when the customer profile is missing', () => {
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.profile-header')).toBeNull();
        expect(host.querySelector('.profile-panel')).toBeNull();

        api.getMyVehicles.mockReturnValueOnce(missingProfile());
        fixture.componentInstance.loadVehicles();
        fixture.detectChanges();

        expect(host.querySelector('.profile-header')).not.toBeNull();
        expect(host.querySelector('.profile-panel')).not.toBeNull();
        expect(host.querySelector('.saved-section')).toBeNull();
        expect(host.querySelector('.empty-message')).toBeNull();
    });

    it('completes a missing profile once and immediately allows vehicle registration', () => {
        const c = fixture.componentInstance;
        api.getMyVehicles.mockReturnValueOnce(missingProfile());
        c.loadVehicles();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Complete your customer profile');
        expect(fixture.nativeElement.textContent).not.toContain('No vehicles associated with your account.');
        expect(fixture.nativeElement.querySelector('.page-header button')).toBeNull();

        c.completeProfile();
        fixture.detectChanges();
        expect(api.completeProfile).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('Enter a valid 10 or 11-digit phone number');

        const pending = new Subject<void>();
        api.completeProfile.mockReturnValue(pending);
        c.profileForm.setValue(profile);
        c.completeProfile();
        c.completeProfile();
        expect(api.completeProfile).toHaveBeenCalledExactlyOnceWith(profile);
        expect(c.profileForm.disabled).toBe(true);
        pending.next();
        pending.complete();
        fixture.detectChanges();

        expect(c.profileMissing()).toBe(false);
        expect(fixture.nativeElement.textContent).toContain('No vehicles associated with your account.');
        expect(fixture.nativeElement.textContent).toContain('Your profile is complete');

        api.addVehicle.mockReturnValue(of(saved));
        api.getMyVehicles.mockReturnValue(of([saved]));
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'CAR' });
        c.save();
        fixture.detectChanges();
        expect(c.vehicles()).toEqual([saved]);
    });

    it('preserves a vehicle draft during recovery and lets the customer retry profile errors', () => {
        const c = fixture.componentInstance;
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'CAR' });
        api.addVehicle.mockReturnValue(missingProfile());
        c.save();
        fixture.detectChanges();
        expect(c.profileMissing()).toBe(true);
        expect(fixture.nativeElement.querySelector('#vehicle-label')).toBeNull();

        c.profileForm.setValue(profile);
        api.completeProfile.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 400 })));
        c.completeProfile();
        expect(c.profileForm.enabled).toBe(true);
        expect(c.profileForm.getRawValue()).toEqual(profile);
        expect(c.profileError()).toContain('check your profile information');

        api.completeProfile.mockReturnValueOnce(of({}));
        c.completeProfile();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('#vehicle-label').value).toBe('Civic');
        expect(c.profileError()).toBe('');
    });

    it('keeps unrelated 404s as retryable list errors', () => {
        const c = fixture.componentInstance;
        api.getMyVehicles.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
        c.loadVehicles();
        fixture.detectChanges();
        expect(c.profileMissing()).toBe(false);
        expect(fixture.nativeElement.textContent).toContain('Your vehicles could not be loaded');
    });

    it('allows cancellation without saving and retries a failed list request', () => {
        const c = fixture.componentInstance;
        const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
        c.openForm();
        fixture.detectChanges();
        expect(dialog.open).toBe(true);
        c.form.controls.label.setValue('Not saved');
        const escape = new Event('cancel', { cancelable: true });
        dialog.dispatchEvent(escape);
        fixture.detectChanges();
        expect(escape.defaultPrevented).toBe(true);
        expect(dialog.open).toBe(false);
        expect(c.form.controls.label.value).toBe('');
        expect(api.addVehicle).not.toHaveBeenCalled();
        api.getMyVehicles.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
        c.loadVehicles();
        expect(c.listError()).toContain('could not be loaded');
        api.getMyVehicles.mockReturnValue(of([saved]));
        c.loadVehicles();
        expect(c.listError()).toBe('');
        expect(c.vehicles()).toEqual([saved]);
    });

    it('shows a pending vehicle list and prevents duplicate loads and saves', () => {
        const pending = new Subject<SavedVehicle[]>();
        api.getMyVehicles.mockReturnValueOnce(pending);
        const c = fixture.componentInstance;
        const host = fixture.nativeElement as HTMLElement;
        c.loadVehicles();
        c.loadVehicles();
        host.querySelector<HTMLButtonElement>('.page-header button')!.click();
        fixture.detectChanges();

        expect(host.querySelector('[role="status"]')?.textContent).toContain('Loading your vehicles');
        expect(host.querySelector<HTMLButtonElement>('dialog button[type="submit"]')?.disabled).toBe(true);
        c.save();
        expect(api.getMyVehicles).toHaveBeenCalledTimes(2);
        expect(api.addVehicle).not.toHaveBeenCalled();

        pending.next([saved]);
        pending.complete();
        fixture.detectChanges();
        expect(host.querySelector('.vehicle-card')?.textContent).toContain('Civic');
        host.querySelector<HTMLButtonElement>('dialog .secondary')!.click();
        fixture.detectChanges();
        expect(host.querySelector<HTMLDialogElement>('dialog')?.open).toBe(false);
    });

    it('prevents canceling or refreshing while a vehicle save is pending', () => {
        const c = fixture.componentInstance;
        const host = fixture.nativeElement as HTMLElement;
        const pending = new Subject<SavedVehicle>();
        api.addVehicle.mockReturnValue(pending);
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'CAR' });
        fixture.detectChanges();
        host.querySelector('dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        fixture.detectChanges();

        expect(host.querySelector('dialog button[type="submit"]')?.textContent).toContain('Saving');
        c.loadVehicles();
        const escape = new Event('cancel', { cancelable: true });
        host.querySelector('dialog')!.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(true);
        expect(c.formOpen()).toBe(true);
        expect(api.getMyVehicles).toHaveBeenCalledOnce();

        pending.error(new Error('offline'));
        fixture.detectChanges();
        expect(host.querySelector('[role="alert"]')?.textContent).toContain('Your vehicle could not be saved');
        expect(c.form.enabled).toBe(true);
    });

    it('rejects a vehicle type outside the supported options', () => {
        const c = fixture.componentInstance;
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'UNKNOWN' as SavedVehicle['vehicleType'] });
        c.save();
        fixture.detectChanges();

        expect(api.addVehicle).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelector('#type-error')?.textContent).toContain('Choose a valid vehicle type');
        expect(c.typeLabel('UNKNOWN' as SavedVehicle['vehicleType'])).toBe('UNKNOWN');
    });

    it('announces request-level and per-field validation errors from the server', () => {
        const c = fixture.componentInstance;
        const host = fixture.nativeElement as HTMLElement;
        api.addVehicle.mockReturnValue(throwError(() => new HttpErrorResponse({
            status: 400,
            error: { errors: { vehicleType: 'Unsupported type.', request: 'Check both fields.' } },
        })));
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'CAR' });
        c.save();
        fixture.detectChanges();

        expect(host.querySelector('#vehicle-type')?.getAttribute('aria-invalid')).toBe('true');
        expect(host.querySelector('#type-error')?.textContent).toContain('Unsupported type');
        expect(host.querySelector('[role="alert"]')?.textContent).toContain('Check both fields');
    });

    it.each([
        [400, 'Check the vehicle information and try again.'],
        [401, 'Your session has expired. Please sign in again.'],
        [403, 'Only customers can manage personal vehicles.'],
    ])('shows the list error for HTTP %s and retries through the page', (status, message) => {
        const host = fixture.nativeElement as HTMLElement;
        api.getMyVehicles.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status })));
        fixture.componentInstance.loadVehicles();
        fixture.detectChanges();

        expect(host.querySelector('[role="alert"]')?.textContent).toContain(message);
        expect(host.querySelector('.empty-message')).toBeNull();
        api.getMyVehicles.mockReturnValueOnce(of([saved]));
        host.querySelector<HTMLButtonElement>('.saved-section button')!.click();
        fixture.detectChanges();
        expect(host.querySelector('[role="alert"]')).toBeNull();
        expect(host.querySelector('.vehicle-card')?.textContent).toContain('Civic');
    });

    it.each([
        [401, 'Your session has expired. Please sign in again.'],
        [403, 'Only customer accounts can complete this profile.'],
        [500, 'Your profile could not be completed. Please try again.'],
        [null, 'Your profile could not be completed. Please try again.'],
    ])('retains the profile fields after HTTP %s and restores the submit button', (status, message) => {
        const c = fixture.componentInstance;
        const host = fixture.nativeElement as HTMLElement;
        const pending = new Subject<void>();
        api.getMyVehicles.mockReturnValueOnce(missingProfile());
        c.completeProfile();
        expect(api.completeProfile).not.toHaveBeenCalled();
        c.loadVehicles();
        c.openForm();
        c.save();
        expect(c.formOpen()).toBe(false);
        expect(api.addVehicle).not.toHaveBeenCalled();
        api.completeProfile.mockReturnValueOnce(pending);
        c.profileForm.setValue(profile);
        fixture.detectChanges();
        host.querySelector('.profile-panel form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        fixture.detectChanges();

        const submit = host.querySelector<HTMLButtonElement>('.profile-panel button[type="submit"]')!;
        expect(submit.disabled).toBe(true);
        expect(submit.textContent).toContain('Saving profile');
        c.loadVehicles();
        expect(api.getMyVehicles).toHaveBeenCalledTimes(2);

        pending.error(status === null ? new Error('offline') : new HttpErrorResponse({ status }));
        fixture.detectChanges();
        expect(submit.disabled).toBe(false);
        expect(host.querySelector('[role="alert"]')?.textContent).toContain(message);
        expect(c.profileForm.getRawValue()).toEqual(profile);
    });


    it('shows the standard validation message when a bad request has no field errors', () => {
        const c = fixture.componentInstance;
        api.addVehicle.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
        c.openForm();
        c.form.setValue({ label: 'Civic', vehicleType: 'CAR' });
        c.save();
        fixture.detectChanges();

        expect(c.fieldErrors()).toEqual({});
        expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
            .toContain('Check the vehicle information');
    });

    it('lets customers retry a list failure when the error has no HTTP status', () => {
        api.getMyVehicles.mockReturnValueOnce(throwError(() => new Error('offline')));
        fixture.componentInstance.loadVehicles();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
            .toContain('Your vehicles could not be loaded');
    });


});

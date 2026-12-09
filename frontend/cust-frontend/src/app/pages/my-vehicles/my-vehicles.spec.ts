import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicNavbar, PublicFooter } from 'shared';
import { MyVehicles } from './my-vehicles';
import { VehicleService } from './vehicle.service';
import { SavedVehicle } from './vehicle.model';

@Component({ selector: 'lib-public-navbar', template: '' })
class NavbarStub {}
@Component({ selector: 'lib-public-footer', template: '' })
class FooterStub {}

describe('MyVehicles', () => {
    let fixture: ComponentFixture<MyVehicles>;
    const api = { getMyVehicles: vi.fn(), addVehicle: vi.fn(), completeProfile: vi.fn() };
    const missingProfile = () => throwError(() => new HttpErrorResponse({
        status: 404, error: { code: 'CUSTOMER_PROFILE_MISSING' },
    }));
    const profile = { firstName: 'Test', lastName: 'Customer', phoneNumber: '5145550123' };
    const saved: SavedVehicle = { vehicleId: '123', label: 'Civic', vehicleType: 'CAR' };

    beforeEach(async () => {
        vi.resetAllMocks();
        api.getMyVehicles.mockReturnValue(of([]));
        await TestBed.configureTestingModule({
            imports: [MyVehicles],
            providers: [provideRouter([]), { provide: VehicleService, useValue: api }],
        }).overrideComponent(MyVehicles, {
            remove: { imports: [PublicNavbar, PublicFooter] },
            add: { imports: [NavbarStub, FooterStub] },
        }).compileComponents();
        fixture = TestBed.createComponent(MyVehicles);
        fixture.detectChanges();
        const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
        dialog.showModal = () => { dialog.open = true; };
        dialog.close = () => { dialog.open = false; };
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
});

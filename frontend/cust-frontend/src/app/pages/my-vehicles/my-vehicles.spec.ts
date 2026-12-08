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
    const api = { getMyVehicles: vi.fn(), addVehicle: vi.fn() };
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
    });

    it('shows the optional empty state without forcing vehicle registration', () => {
        expect(fixture.nativeElement.textContent).toContain('No saved vehicles yet');
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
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

    it('allows cancellation without saving and retries a failed list request', () => {
        const c = fixture.componentInstance;
        c.openForm();
        c.form.controls.label.setValue('Not saved');
        c.cancel();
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

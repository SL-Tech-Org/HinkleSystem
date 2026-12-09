import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppointmentAvailabilityPage } from './appointment-availability';
import {
    AppointmentAvailabilityService,
    AvailabilityResponse,
    AvailabilitySlot,
    CreateAppointmentRequest,
    ServiceOption,
} from './appointment-availability.service';
import { VehicleService } from '../my-vehicles/vehicle.service';
import { SavedVehicle } from '../my-vehicles/vehicle.model';

describe('AppointmentAvailabilityPage', () => {
    const services: ServiceOption[] = [
        {
            id: 'a1000000-0000-4000-8000-000000000001',
            name: 'Exterior Wash',
            summary: 'Hand wash the exterior, wheels, tires and windows.',
            description: 'A careful exterior hand wash, followed by a detailed finish.',
            inclusions: ['Rinse the vehicle', 'Apply soap'],
            durationMinutes: 20,
            minDuration: 10,
            maxDuration: 20,
        },
        {
            id: 'a1000000-0000-4000-8000-000000000002',
            name: 'Interior Cleaning',
            summary: 'Clean the cabin, seats, carpets and interior surfaces.',
            description: 'A detailed interior clean.',
            inclusions: ['Vacuum the vehicle'],
            durationMinutes: 30,
            minDuration: 20,
            maxDuration: 30,
        },
    ];
    const vehicles: SavedVehicle[] = [
        {
            vehicleId: 'b1000000-0000-4000-8000-000000000001',
            label: 'Daily car',
            vehicleType: 'CAR',
        },
    ];
    const slots: AvailabilitySlot[] = [
        {
            startsAt: '2030-05-14T09:00:00',
            endsAt: '2030-05-14T09:20:00',
            available: true,
            availableCapacity: 1,
        },
        {
            startsAt: '2030-05-14T09:30:00',
            endsAt: '2030-05-14T09:50:00',
            available: false,
            availableCapacity: 0,
        },
    ];
    let api: {
        getServices: ReturnType<typeof vi.fn>;
        getAvailability: ReturnType<typeof vi.fn>;
        createAppointment: ReturnType<typeof vi.fn>;
    };
    let vehicleApi: { getMyVehicles: ReturnType<typeof vi.fn> };
    let fixture: ComponentFixture<AppointmentAvailabilityPage>;

    beforeEach(async () => {
        api = {
            getServices: vi.fn(() => of(services)),
            getAvailability: vi.fn((serviceId: string, date: string) => of({
                serviceId,
                date,
                durationMinutes: services.find((service) => service.id === serviceId)?.durationMinutes ?? 30,
                slots: slots.map((slot) => ({
                    ...slot,
                    startsAt: `${date}${slot.startsAt.slice(10)}`,
                    endsAt: `${date}${slot.endsAt.slice(10)}`,
                })),
            } satisfies AvailabilityResponse)),
            createAppointment: vi.fn((request: CreateAppointmentRequest) => of({
                id: 10,
                ...request,
                endsAt: '2030-05-14T09:20:00',
                status: 'CONFIRMED',
            })),
        };
        vehicleApi = { getMyVehicles: vi.fn(() => of(vehicles)) };
        await TestBed.configureTestingModule({
            imports: [AppointmentAvailabilityPage],
            providers: [
                provideRouter([]),
                { provide: AppointmentAvailabilityService, useValue: api },
                { provide: VehicleService, useValue: vehicleApi },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();
    });

    it('shows offered services and the signed-in customer’s vehicles', () => {
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('#service')?.textContent).toContain('Exterior Wash');
        expect(host.querySelector('#vehicle')?.textContent).toContain('Daily car');
        expect(vehicleApi.getMyVehicles).toHaveBeenCalledOnce();
    });

    it('shows the selected service summary, description, and included tasks', () => {
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.service-details')?.textContent).toContain('A careful exterior hand wash');
        expect(host.querySelector('.service-details')?.textContent).toContain('Rinse the vehicle');
    });
    it('displays a duration range and a single duration correctly', () => {
        const host = fixture.nativeElement as HTMLElement;
        const summary = host.querySelector('.summary-card');
        expect(summary?.textContent).toContain('20–30 min');

        const select = host.querySelector<HTMLSelectElement>('#service')!;
        select.value = services[1].id;
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        expect(summary?.textContent).toContain('45 min');
    });

    it.each([
        { minDuration: 30, maxDuration: 30, durationMinutes: 30, expected: '30 min' },
        { minDuration: null, maxDuration: 60, durationMinutes: null, expected: '60 min' },
        { minDuration: null, maxDuration: null, durationMinutes: null, expected: null },
    ])('only shows a duration when one can be displayed ($expected)', ({ expected, ...duration }) => {
        fixture.destroy();
        api.getServices.mockReturnValue(of([{ ...services[0], ...duration }]));
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();

        const summary = fixture.nativeElement.querySelector('.summary-card') as HTMLElement;
        expect(summary.textContent).toContain('Exterior wash');
        if (expected) {
            expect(summary.textContent).toContain('DURATION');
            expect(summary.textContent).toContain(expected);
        } else {
            expect(summary.textContent).not.toContain('DURATION');
            expect(summary.textContent).not.toMatch(/\bmin\b/);
        }
    });

    it('renders slots and disables times with no capacity', () => {
        const timeButtons = (
            fixture.nativeElement as HTMLElement
        ).querySelectorAll<HTMLButtonElement>('.time');

    it('renders slots and disables times with no capacity', () => {
        const timeButtons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.time');
        expect(timeButtons).toHaveLength(2);
        expect(timeButtons[0].disabled).toBe(false);
        expect(timeButtons[1].disabled).toBe(true);
    });

    it('refreshes availability when the selected service changes', () => {
        const initialDate = api.getAvailability.mock.calls[0][1] as string;
        const serviceSelect = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#service')!;
        serviceSelect.value = services[1].id;
        serviceSelect.dispatchEvent(new Event('change'));
        expect(api.getAvailability).toHaveBeenLastCalledWith(services[1].id, initialDate);
    });

    it('refreshes availability when the selected date changes', () => {
        const initialDate = api.getAvailability.mock.calls[0][1] as string;
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();
        const [, refreshedDate] = api.getAvailability.mock.calls.at(-1) as [string, string];
        expect(refreshedDate).not.toBe(initialDate);
    });

    it('requires service, vehicle, and an available time before confirming', () => {
        const host = fixture.nativeElement as HTMLElement;
        const confirm = host.querySelector<HTMLButtonElement>('.continue-button')!;
        expect(confirm.disabled).toBe(true);

        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        expect(confirm.disabled).toBe(true);

        const vehicleSelect = host.querySelector<HTMLSelectElement>('#vehicle')!;
        vehicleSelect.value = vehicles[0].vehicleId;
        vehicleSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(confirm.disabled).toBe(false);
    });

    it('submits the selected service, owned vehicle, and available time and shows success', () => {
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        const vehicleSelect = host.querySelector<HTMLSelectElement>('#vehicle')!;
        vehicleSelect.value = vehicles[0].vehicleId;
        vehicleSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.continue-button')!.click();
        fixture.detectChanges();

        const selectedDate = api.getAvailability.mock.calls[0][1] as string;
        expect(api.createAppointment).toHaveBeenCalledWith({
            serviceId: services[0].id,
            vehicleId: vehicles[0].vehicleId,
            startsAt: `${selectedDate}T09:00:00`,
        });
        expect(host.querySelector('[role="status"]')?.textContent).toContain('Appointment confirmed');
    });

    it('shows a conflict message and refreshes slots when the time was taken', () => {
        api.createAppointment.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        const vehicleSelect = host.querySelector<HTMLSelectElement>('#vehicle')!;
        vehicleSelect.value = vehicles[0].vehicleId;
        vehicleSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.continue-button')!.click();
        fixture.detectChanges();

        expect(host.querySelector('[role="alert"]')?.textContent).toContain('That time was just booked');
        expect(api.getAvailability).toHaveBeenCalledTimes(2);
        expect(host.querySelector<HTMLButtonElement>('.continue-button')!.disabled).toBe(true);
    });

    it('does not overwrite the latest slots with a slower earlier response', () => {
        const oldResponse = new Subject<AvailabilityResponse>();
        const latestResponse = new Subject<AvailabilityResponse>();
        api.getAvailability.mockReset();
        api.getAvailability.mockReturnValueOnce(oldResponse).mockReturnValueOnce(latestResponse);
        const host = fixture.nativeElement as HTMLElement;
        const serviceSelect = host.querySelector<HTMLSelectElement>('#service')!;
        serviceSelect.value = services[1].id;
        serviceSelect.dispatchEvent(new Event('change'));
        host.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();

        latestResponse.next({
            serviceId: services[1].id,
            date: '2030-06-01',
            durationMinutes: 45,
            slots: [{ ...slots[0], startsAt: '2030-06-01T11:00:00', endsAt: '2030-06-01T11:45:00' }],
        });
        fixture.detectChanges();
        oldResponse.next({
            serviceId: services[1].id,
            date: '2030-05-14',
            durationMinutes: 45,
            slots: [{ ...slots[0], startsAt: '2030-05-14T12:00:00', endsAt: '2030-05-14T12:45:00' }],
        });
        fixture.detectChanges();

        expect(host.querySelectorAll('.time')).toHaveLength(1);
        expect(host.querySelector('.time')?.textContent?.trim()).toBe(
            new Date(2000, 0, 1, 11, 0).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        );
    });

    it('shows an availability error instead of an empty-slots message', () => {
        api.getAvailability.mockReturnValue(throwError(() => new Error('offline')));
        const host = fixture.nativeElement as HTMLElement;
        const serviceSelect = host.querySelector<HTMLSelectElement>('#service')!;
        serviceSelect.value = services[1].id;
        serviceSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(host.querySelector('[role="alert"]')?.textContent).toContain('Availability could not be loaded');
        expect(host.querySelector('.empty-times')).toBeNull();
    });
});

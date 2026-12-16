import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppointmentAvailabilityPage } from '../../app/pages/appointment-availability/appointment-availability';
import {
    AppointmentAvailabilityService,
    AvailabilityResponse,
    AvailabilitySlot,
    CreateAppointmentRequest,
    ServiceOption,
} from '../../app/pages/appointment-availability/appointment-availability.service';
import { VehicleService } from '../../app/pages/my-vehicles/vehicle.service';
import { SavedVehicle } from '../../app/pages/my-vehicles/vehicle.model';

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
    localStorage.setItem('hinkle.language', 'en');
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

    it('shows services on date and time and loads saved vehicles for the information step', () => {
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('#service')?.textContent).toContain('Exterior Wash');
        expect(host.querySelector('#vehicle')).toBeNull();
        expect(vehicleApi.getMyVehicles).toHaveBeenCalledOnce();

        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.primary-button')!.click();
        fixture.detectChanges();

        expect(host.querySelector('#vehicle')?.textContent).toContain('Daily car');
    });

    it('shows the selected service summary, description, and included tasks', () => {
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.service-details')?.textContent).toContain('A careful exterior hand wash');
        expect(host.querySelector('.service-details')?.textContent).toContain('Rinse the vehicle');
    });
    it('displays the selected service duration range correctly', () => {
        const host = fixture.nativeElement as HTMLElement;
        const summary = host.querySelector('.summary-card');
        expect(summary?.textContent).toContain('10–20 min');

        const select = host.querySelector<HTMLSelectElement>('#service')!;
        select.value = services[1].id;
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        expect(summary?.textContent).toContain('20–30 min');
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
        expect(summary.textContent).toContain('Exterior Wash');
        if (expected) {
            expect(summary.textContent).toContain('Estimated duration');
            expect(summary.textContent).toContain(expected);
        } else {
            expect(summary.textContent).not.toContain('DURATION');
            expect(summary.textContent).not.toMatch(/\bmin\b/);
        }
    });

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

    it('requires an available time before continuing and a saved vehicle before summary', () => {
        const host = fixture.nativeElement as HTMLElement;
        const continueToInformation = host.querySelector<HTMLButtonElement>('.booking-grid .primary-button')!;
        expect(continueToInformation.disabled).toBe(true);

        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        expect(continueToInformation.disabled).toBe(false);
        continueToInformation.click();
        fixture.detectChanges();

        const continueToSummary = host.querySelector<HTMLButtonElement>('.information-card + .summary-card .primary-button')!;
        continueToSummary.click();
        fixture.detectChanges();
        expect(host.querySelector('[role="alert"]')?.textContent).toContain('Select a saved vehicle');

        const vehicleSelect = host.querySelector<HTMLSelectElement>('#vehicle')!;
        vehicleSelect.value = vehicles[0].vehicleId;
        vehicleSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        continueToSummary.click();
        fixture.detectChanges();
        expect(host.querySelector('#review-title')?.textContent).toContain('Appointment summary');
    });

    it('submits the selected service, owned vehicle, and available time and shows success', () => {
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.booking-grid .primary-button')!.click();
        fixture.detectChanges();
        const vehicleSelect = host.querySelector<HTMLSelectElement>('#vehicle')!;
        vehicleSelect.value = vehicles[0].vehicleId;
        vehicleSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.information-card + .summary-card .primary-button')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.review-card .primary-button')!.click();
        fixture.detectChanges();

        const selectedDate = api.getAvailability.mock.calls[0][1] as string;
        expect(api.createAppointment).toHaveBeenCalledWith({
            serviceId: services[0].id,
            vehicleId: vehicles[0].vehicleId,
            startsAt: `${selectedDate}T09:00:00`,
        });
        expect(host.querySelector('[role="status"]')?.textContent).toContain('Appointment confirmed');
        expect(host.querySelector('#confirmation-title')).not.toBeNull();
    });

    it('refreshes after a conflict and lets the customer choose another available time', () => {
        api.createAppointment.mockReturnValueOnce(
            throwError(() => new HttpErrorResponse({ status: 409 })),
        );
        const [serviceId, date] = api.getAvailability.mock.calls[0] as [string, string];
        api.getAvailability.mockReturnValueOnce(of({
            serviceId,
            date,
            durationMinutes: 20,
            slots: slots.map((slot, index) => ({
                ...slot,
                startsAt: `${date}${slot.startsAt.slice(10)}`,
                endsAt: `${date}${slot.endsAt.slice(10)}`,
                available: index === 1,
                availableCapacity: index === 1 ? 1 : 0,
            })),
        }));
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.booking-grid .primary-button')!.click();
        fixture.detectChanges();
        const vehicleSelect = host.querySelector<HTMLSelectElement>('#vehicle')!;
        vehicleSelect.value = vehicles[0].vehicleId;
        vehicleSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.information-card + .summary-card .primary-button')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.review-card .primary-button')!.click();
        fixture.detectChanges();

        expect(host.querySelector('[role="alert"]')?.textContent).toContain('That time was just booked');
        expect(api.getAvailability).toHaveBeenCalledTimes(2);
        expect(host.querySelector<HTMLButtonElement>('.review-card .primary-button')!.disabled).toBe(true);

        host.querySelector<HTMLButtonElement>('.review-card .secondary-button')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.information-card + .summary-card .secondary-button')!.click();
        fixture.detectChanges();
        expect(host.querySelectorAll('.time:disabled')).toHaveLength(1);
        expect(host.querySelectorAll('.time:not(:disabled)')).toHaveLength(1);

        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.booking-grid .primary-button')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.information-card + .summary-card .primary-button')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.review-card .primary-button')!.click();
        fixture.detectChanges();

        expect(api.createAppointment).toHaveBeenCalledTimes(2);
        expect(host.querySelector('#confirmation-title')).not.toBeNull();
        expect(host.querySelector('[role="status"]')?.textContent).toContain('09:30');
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
            new Date(2000, 0, 1, 11, 0).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit' }),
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

    function button(selector: string): HTMLButtonElement {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(selector)!;
    }

    function selectVehicleAndOpenReview(): void {
        button('.time:not(:disabled)').click();
        fixture.detectChanges();
        button('.booking-grid .primary-button').click();
        fixture.detectChanges();

        const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#vehicle')!;
        select.value = vehicles[0].vehicleId;
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        button('.information-card + .summary-card .primary-button').click();
        fixture.detectChanges();
    }

    it('loads services before showing an empty service list', () => {
        fixture.destroy();
        const pending = new Subject<ServiceOption[]>();
        api.getServices.mockReturnValue(pending);
        api.getAvailability.mockClear();
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.textContent).toContain('Loading services');

        pending.next([]);
        pending.complete();
        fixture.detectChanges();
        expect(host.textContent).toContain('No bookable services are configured');
        expect(api.getAvailability).not.toHaveBeenCalled();
    });

    it('reports a service lookup failure without asking for availability', () => {
        fixture.destroy();
        api.getServices.mockReturnValue(throwError(() => new Error('offline')));
        api.getAvailability.mockClear();
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Services could not be loaded');
        expect(api.getAvailability).not.toHaveBeenCalled();
    });

    it('reports loading and empty times for the selected service', () => {
        const pending = new Subject<AvailabilityResponse>();
        api.getAvailability.mockReturnValueOnce(pending);
        const host = fixture.nativeElement as HTMLElement;
        const select = host.querySelector<HTMLSelectElement>('#service')!;
        select.value = services[1].id;
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(host.textContent).toContain('Checking available times');
        expect(button('.booking-grid .primary-button').disabled).toBe(true);

        pending.next({
            serviceId: services[1].id,
            date: api.getAvailability.mock.calls.at(-1)![1],
            durationMinutes: 30,
            slots: [],
        });
        pending.complete();
        fixture.detectChanges();
        expect(host.querySelector('.empty-times')?.textContent).toContain('No appointment times');
        expect(host.querySelector('.time')).toBeNull();
    });

    it('offers a vehicle registration link after loading an empty garage', () => {
        fixture.destroy();
        const pending = new Subject<SavedVehicle[]>();
        vehicleApi.getMyVehicles.mockReturnValue(pending);
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();

        button('.time:not(:disabled)').click();
        fixture.detectChanges();
        button('.booking-grid .primary-button').click();
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.textContent).toContain('Loading your saved vehicles');
        expect(button('.information-card + .summary-card .primary-button').disabled).toBe(true);

        pending.next([]);
        pending.complete();
        fixture.detectChanges();
        expect(host.querySelector('.vehicle-link')?.getAttribute('href')).toBe('/customer-portal/vehicles');
        expect(host.querySelector('#vehicle')).toBeNull();
    });

    it('reports a vehicle lookup failure and leaves the information step available to exit', () => {
        fixture.destroy();
        vehicleApi.getMyVehicles.mockReturnValue(throwError(() => new Error('offline')));
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();
        button('.time:not(:disabled)').click();
        fixture.detectChanges();
        button('.booking-grid .primary-button').click();
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('[role="alert"]')?.textContent).toContain('Your saved vehicles could not be loaded');

        button('.information-card + .summary-card .secondary-button').click();
        fixture.detectChanges();
        expect(host.querySelector('#times-title')).not.toBeNull();
        expect(host.querySelector('.time[aria-pressed="true"]')).not.toBeNull();
    });

    it('keeps the selected vehicle when returning from review', () => {
        selectVehicleAndOpenReview();
        button('.review-card .secondary-button').click();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector<HTMLSelectElement>('#vehicle')?.value).toBe(vehicles[0].vehicleId);
        expect(host.querySelector('.summary-card')?.textContent).toContain('Daily car');
    });

    it('prevents a duplicate submission while booking and lets the customer retry a server error', () => {
        const pending = new Subject<{ startsAt: string }>();
        api.createAppointment.mockReturnValueOnce(pending);
        selectVehicleAndOpenReview();
        const confirm = button('.review-card .primary-button');
        confirm.click();
        fixture.detectChanges();

        expect(confirm.disabled).toBe(true);
        expect(confirm.textContent).toContain('Booking');
        confirm.dispatchEvent(new MouseEvent('click'));
        expect(api.createAppointment).toHaveBeenCalledOnce();

        pending.error(new HttpErrorResponse({ status: 500 }));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Your appointment could not be booked');
        expect(confirm.disabled).toBe(false);
        confirm.click();
        fixture.detectChanges();
        expect(api.createAppointment).toHaveBeenCalledTimes(2);
        expect(fixture.nativeElement.querySelector('#confirmation-title')).not.toBeNull();
    });

    it('ignores a late error from an earlier date request', () => {
        const stale = new Subject<AvailabilityResponse>();
        api.getAvailability.mockReturnValueOnce(stale);
        const host = fixture.nativeElement as HTMLElement;
        const select = host.querySelector<HTMLSelectElement>('#service')!;
        select.value = services[1].id;
        select.dispatchEvent(new Event('change'));
        button('[aria-label="Next month"]').click();
        stale.error(new Error('offline'));
        fixture.detectChanges();

        expect(host.querySelector('[role="alert"]')).toBeNull();
        expect(host.querySelectorAll('.time')).toHaveLength(2);
    });


    it('shows the standard duration and hides inclusions when the service has no estimate range or included tasks', () => {
        fixture.destroy();
        api.getServices.mockReturnValue(of([{
            ...services[0], maxDuration: null, minDuration: null, durationMinutes: 25, inclusions: [],
        }]));
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.summary-card')?.textContent).toContain('25 min');
        expect(host.querySelector('.service-details ul')).toBeNull();
    });

    it('clears the selected service and times when the service selection becomes invalid', () => {
        const host = fixture.nativeElement as HTMLElement;
        const select = host.querySelector<HTMLSelectElement>('#service')!;
        const requests = api.getAvailability.mock.calls.length;
        select.selectedIndex = -1;
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        expect(api.getAvailability).toHaveBeenCalledTimes(requests);
        expect(host.querySelector('.service-details')).toBeNull();
        expect(host.querySelector('.summary-details')).toBeNull();
        expect(host.querySelector('.time')).toBeNull();
        expect(button('.booking-grid .primary-button').disabled).toBe(true);
    });

    it('rejects an unavailable slot even when a click reaches its event handler', () => {
        button('.time:disabled').dispatchEvent(new MouseEvent('click'));
        fixture.detectChanges();
        expect(button('.booking-grid .primary-button').disabled).toBe(true);

        button('.booking-grid .primary-button').dispatchEvent(new MouseEvent('click'));
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
            .toContain('Choose an available time to continue');
    });

    it('explains why confirmation cannot continue after a conflict clears the selected slot', () => {
        api.createAppointment.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
        selectVehicleAndOpenReview();
        const confirm = button('.review-card .primary-button');
        confirm.click();
        fixture.detectChanges();
        expect(confirm.disabled).toBe(true);
        confirm.dispatchEvent(new MouseEvent('click'));
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.review-card')?.textContent)
            .toContain('Choose a service, vehicle, and available time to continue');
        expect(api.createAppointment).toHaveBeenCalledOnce();
        button('.review-card .secondary-button').click();
        fixture.detectChanges();
        expect(host.querySelector('.information-card')?.textContent).toContain('Vehicle information');
        expect(host.querySelector('.summary-card')?.textContent).not.toContain('09:00');
    });

    it('renders the booking details safely when previously selected values are unavailable', () => {
        selectVehicleAndOpenReview();
        const component = fixture.componentInstance;
        const host = fixture.nativeElement as HTMLElement;

        component['selectedServiceId'].set(null);
        component['vehicles'].set([]);
        fixture.detectChanges();
        expect(host.querySelector('.review-details dd')?.textContent?.trim()).toBe('');
        expect(host.querySelector('.review-details .summary-row:last-child dd')?.textContent).not.toContain('Daily car');

        button('.review-card .secondary-button').click();
        fixture.detectChanges();
        expect(host.querySelector('.summary-details dd')?.textContent?.trim()).toBe('');
    });

    it('keeps the confirmation status visible if selections are cleared after booking', () => {
        selectVehicleAndOpenReview();
        button('.review-card .primary-button').click();
        fixture.detectChanges();

        const component = fixture.componentInstance;
        component['selectedServiceId'].set(null);
        component['selectedVehicleId'].set('');
        component['selectedSlot'].set(null);
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('[role="status"]')?.textContent).toContain('Appointment confirmed');
        expect(host.querySelector('.review-details dd')?.textContent?.trim()).toBe('');
        expect(api.createAppointment).toHaveBeenCalledOnce();
    });

});

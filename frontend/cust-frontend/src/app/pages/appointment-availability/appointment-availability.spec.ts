import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AppointmentAvailabilityService,
    AvailabilityResponse,
    AvailabilitySlot,
    ServiceOption
} from './appointment-availability.service';
import { AppointmentAvailabilityPage } from './appointment-availability';

describe('AppointmentAvailabilityPage', () => {
    const services: ServiceOption[] = [
        {
            id: 'a1000000-0000-4000-8000-000000000001',
            name: 'Exterior wash',
            durationMinutes: 30,
            minDuration: 20,
            maxDuration: 30
        },
        {
            id: 'a1000000-0000-4000-8000-000000000002',
            name: 'Interior cleaning',
            durationMinutes: 45
        }
    ];
    const slots: AvailabilitySlot[] = [
        {
            startsAt: '2030-05-14T09:00:00',
            endsAt: '2030-05-14T09:30:00',
            available: true,
            availableCapacity: 1
        },
        {
            startsAt: '2030-05-14T09:30:00',
            endsAt: '2030-05-14T10:00:00',
            available: false,
            availableCapacity: 0
        }
    ];
    let api: {
        getServices: ReturnType<typeof vi.fn>;
        getAvailability: ReturnType<typeof vi.fn>;
    };
    let fixture: ComponentFixture<AppointmentAvailabilityPage>;

    beforeEach(async () => {
        api = {
            getServices: vi.fn(() => of(services)),
            getAvailability: vi.fn((serviceId: string, date: string) =>
                of({
                    serviceId,
                    date,
                    durationMinutes:
                        services.find((service) => service.id === serviceId)?.durationMinutes ?? 30,
                    slots
                } satisfies AvailabilityResponse)
            )
        };
        await TestBed.configureTestingModule({
            imports: [AppointmentAvailabilityPage],
            providers: [
                provideRouter([]),
                { provide: AppointmentAvailabilityService, useValue: api }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(AppointmentAvailabilityPage);
        fixture.detectChanges();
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

        expect(timeButtons).toHaveLength(2);
        expect(timeButtons[0].disabled).toBe(false);
        expect(timeButtons[1].disabled).toBe(true);
    });

    it('refreshes availability when the selected service changes', () => {
        const initialDate = api.getAvailability.mock.calls[0][1] as string;
        const serviceSelect = (fixture.nativeElement as HTMLElement).querySelector(
            '#service'
        ) as HTMLSelectElement;
        serviceSelect!.value = 'a1000000-0000-4000-8000-000000000002';
        serviceSelect!.dispatchEvent(new Event('change'));

        expect(api.getAvailability).toHaveBeenLastCalledWith(
            'a1000000-0000-4000-8000-000000000002',
            initialDate
        );
    });

    it('refreshes availability when the selected date changes', () => {
        const initialDate = api.getAvailability.mock.calls[0][1] as string;
        (fixture.nativeElement as HTMLElement)
            .querySelector<HTMLButtonElement>('[aria-label="Next month"]')!
            .click();
        const [, refreshedDate] = api.getAvailability.mock.calls.at(-1) as [string, string];

        expect(refreshedDate).not.toBe(initialDate);
    });

    it('clears the previously selected slot when another day in the same month is selected', () => {
        const host = fixture.nativeElement as HTMLElement;
        host.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();
        const date = api.getAvailability.mock.calls.at(-1)![1] as string;
        const [year, month, day] = date.split('-').map(Number);
        const nextDay = new Date(year, month - 1, day + 1);
        const nextDayText = `${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`;

        host.querySelector<HTMLButtonElement>('.time:not(:disabled)')!.click();
        fixture.detectChanges();
        expect(host.querySelector<HTMLButtonElement>('.continue-button')!.disabled).toBe(false);

        host.querySelector<HTMLButtonElement>(`[aria-label="${nextDayText}"]`)!.click();
        fixture.detectChanges();

        expect(api.getAvailability.mock.calls.at(-1)![1]).toBe(nextDayText);
        expect(host.querySelector<HTMLButtonElement>('.continue-button')!.disabled).toBe(true);
    });

    it('does not let a slower previous request overwrite the latest slots', () => {
        const oldResponse = new Subject<AvailabilityResponse>();
        const latestResponse = new Subject<AvailabilityResponse>();
        api.getAvailability.mockReset();
        api.getAvailability.mockReturnValueOnce(oldResponse).mockReturnValueOnce(latestResponse);
        const host = fixture.nativeElement as HTMLElement;

        const serviceSelect = host.querySelector<HTMLSelectElement>('#service')!;
        serviceSelect.value = 'a1000000-0000-4000-8000-000000000002';
        serviceSelect.dispatchEvent(new Event('change'));
        host.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();

        latestResponse.next({
            serviceId: 'a1000000-0000-4000-8000-000000000002',
            date: '2030-06-01',
            durationMinutes: 45,
            slots: [
                {
                    startsAt: '2030-06-01T11:00:00',
                    endsAt: '2030-06-01T11:45:00',
                    available: true,
                    availableCapacity: 1
                }
            ]
        });
        fixture.detectChanges();
        oldResponse.next({
            serviceId: 'a1000000-0000-4000-8000-000000000002',
            date: '2030-05-14',
            durationMinutes: 45,
            slots: [
                {
                    startsAt: '2030-05-14T12:00:00',
                    endsAt: '2030-05-14T12:45:00',
                    available: true,
                    availableCapacity: 1
                }
            ]
        });
        fixture.detectChanges();

        expect(host.querySelectorAll('.time')).toHaveLength(1);
        expect(host.querySelector('.time')?.textContent?.trim()).toBe(
            new Date(2000, 0, 1, 11, 0).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
            })
        );
    });

    it('shows an availability request error instead of the empty result message', async () => {
        const { throwError } = await import('rxjs');
        api.getAvailability.mockReturnValue(throwError(() => new Error('offline')));
        const host = fixture.nativeElement as HTMLElement;
        const serviceSelect = host.querySelector<HTMLSelectElement>('#service')!;
        serviceSelect.value = 'a1000000-0000-4000-8000-000000000002';
        serviceSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        expect(host.querySelector('[role="alert"]')?.textContent).toContain(
            'Availability could not be loaded'
        );
        expect(host.querySelector('.empty-times')).toBeNull();
    });

    it('allows selecting an available slot and keeps continue disabled until selection', () => {
        const host = fixture.nativeElement as HTMLElement;
        const continueButton = host.querySelector<HTMLButtonElement>('.continue-button');
        const availableSlot = host.querySelector<HTMLButtonElement>('.time:not(:disabled)');

        expect(continueButton!.disabled).toBe(true);
        availableSlot!.click();
        fixture.detectChanges();

        expect(continueButton!.disabled).toBe(false);
    });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyAppointments } from '../../app/pages/my-appointments/my-appointments';
import { CustomerAppointmentService } from '../../app/pages/my-appointments/appointment.service';
import { CustomerAppointment } from '../../app/pages/my-appointments/appointment.model';

describe('MyAppointments', () => {
    let fixture: ComponentFixture<MyAppointments>;
    const api = {
        getMyAppointments: vi.fn(),
        getReschedulingAvailability: vi.fn(),
        rescheduleAppointment: vi.fn(),
    };
    function localDate(offset: number, time: string): string {
        const date = new Date();
        date.setDate(date.getDate() + offset);
        const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')].join('-');
        return `${day}T${time}:00`;
    }

    const makeAppointment = (id: number, startsAt: string): CustomerAppointment => ({
        id,
        startsAt,
        endsAt: startsAt.replace(/T(\d{2}):(\d{2}):00$/, (_match, hour: string, minute: string) => {
            const totalMinutes = Number(hour) * 60 + Number(minute) + 30;
            return `T${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}:00`;
        }),
        status: 'CONFIRMED',
        serviceName: 'Lavage extérieur',
        serviceNameEnglish: 'Exterior wash',
        vehicleLabel: 'Customer Civic',
        vehicleType: 'CAR',
    });

    beforeEach(async () => {
        localStorage.setItem('hinkle.language', 'en');
        vi.resetAllMocks();
        api.getMyAppointments.mockReturnValue(of([
            makeAppointment(1, localDate(-1, '09:00')),
            makeAppointment(2, localDate(0, '10:00')),
            makeAppointment(3, localDate(2, '11:00')),
        ]));

        await TestBed.configureTestingModule({
            imports: [MyAppointments],
            providers: [provideRouter([]), { provide: CustomerAppointmentService, useValue: api }],
        }).compileComponents();

        fixture = TestBed.createComponent(MyAppointments);
        fixture.detectChanges();
    });

    it('groups persisted appointments by date and allows eligible appointments to be rescheduled', () => {
        const host = fixture.nativeElement as HTMLElement;
        const sections = [...host.querySelectorAll('.appointment-section')];

        expect(host.querySelector('h1')?.textContent?.trim()).toBe('My appointments');
        expect(sections.map(section => section.querySelector('h2')?.textContent?.trim()))
            .toEqual(['Today', 'Upcoming', 'Past']);
        expect(sections.map(section => section.querySelectorAll('.appointment-card').length))
            .toEqual([1, 1, 1]);
        expect(host.textContent).toContain('Exterior wash');
        expect(host.textContent).toContain('Customer Civic');
        const upcomingSection = sections[1];
        const pastSection = sections[2];

        const rescheduleButton = upcomingSection.querySelector<HTMLButtonElement>(
            '.reschedule-button'
        );

        expect(rescheduleButton).not.toBeNull();
        expect(rescheduleButton?.textContent?.trim()).toBe('Reschedule');
        expect(rescheduleButton?.disabled).toBe(false);

        expect(pastSection.querySelector('.reschedule-button')).toBeNull();
        expect(api.getMyAppointments).toHaveBeenCalledOnce();
    });

    it('shows an empty state in each date section when the customer has no bookings', () => {
        api.getMyAppointments.mockReturnValueOnce(of([]));
        fixture.componentInstance.loadAppointments();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelectorAll('.empty-message').length).toBe(3);
        expect(fixture.nativeElement.querySelectorAll('.appointment-card').length).toBe(0);
    });

    it('offers only available replacement times and excludes the original start', () => {
        const component = fixture.componentInstance;
        const original = makeAppointment(3, localDate(2, '11:00'));
        const replacement = makeAppointment(3, localDate(2, '11:05'));
        const occupied = makeAppointment(3, localDate(2, '11:10'));
        const response = new Subject<{
            slots: Array<{ startsAt: string; endsAt: string; available: boolean; availableCapacity: number }>;
        }>();
        api.getReschedulingAvailability.mockReturnValue(response);

        component.openRescheduleModal(original);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Loading available times');
        expect(component.canConfirmRescheduling()).toBe(false);
        expect(api.getReschedulingAvailability).toHaveBeenCalledWith(3, original.startsAt.slice(0, 10));

        response.next({
            slots: [
                { startsAt: original.startsAt, endsAt: original.endsAt, available: true, availableCapacity: 1 },
                { startsAt: replacement.startsAt, endsAt: replacement.endsAt, available: true, availableCapacity: 1 },
                { startsAt: occupied.startsAt, endsAt: occupied.endsAt, available: false, availableCapacity: 0 },
            ],
        });
        response.complete();
        fixture.detectChanges();

        const options = fixture.nativeElement.querySelectorAll('.time-wheel-option');
        expect(options.length).toBe(1);
        expect(options[0].getAttribute('aria-pressed')).toBe('true');
        expect(component.selectedSlot()?.startsAt).toBe(replacement.startsAt);
        expect(component.canConfirmRescheduling()).toBe(true);
    });

    it('refreshes availability after a conflict and preserves the original booking', () => {
        const component = fixture.componentInstance;
        const original = makeAppointment(3, localDate(2, '11:00'));
        const replacement = makeAppointment(3, localDate(2, '11:05'));
        const slot = {
            startsAt: replacement.startsAt, endsAt: replacement.endsAt, available: true, availableCapacity: 1,
        };
        api.getReschedulingAvailability
            .mockReturnValueOnce(of({ slots: [slot] }))
            .mockReturnValueOnce(of({ slots: [{ ...slot, available: false, availableCapacity: 0 }] }));
        api.rescheduleAppointment.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));

        component.openRescheduleModal(original);
        component.confirmRescheduling();
        fixture.detectChanges();

        expect(api.rescheduleAppointment).toHaveBeenCalledWith(3, { startsAt: replacement.startsAt });
        expect(api.getReschedulingAvailability).toHaveBeenCalledTimes(2);
        expect(component.appointments().find(appointment => appointment.id === 3)).toEqual(original);
        expect(component.isRescheduleModalOpen()).toBe(true);
        expect(component.canConfirmRescheduling()).toBe(false);
        expect(fixture.nativeElement.textContent).toContain('replacement time is no longer available');
    });

    it('guides a customer with no profile to complete it instead of offering a retry', () => {
        api.getMyAppointments.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
        fixture.componentInstance.loadAppointments();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Customer profile required');
        expect(fixture.nativeElement.textContent).toContain('Complete it in My vehicles');
        expect(fixture.nativeElement.querySelector('a[routerLink="/customer-portal/vehicles"]')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.error-panel button')).toBeNull();
    });
});

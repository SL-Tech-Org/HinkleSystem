import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MyAppointments } from '../../app/pages/my-appointments/my-appointments';
import { CustomerAppointmentService } from '../../app/pages/my-appointments/appointment.service';
import { CustomerAppointment } from '../../app/pages/my-appointments/appointment.model';

describe('MyAppointments', () => {
    let fixture: ComponentFixture<MyAppointments>;
    const api = {
        getMyAppointments: vi.fn(),
        getReschedulingAvailability: vi.fn(),
        rescheduleAppointment: vi.fn(),
        cancelAppointment: vi.fn(),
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

    function replacementSlot(offset: number, time: string) {
        const { startsAt, endsAt } = makeAppointment(3, localDate(offset, time));
        return { startsAt, endsAt, available: true, availableCapacity: 1 };
    }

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

    afterEach(() => vi.restoreAllMocks());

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

    it('displays completed appointment statuses for customers', () => {
        const completed = makeAppointment(4, localDate(0, '12:00'));
        completed.status = 'COMPLETED';
        api.getMyAppointments.mockReturnValueOnce(of([completed]));
        fixture.componentInstance.loadAppointments();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('.status')?.textContent?.trim()).toBe('Completed');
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

    it('updates the booking after confirmation and reloads the saved appointments', () => {
        const component = fixture.componentInstance;
        const host = fixture.nativeElement as HTMLElement;
        const original = makeAppointment(3, localDate(2, '11:00'));
        const unrelated = makeAppointment(2, localDate(0, '10:00'));
        const slot = replacementSlot(3, '09:30');
        const saved = { ...original, startsAt: slot.startsAt, endsAt: slot.endsAt };
        const confirmation = new Subject<CustomerAppointment>();
        const refreshedAppointments = new Subject<CustomerAppointment[]>();
        api.getReschedulingAvailability.mockReturnValue(of({ slots: [slot] }));
        api.rescheduleAppointment.mockReturnValue(confirmation);
        api.getMyAppointments.mockReturnValueOnce(refreshedAppointments);

        host.querySelector<HTMLButtonElement>('#upcoming-heading ~ .appointment-list .reschedule-button')!.click();
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.confirm-reschedule')!.click();
        fixture.detectChanges();

        expect(api.rescheduleAppointment).toHaveBeenCalledWith(3, { startsAt: slot.startsAt });
        expect(host.querySelector<HTMLButtonElement>('.confirm-reschedule')!.disabled).toBe(true);
        component.closeRescheduleModal();
        expect(component.isRescheduleModalOpen()).toBe(true);

        confirmation.next(saved);
        confirmation.complete();
        fixture.detectChanges();

        expect(component.appointments()).toContainEqual(saved);
        expect(component.appointments()).toContainEqual(unrelated);
        expect(host.querySelector('[role="dialog"]')).toBeNull();
        expect(host.querySelector('.success-panel')?.textContent).toContain('successfully rescheduled');
        expect(api.getMyAppointments).toHaveBeenCalledTimes(2);

        refreshedAppointments.next([saved, unrelated]);
        refreshedAppointments.complete();
        fixture.detectChanges();
        expect(component.upcomingAppointments()).toEqual([saved]);
        host.querySelector<HTMLButtonElement>('.dismiss-message')!.click();
        fixture.detectChanges();
        expect(host.querySelector('.success-panel')).toBeNull();
    });

    it('ignores stale availability after the customer changes the replacement date', () => {
        const component = fixture.componentInstance;
        const original = makeAppointment(3, localDate(2, '11:00'));
        const firstSlot = replacementSlot(2, '09:00');
        const secondSlot = replacementSlot(3, '10:00');
        const first = new Subject<{ slots: Array<typeof firstSlot> }>();
        const second = new Subject<{ slots: Array<typeof secondSlot> }>();
        api.getReschedulingAvailability.mockReturnValueOnce(first).mockReturnValueOnce(second);

        component.openRescheduleModal(original);
        component.onRescheduleDateChange(secondSlot.startsAt.slice(0, 10));
        first.next({ slots: [firstSlot] });

        expect(component.availableSlots()).toEqual([]);
        expect(component.availabilityLoading()).toBe(true);
        expect(api.getReschedulingAvailability).toHaveBeenLastCalledWith(3, secondSlot.startsAt.slice(0, 10));

        second.next({ slots: [secondSlot] });
        expect(component.selectedSlot()).toEqual(secondSlot);
        component.closeRescheduleModal();
        expect(component.selectedDate()).toBe('');
        expect(component.selectedSlot()).toBeNull();
        expect(component.availableSlots()).toEqual([]);
        first.complete();
        second.complete();
    });

    it('clears the selection for a blank or past date without requesting new availability', () => {
        const component = fixture.componentInstance;
        const original = makeAppointment(3, localDate(2, '11:00'));
        api.getReschedulingAvailability.mockReturnValue(of({ slots: [replacementSlot(2, '09:00')] }));
        component.openRescheduleModal(original);

        component.onRescheduleDateChange('');
        expect(component.selectedSlot()).toBeNull();
        expect(component.reschedulingError()).toBe('');

        component.onRescheduleDateChange(localDate(-2, '09:00').slice(0, 10));
        component.confirmRescheduling();
        expect(component.reschedulingError()).toBe('Please select a date that is not in the past.');
        expect(component.canConfirmRescheduling()).toBe(false);
        expect(api.getReschedulingAvailability).toHaveBeenCalledOnce();
        expect(api.rescheduleAppointment).not.toHaveBeenCalled();
    });

    it('uses Toronto time for the 24-hour cutoff and keeps cancelled bookings ineligible', () => {
        vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-07-15T15:00:00Z'));
        const component = fixture.componentInstance;
        const withinNotice = makeAppointment(3, '2030-07-16T10:59:59');
        const atCutoff = { ...makeAppointment(4, '2030-07-16T11:00:00'), status: 'PENDING' };
        const cancelled = { ...atCutoff, status: 'CANCELLED' };

        expect(component.canReschedule(atCutoff)).toBe(true);
        expect(component.reschedulingRestriction(atCutoff)).toBe('');
        expect(component.reschedulingRestriction(withinNotice)).toContain('24 hours');
        expect(component.reschedulingRestriction(cancelled)).toBe('Cancelled appointments cannot be rescheduled.');
        expect(component.reschedulingRestriction(makeAppointment(5, '2030-07-14T11:00:00')))
            .toBe('Past appointments cannot be rescheduled.');
        expect(component.reschedulingRestriction({ ...atCutoff, status: 'COMPLETED' }))
            .toBe('This appointment cannot be rescheduled.');
        component.openRescheduleModal(withinNotice);
        component.openRescheduleModal(cancelled);
        expect(api.getReschedulingAvailability).not.toHaveBeenCalled();
    });

    it('rechecks the notice period when the customer confirms a replacement', () => {
        const component = fixture.componentInstance;
        const original = makeAppointment(3, localDate(2, '11:00'));
        api.getReschedulingAvailability.mockReturnValue(of({ slots: [replacementSlot(3, '09:00')] }));
        component.openRescheduleModal(original);
        const tenHoursBeforeOriginal = Date.parse(`${original.startsAt}Z`) - 10 * 60 * 60 * 1000;
        vi.spyOn(Date, 'now').mockReturnValue(tenHoursBeforeOriginal);

        component.confirmRescheduling();

        expect(api.rescheduleAppointment).not.toHaveBeenCalled();
        expect(component.isRescheduleModalOpen()).toBe(true);
        expect(component.reschedulingError()).toContain('24 hours');
    });

    it('lets the customer retry the same time after a temporary confirmation failure', () => {
        const component = fixture.componentInstance;
        const original = makeAppointment(3, localDate(2, '11:00'));
        const slot = replacementSlot(2, '09:00');
        api.getReschedulingAvailability.mockReturnValue(of({ slots: [slot] }));
        api.rescheduleAppointment.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
        component.openRescheduleModal(original);

        component.confirmRescheduling();

        expect(component.isRescheduleModalOpen()).toBe(true);
        expect(component.selectedSlot()).toEqual(slot);
        expect(component.canConfirmRescheduling()).toBe(true);
        expect(component.appointments()).toContainEqual(original);
        expect(api.getReschedulingAvailability).toHaveBeenCalledOnce();
        expect(component.reschedulingError()).toContain('Please try again.');
    });

    it('shows an empty state when a date has no replacement times', () => {
        const component = fixture.componentInstance;
        api.getReschedulingAvailability.mockReturnValue(of({ slots: [] }));
        component.openRescheduleModal(makeAppointment(3, localDate(2, '11:00')));
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('No available replacement times for this date.');
        expect(fixture.nativeElement.querySelector('.confirm-reschedule').disabled).toBe(true);
    });

    it.each([
        [400, 'Please select a valid replacement date and time.'],
        [401, 'Your session has expired. Please sign in again.'],
        [403, 'You are not authorized to reschedule this appointment.'],
        [404, 'This appointment could not be found.'],
        [503, 'Your appointment could not be rescheduled. Please try again.'],
    ])('explains availability failure %i and keeps confirmation disabled', (status, message) => {
        const component = fixture.componentInstance;
        api.getReschedulingAvailability.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));

        component.openRescheduleModal(makeAppointment(3, localDate(2, '11:00')));
        fixture.detectChanges();

        expect(component.reschedulingError()).toBe(message);
        expect(component.availabilityLoading()).toBe(false);
        expect(fixture.nativeElement.querySelector('.confirm-reschedule').disabled).toBe(true);
    });

    it('selects the replacement time through both scrolling and clicking the time wheel', () => {
        const first = replacementSlot(2, '09:00');
        const second = replacementSlot(2, '09:30');
        api.getReschedulingAvailability.mockReturnValue(of({ slots: [first, second] }));
        const component = fixture.componentInstance;
        component.openRescheduleModal(makeAppointment(3, localDate(2, '11:00')));
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        const wheel = host.querySelector<HTMLElement>('.time-wheel-options')!;
        const options = wheel.querySelectorAll<HTMLButtonElement>('.time-wheel-option');
        Object.defineProperty(options[0], 'offsetHeight', { value: 40 });
        const scrollTo = vi.fn();
        Object.defineProperty(wheel, 'scrollTo', { value: scrollTo });
        wheel.scrollTop = 40;
        wheel.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();
        expect(options[1].getAttribute('aria-pressed')).toBe('true');
        expect(component.selectedSlot()).toEqual(second);

        options[0].click();
        fixture.detectChanges();
        expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
        expect(options[0].getAttribute('aria-pressed')).toBe('true');
        expect(component.selectedSlot()).toEqual(first);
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


describe('appointment cancellation', () => {
    it('opens the cancellation modal for an eligible future appointment', () => {
        const component = fixture.componentInstance;
        const appointment = makeAppointment(10, localDate(2, '11:00'));

        component.openCancellationModal(appointment);
        fixture.detectChanges();

        expect(component.selectedCancellationAppointment()).toEqual(appointment);
        expect(component.cancellationTooLate()).toBe(false);
        expect(fixture.nativeElement.querySelector('.cancellation-modal')).not.toBeNull();
    });

    it('does not open the cancellation modal for a past appointment', () => {
        const component = fixture.componentInstance;
        const appointment = makeAppointment(10, localDate(-1, '09:00'));

        component.openCancellationModal(appointment);

        expect(component.selectedCancellationAppointment()).toBeNull();
    });

    it('requires cancellation by phone within 24 hours', () => {
        vi.spyOn(Date, 'now').mockReturnValue(
            new Date(2030, 6, 15, 9, 0, 0).getTime()
        );

        const component = fixture.componentInstance;
        const appointment = makeAppointment(10, '2030-07-15T20:00:00');

        component.openCancellationModal(appointment);
        fixture.detectChanges();

        expect(component.cancellationTooLate()).toBe(true);
        expect(fixture.nativeElement.textContent).toContain(
            'Online cancellation is unavailable less than 24 hours'
        );
        expect(fixture.nativeElement.querySelector('.confirm-cancellation')).toBeNull();
    });

    it('does not allow cancellation of an already cancelled appointment', () => {
        const component = fixture.componentInstance;
        const appointment = {
            ...makeAppointment(10, localDate(2, '11:00')),
            status: 'CANCELLED',
        };

        component.openCancellationModal(appointment);

        expect(component.selectedCancellationAppointment()).toBeNull();
    });

    it('returns the selected predefined cancellation reason', () => {
        const component = fixture.componentInstance;

        component.selectCancellationReason('I can no longer make it.');

        expect(component.getCancellationReason()).toBe('I can no longer make it.');
    });

    it('trims a custom cancellation reason', () => {
        const component = fixture.componentInstance;

        component.selectCancellationReason('Other');
        component.otherCancellationReason.set('  Personal reasons  ');

        expect(component.getCancellationReason()).toBe('Personal reasons');
    });

    it('clears the custom reason when another reason is selected', () => {
        const component = fixture.componentInstance;

        component.selectCancellationReason('Other');
        component.otherCancellationReason.set('Personal reasons');

        component.selectCancellationReason('I can no longer make it.');

        expect(component.otherCancellationReason()).toBe('');
        expect(component.getCancellationReason()).toBe('I can no longer make it.');
    });

    it('does not submit cancellation without an appointment or reason', () => {
        const component = fixture.componentInstance;

        component.confirmCancellation();

        expect(api.cancelAppointment).not.toHaveBeenCalled();

        component.openCancellationModal(
            makeAppointment(10, localDate(2, '11:00'))
        );

        component.confirmCancellation();

        expect(api.cancelAppointment).not.toHaveBeenCalled();
    });

    it('cancels the appointment successfully and reloads appointments', () => {
        const component = fixture.componentInstance;
        const appointment = makeAppointment(10, localDate(2, '11:00'));

        api.cancelAppointment.mockReturnValue(of({}));

        component.openCancellationModal(appointment);
        component.selectCancellationReason('I can no longer make it.');
        component.confirmCancellation();
        fixture.detectChanges();

        expect(api.cancelAppointment).toHaveBeenCalledWith(
            appointment.id,
            'I can no longer make it.'
        );
        expect(component.cancellationSubmitting()).toBe(false);
        expect(component.selectedCancellationAppointment()).toBeNull();
        expect(component.cancellationSuccess()).toBe(
            'Your appointment has been cancelled.'
        );
        expect(api.getMyAppointments).toHaveBeenCalledTimes(2);
    });

    it.each([
        [403, 'You are not authorized to cancel this appointment.'],
        [409, 'This appointment can no longer be cancelled online.'],
        [500, 'Could not cancel the appointment. Please try again.'],
    ])('displays the correct error when cancellation fails with status %i',
        (status, expectedMessage) => {
            const component = fixture.componentInstance;
            const appointment = makeAppointment(10, localDate(2, '11:00'));

            api.cancelAppointment.mockReturnValue(
                throwError(() => new HttpErrorResponse({ status }))
            );

            component.openCancellationModal(appointment);
            component.selectCancellationReason('I can no longer make it.');
            component.confirmCancellation();
            fixture.detectChanges();

            expect(component.cancellationSubmitting()).toBe(false);
            expect(component.cancellationError()).toBe(expectedMessage);
            expect(component.selectedCancellationAppointment()).toEqual(appointment);
        }
    );

    it('closes the cancellation modal and resets its selected reason', () => {
        const component = fixture.componentInstance;

        component.openCancellationModal(
            makeAppointment(10, localDate(2, '11:00'))
        );
        component.selectCancellationReason('Other');
        component.otherCancellationReason.set('Personal reasons');

        component.closeCancellationModal();

        expect(component.selectedCancellationAppointment()).toBeNull();
        expect(component.cancellationReason()).toBe('');
        expect(component.otherCancellationReason()).toBe('');
    });
});
it('uses Toronto time for the cancellation cutoff', () => {
// 11:00 a.m. in Toronto during July
vi.spyOn(Date, 'now').mockReturnValue(
Date.parse('2030-07-15T15:00:00Z')
);

const component = fixture.componentInstance;

component.openCancellationModal(
    makeAppointment(10, '2030-07-16T10:59:59')
);
expect(component.cancellationTooLate()).toBe(true);

component.openCancellationModal(
    makeAppointment(11, '2030-07-16T11:00:00')
);
expect(component.cancellationTooLate()).toBe(false);
});
});


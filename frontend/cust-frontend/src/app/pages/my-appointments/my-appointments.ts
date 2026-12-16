import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PublicFooter, PublicNavbar, LanguageService } from 'shared';
import { CustomerAppointment } from './appointment.model';
import { CustomerAppointmentService } from './appointment.service';
import { Subscription } from 'rxjs';
import type { AvailabilitySlot } from '../appointment-availability/appointment-availability.service';

@Component({
    selector: 'app-my-appointments',
    imports: [PublicNavbar, PublicFooter, NgTemplateOutlet, RouterLink],
    templateUrl: './my-appointments.html',
    styleUrl: './my-appointments.css',
})
export class MyAppointments {
    readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    private readonly api = inject(CustomerAppointmentService);
    private readonly destroyRef = inject(DestroyRef);

    readonly appointments = signal<CustomerAppointment[]>([]);
    readonly loading = signal(true);
    readonly error = signal('');
    readonly profileMissing = signal(false);
    private readonly today = this.localDateKey(new Date());


    readonly selectedCancellationAppointment = signal<CustomerAppointment | null>(null);
    readonly cancellationReason = signal('');
    readonly otherCancellationReason = signal('');
    readonly cancellationTooLate = signal(false);

    readonly cancellationReasons = [
        'I can no longer make it.',
        'I need to change my plans.',
        'I booked by mistake.',
        'Other',
    ];
    readonly cancellationSubmitting = signal(false);
    readonly cancellationError = signal('');
    readonly cancellationSuccess = signal('');
    private static readonly RESCHEDULING_NOTICE_MS = 24 * 60 * 60 * 1000;
    private static readonly BUSINESS_TIME_ZONE = 'America/Toronto';

    readonly selectedAppointment = signal<CustomerAppointment | null>(null);
    readonly selectedDate = signal('');
    readonly selectedSlot = signal<AvailabilitySlot | null>(null);

    readonly replacementSlots = signal<AvailabilitySlot[]>([]);
    readonly availabilityLoading = signal(false);
    readonly rescheduling = signal(false);
    readonly reschedulingError = signal('');
    readonly successMessage = signal('');

    private availabilityRequest?: Subscription;

    readonly isRescheduleModalOpen = computed(() =>
        this.selectedAppointment() !== null
    );

    readonly availableSlots = computed(() =>
        this.replacementSlots().filter(slot => slot.available)
    );

    readonly canConfirmRescheduling = computed(() =>
        this.selectedAppointment() !== null
        && this.selectedSlot() !== null
        && !this.availabilityLoading()
        && !this.rescheduling()
    );

    readonly todaysAppointments = computed(() =>
        this.appointments().filter(item => this.dateKey(item.startsAt) === this.today)
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
    readonly upcomingAppointments = computed(() =>
        this.appointments().filter(item => this.dateKey(item.startsAt) > this.today)
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
    readonly pastAppointments = computed(() =>
        this.appointments().filter(item => this.dateKey(item.startsAt) < this.today)
            .sort((a, b) => b.startsAt.localeCompare(a.startsAt)));

    constructor() {
        this.loadAppointments();
    }

    loadAppointments(): void {
        this.loading.set(true);
        this.error.set('');
        this.api.getMyAppointments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: items => {
                this.appointments.set(items);
                this.profileMissing.set(false);
                this.loading.set(false);
            },
            error: (failure: unknown) => {
                this.loading.set(false);
                if (failure instanceof HttpErrorResponse && failure.status === 404) {
                    this.appointments.set([]);
                    this.profileMissing.set(true);
                    this.error.set('Your customer profile is incomplete. Complete it in My vehicles, then return to My appointments.');
                } else {
                    this.error.set(this.errorMessage(failure));
                }
            },
        });
    }

    serviceName(appointment: CustomerAppointment): string {
        if (this.i18n.language() === 'en') {
            return appointment.serviceNameEnglish?.trim() || appointment.serviceName;
        }
        return this.i18n.frenchCatalogText(appointment.serviceName);
    }

    dateLabel(value: string): string {
        const date = this.parseLocalDateTime(value);
        return new Intl.DateTimeFormat(this.i18n.locale(), {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        }).format(date);
    }

    timeLabel(value: string): string {
        const date = this.parseLocalDateTime(value);
        return new Intl.DateTimeFormat(this.i18n.locale(), {
            hour: 'numeric', minute: '2-digit',
        }).format(date);
    }

    statusLabel(status: string): string {
        const labels: Record<string, string> = {
            CONFIRMED: 'Confirmed',
            COMPLETED: 'Completed',
            PENDING: 'Pending',
            CANCELLED: 'Cancelled',
        };
        return this.i18n.translate(labels[status] ?? status);
    }

    vehicleTypeLabel(type: string): string {
        const labels: Record<string, string> = {
            CAR: 'Car',
            SUV: 'SUV',
            TRUCK: 'Truck',
            PICKUP_TRUCK: 'Pickup truck',
        };
        return this.i18n.translate(labels[type] ?? type);
    }

    private dateKey(value: string): string {
        return value.slice(0, 10);
    }

    private localDateKey(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    private parseLocalDateTime(value: string): Date {
        const [datePart, timePart = '00:00:00'] = value.split('T');
        const [year, month, day] = datePart.split('-').map(Number);
        const [hour, minute, second = '0'] = timePart.split(':');
        return new Date(year, month - 1, day, Number(hour), Number(minute), Number.parseInt(second, 10));
    }

    private errorMessage(error: unknown): string {
        if (error instanceof HttpErrorResponse && error.status === 401) {
            return 'Your session has expired. Please sign in again.';
        }
        return 'Your appointments could not be loaded. Please try again.';
    }

    isFutureAppointment(appointment: CustomerAppointment): boolean {
        return this.appointmentTimestamp(appointment.startsAt) > Date.now()
            && appointment.status !== 'CANCELLED';
    }

    openCancellationModal(appointment: CustomerAppointment): void {
        if (!this.isFutureAppointment(appointment)) {
            return;
        }

        const appointmentTime = this.parseLocalDateTime(appointment.startsAt).getTime();
        const hoursRemaining = (appointmentTime - Date.now()) / (1000 * 60 * 60);
        const remainingMs =
            this.appointmentTimestamp(appointment.startsAt) - Date.now();

        this.cancellationTooLate.set(
            remainingMs < MyAppointments.RESCHEDULING_NOTICE_MS
        );


        this.cancellationTooLate.set(hoursRemaining < 24);
        this.cancellationReason.set('');
        this.otherCancellationReason.set('');
        this.selectedCancellationAppointment.set(appointment);
    }

    closeCancellationModal(): void {
        this.selectedCancellationAppointment.set(null);
        this.cancellationReason.set('');
        this.otherCancellationReason.set('');
    }

    selectCancellationReason(reason: string): void {
        this.cancellationReason.set(reason);
        if (reason !== 'Other') {
            this.otherCancellationReason.set('');
        }
    }

    getCancellationReason(): string {
        if (this.cancellationReason() === 'Other') {
            return this.otherCancellationReason().trim();
        }

        return this.cancellationReason();
    }

    confirmCancellation(): void {
        const appointment = this.selectedCancellationAppointment();
        const reason = this.getCancellationReason();

        if (!appointment || !reason) {
            return;
        }

        if (this.appointmentTimestamp(appointment.startsAt) - Date.now()
            < MyAppointments.RESCHEDULING_NOTICE_MS) {
            this.cancellationTooLate.set(true);
            return;
        }

        this.cancellationSubmitting.set(true);
        this.cancellationError.set('');
        this.cancellationSuccess.set('');

        this.api.cancelAppointment(appointment.id, reason)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.cancellationSubmitting.set(false);
                    this.cancellationSuccess.set('Your appointment has been cancelled.');

                    this.closeCancellationModal();
                    this.loadAppointments();
                },
                error: (failure: unknown) => {
                    this.cancellationSubmitting.set(false);

                    if (failure instanceof HttpErrorResponse) {
                        if (failure.status === 403) {
                            this.cancellationError.set('You are not authorized to cancel this appointment.');
                        } else if (failure.status === 409) {
                            this.cancellationError.set('This appointment can no longer be cancelled online.');
                        } else {
                            this.cancellationError.set('Could not cancel the appointment. Please try again.');
                        }
                    } else {
                        this.cancellationError.set('Could not cancel the appointment. Please try again.');
                    }
                },
            });
    }
    isUpcomingAppointment(appointment: CustomerAppointment): boolean {
        return this.appointmentTimestamp(appointment.startsAt) > Date.now();
    }

    canReschedule(appointment: CustomerAppointment): boolean {
        const eligibleStatus =
            appointment.status === 'CONFIRMED'
            || appointment.status === 'PENDING';

        const remainingTime =
            this.appointmentTimestamp(appointment.startsAt) - Date.now();

        return eligibleStatus
            && remainingTime >= MyAppointments.RESCHEDULING_NOTICE_MS;
    }

    reschedulingRestriction(appointment: CustomerAppointment): string {
        if (appointment.status === 'CANCELLED') {
            return 'Cancelled appointments cannot be rescheduled.';
        }

        if (!this.isUpcomingAppointment(appointment)) {
            return 'Past appointments cannot be rescheduled.';
        }

        if (appointment.status !== 'CONFIRMED'
            && appointment.status !== 'PENDING') {
            return 'This appointment cannot be rescheduled.';
        }

        if (!this.canReschedule(appointment)) {
            return 'Appointments must be rescheduled at least 24 hours in advance.';
        }

        return '';
    }

    private appointmentTimestamp(value: string): number {
        const localTime = Date.parse(`${value}Z`);

        if (!Number.isFinite(localTime)) {
            return Number.NaN;
        }

        let timestamp = localTime;

        for (let attempt = 0; attempt < 3; attempt++) {
            const parts = new Intl.DateTimeFormat('en-CA', {
                timeZone: MyAppointments.BUSINESS_TIME_ZONE,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
            }).formatToParts(new Date(timestamp));

            const part = (type: string): number =>
                Number(parts.find(item => item.type === type)?.value);

            const representedTime = Date.UTC(
                part('year'),
                part('month') - 1,
                part('day'),
                part('hour'),
                part('minute'),
                part('second'),
            );

            const difference =
                localTime - representedTime
                + ((timestamp % 1000) + 1000) % 1000;

            if (difference === 0) {
                break;
            }

            timestamp += difference;
        }

        return timestamp;
    }

    minimumReschedulingDate(): string {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: MyAppointments.BUSINESS_TIME_ZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date());

        const part = (type: string): string =>
            parts.find(item => item.type === type)?.value ?? '';

        return `${part('year')}-${part('month')}-${part('day')}`;
    }

    openRescheduleModal(appointment: CustomerAppointment): void {
        if (!this.canReschedule(appointment) || this.rescheduling()) {
            return;
        }

        this.availabilityRequest?.unsubscribe();

        this.successMessage.set('');
        this.reschedulingError.set('');
        this.selectedAppointment.set(appointment);
        this.selectedDate.set(this.dateKey(appointment.startsAt));
        this.selectedSlot.set(null);
        this.replacementSlots.set([]);

        this.loadReschedulingAvailability();
    }

    closeRescheduleModal(): void {
        if (this.rescheduling()) {
            return;
        }

        this.availabilityRequest?.unsubscribe();
        this.availabilityRequest = undefined;

        this.selectedAppointment.set(null);
        this.selectedDate.set('');
        this.selectedSlot.set(null);
        this.replacementSlots.set([]);
        this.availabilityLoading.set(false);
        this.reschedulingError.set('');
    }

    onRescheduleDateChange(date: string): void {
        if (this.rescheduling()) {
            return;
        }

        this.availabilityRequest?.unsubscribe();

        this.selectedDate.set(date);
        this.selectedSlot.set(null);
        this.replacementSlots.set([]);
        this.reschedulingError.set('');
        this.availabilityLoading.set(false);

        if (!date) {
            return;
        }

        if (date < this.minimumReschedulingDate()) {
            this.reschedulingError.set(
                'Please select a date that is not in the past.'
            );
            return;
        }

        this.loadReschedulingAvailability();
    }

    loadReschedulingAvailability(): void {
        const appointment = this.selectedAppointment();
        const date = this.selectedDate();

        if (!appointment || !date || this.rescheduling()) {
            return;
        }

        if (date < this.minimumReschedulingDate()) {
            this.reschedulingError.set(
                'Please select a date that is not in the past.'
            );
            return;
        }

        this.availabilityRequest?.unsubscribe();

        this.availabilityLoading.set(true);
        this.reschedulingError.set('');
        this.selectedSlot.set(null);
        this.replacementSlots.set([]);

        this.availabilityRequest = this.api
            .getReschedulingAvailability(appointment.id, date)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: response => {
                    this.replacementSlots.set(
                        response.slots.filter(slot =>
                            this.appointmentTimestamp(slot.startsAt)
                            !== this.appointmentTimestamp(appointment.startsAt)
                        )
                    );
                    this.availabilityLoading.set(false);
                    const firstAvailableSlot = this.availableSlots()[0];
                    if (firstAvailableSlot) {
                        this.selectReplacementSlot(firstAvailableSlot);
                    }
                },
                error: (failure: unknown) => {
                    this.availabilityLoading.set(false);
                    this.reschedulingError.set(
                        this.reschedulingErrorMessage(failure)
                    );
                },
            });
    }

    selectReplacementSlot(slot: AvailabilitySlot): void {
        if (this.rescheduling() || this.availabilityLoading()) {
            return;
        }

        const availableSlot = this.availableSlots().find(
            candidate => candidate.startsAt === slot.startsAt
        );

        if (!availableSlot) {
            return;
        }

        this.selectedSlot.set(availableSlot);
        this.reschedulingError.set('');
    }

    isSelectedSlot(slot: AvailabilitySlot): boolean {
        return this.selectedSlot()?.startsAt === slot.startsAt;
    }

    confirmRescheduling(): void {
        const appointment = this.selectedAppointment();
        const slot = this.selectedSlot();

        if (!appointment || !slot || !this.canConfirmRescheduling()) {
            return;
        }

        if (!this.canReschedule(appointment)) {
            this.reschedulingError.set(
                this.reschedulingRestriction(appointment)
            );
            return;
        }

        this.rescheduling.set(true);
        this.reschedulingError.set('');

        this.api.rescheduleAppointment(appointment.id, {
            startsAt: slot.startsAt,
        })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: confirmation => {
                    this.appointments.update(items =>
                        items.map(item =>
                            item.id === confirmation.id
                                ? {
                                    ...item,
                                    startsAt: confirmation.startsAt,
                                    endsAt: confirmation.endsAt,
                                    status: confirmation.status,
                                }
                                : item
                        )
                    );

                    this.rescheduling.set(false);
                    this.closeRescheduleModal();

                    this.successMessage.set(
                        'Your appointment has been successfully rescheduled.'
                    );

                    this.loadAppointments();
                },
                error: (failure: unknown) => {
                    this.rescheduling.set(false);

                    if (failure instanceof HttpErrorResponse
                        && failure.status === 409) {

                        this.selectedSlot.set(null);
                        this.replacementSlots.set([]);

                        this.loadReschedulingAvailability();
                    }

                    this.reschedulingError.set(
                        this.reschedulingErrorMessage(failure)
                    );
                },
            });
    }

    private reschedulingErrorMessage(error: unknown): string {
        if (error instanceof HttpErrorResponse) {
            switch (error.status) {
                case 400:
                    return 'Please select a valid replacement date and time.';

                case 401:
                    return 'Your session has expired. Please sign in again.';

                case 403:
                    return 'You are not authorized to reschedule this appointment.';

                case 404:
                    return 'This appointment could not be found.';

                case 409:
                    return 'This appointment or replacement time is no longer available. Please review the available times.';
            }
        }

        return 'Your appointment could not be rescheduled. Please try again.';
    }

    onTimeWheelScroll(wheel: HTMLElement): void {
        if (this.rescheduling() || this.availabilityLoading()) {
            return;
        }

        const options = wheel.querySelectorAll<HTMLElement>(
            '.time-wheel-option'
        );

        if (!options.length) {
            return;
        }

        const itemHeight = options[0].offsetHeight;

        if (itemHeight === 0) {
            return;
        }

        const index = Math.min(
            Math.max(Math.round(wheel.scrollTop / itemHeight), 0),
            this.availableSlots().length - 1
        );

        const slot = this.availableSlots()[index];

        if (slot) {
            this.selectReplacementSlot(slot);
        }
    }

    selectWheelSlot(
        slot: AvailabilitySlot,
        wheel: HTMLElement,
        index: number
    ): void {
        if (this.rescheduling() || this.availabilityLoading()) {
            return;
        }

        this.selectReplacementSlot(slot);

        const option = wheel.querySelector<HTMLElement>(
            '.time-wheel-option'
        );

        if (!option) {
            return;
        }

        wheel.scrollTo({
            top: index * option.offsetHeight,
            behavior: 'instant',
        });
    }
}

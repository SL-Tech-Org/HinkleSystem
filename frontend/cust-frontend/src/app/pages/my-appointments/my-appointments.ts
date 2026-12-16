import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PublicFooter, PublicNavbar, LanguageService } from 'shared';
import { CustomerAppointment } from './appointment.model';
import { CustomerAppointmentService } from './appointment.service';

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
        return this.parseLocalDateTime(appointment.startsAt).getTime() > Date.now()
            && appointment.status !== 'CANCELLED';
    }

    openCancellationModal(appointment: CustomerAppointment): void {
        if (!this.isFutureAppointment(appointment)) {
            return;
        }

        const appointmentTime = this.parseLocalDateTime(appointment.startsAt).getTime();
        const hoursRemaining = (appointmentTime - Date.now()) / (1000 * 60 * 60);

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

    if (!appointment || !reason || this.cancellationTooLate()) {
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
}

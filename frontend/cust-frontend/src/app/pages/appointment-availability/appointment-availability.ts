import { LanguageService } from 'shared';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
    AppointmentAvailabilityService,
    CreateAppointmentRequest,
    AvailabilitySlot,
    ServiceOption,
} from './appointment-availability.service';
import { AvailabilityCalendar, PublicNavbar } from 'shared';
import { SavedVehicle } from '../my-vehicles/vehicle.model';
import { VehicleService } from '../my-vehicles/vehicle.service';

type BookingStep = 'date-time' | 'information' | 'summary' | 'confirmation';

@Component({
    selector: 'app-appointment-availability',
    standalone: true,
    imports: [AvailabilityCalendar, PublicNavbar, RouterLink],
    templateUrl: './appointment-availability.html',
    styleUrl: './appointment-availability.css',
})
export class AppointmentAvailabilityPage {
    readonly i18n = inject(LanguageService);

    vehicleTypeLabel(type: string | undefined): string {
        const text = this.i18n.text();
        switch (type) {
            case 'CAR': return text.car;
            case 'SUV': return text.suv;
            case 'TRUCK': return text.truck;
            case 'PICKUP_TRUCK': return text.pickup;
            default: return '';
        }
    }
    private readonly availabilityApi = inject(AppointmentAvailabilityService);
    private readonly vehicleApi = inject(VehicleService);
    private requestSequence = 0;

    protected readonly currentStep = signal<BookingStep>('date-time');
    protected readonly services = signal<ServiceOption[]>([]);
    protected readonly selectedServiceId = signal<string | null>(null);
    protected readonly selectedDate = signal(this.localDateString(new Date()));
    protected readonly selectedSlot = signal<AvailabilitySlot | null>(null);
    protected readonly vehicles = signal<SavedVehicle[]>([]);
    protected readonly selectedVehicleId = signal('');
    protected readonly slots = signal<AvailabilitySlot[]>([]);
    protected readonly isLoadingServices = signal(true);
    protected readonly isLoadingSlots = signal(false);
    protected readonly isLoadingVehicles = signal(true);
    protected readonly isBooking = signal(false);
    protected readonly servicesErrorMessage = signal('');
    protected readonly availabilityErrorMessage = signal('');
    protected readonly vehiclesErrorMessage = signal('');
    protected readonly selectionErrorMessage = signal('');
    protected readonly bookingErrorMessage = signal('');
    protected readonly bookingSuccessMessage = signal('');
    protected readonly selectedService = computed(
        () => this.services().find(service => service.id === this.selectedServiceId()) ?? null,
    );
    protected readonly selectedVehicle = computed(
        () => this.vehicles().find(vehicle => vehicle.vehicleId === this.selectedVehicleId()) ?? null,
    );
    protected readonly canContinueToInformation = computed(
        () => !!this.selectedServiceId()
            && !!this.selectedSlot()
            && !this.isLoadingServices()
            && !this.isLoadingSlots()
            && !this.availabilityErrorMessage()
    );
    protected readonly canConfirm = computed(
        () => !!this.selectedServiceId()
            && !!this.selectedVehicleId()
            && !!this.selectedSlot()
            && !this.isLoadingSlots()
            && !this.availabilityErrorMessage()
            && !this.isBooking(),
    );
    protected readonly stepTitle = computed(() => ({
        'date-time': 'Select date and time',
        information: 'Your information',
        summary: 'Review your appointment',
        confirmation: 'Appointment confirmed',
    })[this.currentStep()]);
    protected readonly stepIntro = computed(() => ({
        'date-time': 'Choose an available date and time for your service.',
        information: 'Choose which of your saved vehicles this appointment is for.',
        summary: 'Review your appointment details before confirming.',
        confirmation: 'Your appointment has been booked successfully.',
    })[this.currentStep()]);

    protected continueToInformation(): void {
        if (!this.canContinueToInformation()) {
            this.selectionErrorMessage.set('Choose an available time to continue.');
            return;
        }
        this.clearBookingFeedback();
        this.currentStep.set('information');
    }

    protected continueToSummary(): void {
        if (!this.selectedVehicleId()) {
            this.selectionErrorMessage.set('Select a saved vehicle to continue.');
            return;
        }
        this.clearBookingFeedback();
        this.currentStep.set('summary');
    }

    protected backToDateTime(): void {
        this.clearBookingFeedback();
        this.currentStep.set('date-time');
    }

    protected backToInformation(): void {
        this.clearBookingFeedback();
        this.currentStep.set('information');
    }

    constructor() {
        this.availabilityApi.getServices().subscribe({
            next: services => {
                this.services.set(services);
                this.isLoadingServices.set(false);
                if (services.length > 0) {
                    this.selectedServiceId.set(services[0].id);
                    this.refreshSlots();
                }
            },
            error: () => {
                this.servicesErrorMessage.set('Services could not be loaded. Check that the backend is running, then refresh.');
                this.isLoadingServices.set(false);
            },
        });
        this.vehicleApi.getMyVehicles().subscribe({
            next: vehicles => {
                this.vehicles.set(vehicles);
                this.isLoadingVehicles.set(false);
            },
            error: () => {
                this.vehiclesErrorMessage.set('Your saved vehicles could not be loaded. Please retry.');
                this.isLoadingVehicles.set(false);
            },
        });
    }

    protected changeService(event: Event): void {
        const id = (event.target as HTMLSelectElement).value;
        this.selectedServiceId.set(id || null);
        this.selectedSlot.set(null);
        this.clearBookingFeedback();
        this.refreshSlots();
    }

    protected chooseDate(date: string): void {
        this.selectedDate.set(date);
        this.selectedSlot.set(null);
        this.clearBookingFeedback();
        this.refreshSlots();
    }

    protected chooseSlot(slot: AvailabilitySlot): void {
        if (!slot.available) return;
        this.selectedSlot.set(slot);
        this.clearBookingFeedback();
    }

    protected changeVehicle(event: Event): void {
        this.selectedVehicleId.set((event.target as HTMLSelectElement).value);
        this.clearBookingFeedback();
    }

    protected confirmAppointment(): void {
        if (this.isBooking() || this.bookingSuccessMessage()) return;
        const serviceId = this.selectedServiceId();
        const vehicleId = this.selectedVehicleId();
        const slot = this.selectedSlot();
        if (!serviceId || !vehicleId || !slot) {
            this.selectionErrorMessage.set('Choose a service, vehicle, and available time to continue.');
            return;
        }

        this.selectionErrorMessage.set('');
        this.bookingErrorMessage.set('');
        this.isBooking.set(true);
        const request: CreateAppointmentRequest = {
            serviceId,
            vehicleId,
            startsAt: slot.startsAt,
        };
        this.availabilityApi.createAppointment(request).subscribe({
            next: appointment => {
                this.isBooking.set(false);
                this.bookingSuccessMessage.set(
                    `Appointment confirmed for ${this.selectedDateLabel()} at ${this.formatTime(appointment.startsAt)}.`,
                );
                this.currentStep.set('confirmation');
            },
            error: (error: HttpErrorResponse) => {
                this.isBooking.set(false);
                this.bookingErrorMessage.set(error.status === 409
                    ? 'That time was just booked. Choose another available time.'
                    : 'Your appointment could not be booked. Please try again.');
                if (error.status === 409) {
                    this.selectedSlot.set(null);
                    this.refreshSlots();
                }
            },
        });
    }

    protected confirmationMessage(): string {
        const slot = this.selectedSlot();
        if (!slot) return this.i18n.translate(this.bookingSuccessMessage());
        return this.i18n.language() === 'fr'
            ? `Rendez-vous confirmé pour le ${this.selectedDateLabel()} à ${this.formatTime(slot.startsAt)}.`
            : `Appointment confirmed for ${this.selectedDateLabel()} at ${this.formatTime(slot.startsAt)}.`;
    }

    protected formatTime(dateTime: string): string {
        const [hour, minute] = dateTime.slice(11, 16).split(':').map(Number);
        return new Date(2000, 0, 1, hour, minute).toLocaleTimeString(this.i18n.locale(), {
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    protected selectedDateLabel(): string {
        const [year, month, day] = this.selectedDate().split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString(this.i18n.locale(), {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
        });
    }

    private refreshSlots(): void {
        const serviceId = this.selectedServiceId();
        if (serviceId === null) {
            this.slots.set([]);
            return;
        }
        const request = ++this.requestSequence;
        this.isLoadingSlots.set(true);
        this.availabilityErrorMessage.set('');
        this.slots.set([]);
        this.availabilityApi.getAvailability(serviceId, this.selectedDate()).subscribe({
            next: response => {
                if (request !== this.requestSequence) return;
                this.slots.set(response.slots);
                this.isLoadingSlots.set(false);
            },
            error: () => {
                if (request !== this.requestSequence) return;
                this.availabilityErrorMessage.set('Availability could not be loaded. Check that the backend is running, then refresh.');
                this.isLoadingSlots.set(false);
            },
        });
    }

    private clearBookingFeedback(): void {
        this.selectionErrorMessage.set('');
        this.bookingErrorMessage.set('');
        this.bookingSuccessMessage.set('');
    }

    private localDateString(date: Date): string {
        return String(date.getFullYear()) + '-' +
            String(date.getMonth() + 1).padStart(2, '0') + '-' +
            String(date.getDate()).padStart(2, '0');
    }
}

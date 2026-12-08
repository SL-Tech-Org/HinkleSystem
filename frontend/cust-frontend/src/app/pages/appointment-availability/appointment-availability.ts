import { Component, computed, inject, signal } from '@angular/core';
import {
  AppointmentAvailabilityService,
  AvailabilitySlot,
  ServiceOption,
} from './appointment-availability.service';
import { AvailabilityCalendar, PublicNavbar } from 'shared';

@Component({
    selector: 'app-appointment-availability',
    standalone: true,
    imports: [AvailabilityCalendar, PublicNavbar],
    templateUrl: './appointment-availability.html',
    styleUrl: './appointment-availability.css',
})
export class AppointmentAvailabilityPage {
    private readonly availabilityApi = inject(AppointmentAvailabilityService);
    private requestSequence = 0;

    protected readonly services = signal<ServiceOption[]>([]);
    protected readonly selectedServiceId = signal<string | null>(null);
    protected readonly selectedDate = signal(this.localDateString(new Date()));
    protected readonly selectedSlot = signal<AvailabilitySlot | null>(null);
    protected readonly slots = signal<AvailabilitySlot[]>([]);
    protected readonly isLoadingServices = signal(true);
    protected readonly isLoadingSlots = signal(false);
    protected readonly servicesErrorMessage = signal('');
    protected readonly availabilityErrorMessage = signal('');
    protected readonly continueMessage = signal('');
    protected readonly selectedService = computed(
        () => this.services().find(service => service.id === this.selectedServiceId()) ?? null,
    );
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
    }

    protected changeService(event: Event): void {
        const id = (event.target as HTMLSelectElement).value;
        this.selectedServiceId.set(id || null);
        this.selectedSlot.set(null);
        this.continueMessage.set('');
        this.refreshSlots();
    }

    protected chooseDate(date: string): void {
        this.selectedDate.set(date);
        this.selectedSlot.set(null);
        this.continueMessage.set('');
        this.refreshSlots();
    }

    protected chooseSlot(slot: AvailabilitySlot): void {
        if (!slot.available) return;
        this.selectedSlot.set(slot);
        this.continueMessage.set('');
    }

    protected continueToDetails(): void {
        this.continueMessage.set('Your time is selected. Appointment details are the next step.');
    }

    protected formatTime(dateTime: string): string {
        const [hour, minute] = dateTime.slice(11, 16).split(':').map(Number);
        return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    protected selectedDateLabel(): string {
        const [year, month, day] = this.selectedDate().split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString(undefined, {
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

    private localDateString(date: Date): string {
        return String(date.getFullYear()) + '-' +
            String(date.getMonth() + 1).padStart(2, '0') + '-' +
            String(date.getDate()).padStart(2, '0');
    }
}

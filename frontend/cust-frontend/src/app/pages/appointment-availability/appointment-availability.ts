import { Component, computed, inject, signal } from '@angular/core';
import {
  AppointmentAvailabilityService,
  AvailabilitySlot,
  ServiceOption,
} from './appointment-availability.service';
import { Navbar } from '../../components/navbar/navbar';

type CalendarDay = { date: string; number: number; disabled: boolean };

@Component({
  selector: 'app-appointment-availability',
  standalone: true,
  imports: [Navbar],
  templateUrl: './appointment-availability.html',
  styleUrl: './appointment-availability.css',
})
export class AppointmentAvailabilityPage {
  private readonly availabilityApi = inject(AppointmentAvailabilityService);
  private requestSequence = 0;

  protected readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly services = signal<ServiceOption[]>([]);
  protected readonly selectedServiceId = signal<number | null>(null);
  protected readonly selectedDate = signal(this.localDateString(new Date()));
  protected readonly selectedSlot = signal<AvailabilitySlot | null>(null);
  protected readonly slots = signal<AvailabilitySlot[]>([]);
  protected readonly isLoadingServices = signal(true);
  protected readonly isLoadingSlots = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly continueMessage = signal('');
  private readonly visibleMonth = signal(this.firstOfMonth(new Date()));
  protected readonly canGoPrevious = computed(() => {
    const visible = this.visibleMonth();
    const today = new Date();
    return visible.getFullYear() > today.getFullYear() ||
      (visible.getFullYear() === today.getFullYear() && visible.getMonth() > today.getMonth());
  });

  protected readonly selectedService = computed(
    () => this.services().find(service => service.id === this.selectedServiceId()) ?? null,
  );
  protected readonly monthLabel = computed(
    () => this.visibleMonth().toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
  );
  protected readonly calendarDays = computed<(CalendarDay | null)[]>(() => {
    const month = this.visibleMonth();
    const offset = (month.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const today = this.localDateString(new Date());
    const days: (CalendarDay | null)[] = Array(offset).fill(null);
    for (let number = 1; number <= count; number++) {
      const date = this.localDateString(new Date(month.getFullYear(), month.getMonth(), number));
      days.push({ date, number, disabled: date < today });
    }
    return days;
  });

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
        this.errorMessage.set('Services could not be loaded. Check that the backend is running, then refresh.');
        this.isLoadingServices.set(false);
      },
    });
  }

  protected changeService(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.selectedServiceId.set(Number.isFinite(id) ? id : null);
    this.selectedSlot.set(null);
    this.continueMessage.set('');
    this.refreshSlots();
  }

  protected chooseDate(day: CalendarDay): void {
    if (day.disabled) return;
    this.selectedDate.set(day.date);
    this.selectedSlot.set(null);
    this.continueMessage.set('');
    this.refreshSlots();
  }

  protected changeMonth(offset: number): void {
    const current = this.visibleMonth();
    const nextMonth = new Date(current.getFullYear(), current.getMonth() + offset, 1);
    const today = new Date();
    const initialDay =
      nextMonth.getFullYear() === today.getFullYear() && nextMonth.getMonth() === today.getMonth()
        ? today
        : new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1);
    this.visibleMonth.set(nextMonth);
    this.selectedDate.set(this.localDateString(initialDay));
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
    this.errorMessage.set('');
    this.slots.set([]);
    this.availabilityApi.getAvailability(serviceId, this.selectedDate()).subscribe({
      next: response => {
        if (request !== this.requestSequence) return;
        this.slots.set(response.slots);
        this.isLoadingSlots.set(false);
      },
      error: () => {
        if (request !== this.requestSequence) return;
        this.errorMessage.set('Availability could not be loaded. Check that the backend is running, then refresh.');
        this.isLoadingSlots.set(false);
      },
    });
  }

  private firstOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private localDateString(date: Date): string {
    return String(date.getFullYear()) + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }
}

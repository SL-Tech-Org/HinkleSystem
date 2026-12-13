import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
    Component, DestroyRef, ElementRef, computed, inject, signal, viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { AuthorizationService, LanguageService, Role } from 'shared';

type View = 'DAY' | 'WEEK' | 'MONTH';
type Status = 'PENDING' | 'CONFIRMED' | 'CANCELLED';

interface Interval {
    employeeId: string;
    startsAt: string;
    endsAt: string;
}

interface Shift extends Interval {
    id: string;
}

interface Appointment extends Interval {
    id: number;
    status: Status;
    service: { name: string; englishName: string | null } | null;
    conflict: boolean;
}

interface ScheduleResponse {
    today: string;
    selected: string;
    from: string;
    to: string;
    timeZone: string;
    shifts: Shift[];
    appointments: Appointment[];
}

interface AppointmentDetails {
    appointment: Appointment;
    customer: {
        firstName: string | null;
        lastName: string | null;
        email: string | null;
        phoneNumber: string | null;
    } | null;
    vehicle: { label: string; type: string } | null;
}

const copy = {
    en: {
        title: 'Work Schedule',
        today: 'Today',
        previous: 'Previous period',
        next: 'Next period',
        refresh: 'Refresh',
        staff: 'Staff',
        allStaff: 'All staff',
        me: 'Me',
        loading: 'Loading schedule…',
        loadFailed: 'Could not load the schedule. Try refreshing.',
        conflict: 'Scheduling conflict. One or more bookings exceed staff capacity.',
        noShifts: 'No shifts recorded',
        noAppointments: 'No appointments',
        shifts: 'Working hours',
        details: 'Appointment details',
        loadingDetails: 'Loading appointment details…',
        detailsFailed: 'Could not retrieve the appointment details.',
        close: 'Close',
        service: 'Service',
        missingService: 'Service unavailable',
        status: 'Status',
        when: 'Date and time',
        customer: 'Customer',
        email: 'Email',
        phone: 'Phone',
        vehicle: 'Vehicle',
        missing: 'Unavailable',
        views: { DAY: 'Day', WEEK: 'Week', MONTH: 'Month' },
        statuses: { PENDING: 'Pending', CONFIRMED: 'Confirmed', CANCELLED: 'Cancelled' }
    },
    fr: {
        title: 'Horaire de travail',
        today: 'Aujourd’hui',
        previous: 'Période précédente',
        next: 'Période suivante',
        refresh: 'Actualiser',
        staff: 'Personnel',
        allStaff: 'Tout le personnel',
        me: 'Moi',
        loading: 'Chargement de l’horaire…',
        loadFailed: 'Impossible de charger l’horaire. Essayez de l’actualiser.',
        conflict: 'Conflit d’horaire. Des réservations dépassent la capacité du personnel.',
        noShifts: 'Aucun quart enregistré',
        noAppointments: 'Aucun rendez-vous',
        shifts: 'Heures de travail',
        details: 'Détails du rendez-vous',
        loadingDetails: 'Chargement des détails du rendez-vous…',
        detailsFailed: 'Impossible de récupérer les détails du rendez-vous.',
        close: 'Fermer',
        service: 'Service',
        missingService: 'Service indisponible',
        status: 'État',
        when: 'Date et heure',
        customer: 'Client',
        email: 'Courriel',
        phone: 'Téléphone',
        vehicle: 'Véhicule',
        missing: 'Indisponible',
        views: { DAY: 'Jour', WEEK: 'Semaine', MONTH: 'Mois' },
        statuses: { PENDING: 'En attente', CONFIRMED: 'Confirmé', CANCELLED: 'Annulé' }
    }
};

const hourHeight = 80;

// Use UTC for calendar arithmetic so the browser keeps the date and clock
// fields returned by the backend, regardless of the browser's time zone.
function calendarDate(value: string): Date {
    return new Date(value.length === 10 ? `${value}T00:00:00Z` : `${value}Z`);
}

function dateKey(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function addDays(value: string, count: number): string {
    const date = calendarDate(value);
    date.setUTCDate(date.getUTCDate() + count);
    return dateKey(date);
}

function blocksForDay<T extends Interval>(items: T[], day: string) {
    const midnight = calendarDate(day).getTime();

    return items
        .map(item => ({
            item,
            start: Math.max(0, (calendarDate(item.startsAt).getTime() - midnight) / 60_000),
            end: Math.min(1440, (calendarDate(item.endsAt).getTime() - midnight) / 60_000)
        }))
        .filter(block => block.start < block.end)
        .sort((first, second) => first.start - second.start);
}

function positionAppointments(items: Appointment[], day: string) {
    const laneEnds: number[] = [];

    const blocks = blocksForDay(items, day).map(block => {
        const freeLane = laneEnds.findIndex(end => end <= block.start);
        const lane = freeLane === -1 ? laneEnds.length : freeLane;
        laneEnds[lane] = block.end;
        return { ...block, lane };
    });

    return { blocks, laneCount: Math.max(1, laneEnds.length) };
}

@Component({
    selector: 'app-work-schedule',
    imports: [NgTemplateOutlet],
    templateUrl: './work-schedule.html',
    styleUrl: './work-schedule.css'
})
export class WorkSchedule {
    private readonly http = inject(HttpClient);
    private readonly destroyRef = inject(DestroyRef);
    private readonly authorization = inject(AuthorizationService);
    private readonly i18n = inject(LanguageService);
    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('appointmentDialog');

    private scheduleRequest?: Subscription;
    private detailsRequest?: Subscription;
    private requestedDate?: string;
    private activeAppointmentId?: number;
    private openingButton?: HTMLButtonElement;

    readonly text = computed(() => copy[this.i18n.language()]);
    readonly views: View[] = ['DAY', 'WEEK', 'MONTH'];
    readonly statuses: Status[] = ['PENDING', 'CONFIRMED', 'CANCELLED'];
    readonly view = signal<View>('WEEK');
    readonly staff = signal('');
    readonly schedule = signal<ScheduleResponse | null>(null);
    readonly loading = signal(false);
    readonly loadFailed = signal(false);
    readonly details = signal<AppointmentDetails | null>(null);
    readonly loadingDetails = signal(false);
    readonly detailsFailed = signal(false);

    readonly staffIds = computed(() => {
        const schedule = this.schedule();
        if (!schedule) return [];

        return [...new Set(
            [...schedule.shifts, ...schedule.appointments].map(item => item.employeeId)
        )].sort((first, second) =>
            this.staffName(first).localeCompare(this.staffName(second), this.i18n.locale()));
    });

    readonly days = computed(() => {
        const schedule = this.schedule();
        if (!schedule) return [];

        const staff = this.staff();
        const shifts = schedule.shifts.filter(shift => !staff || shift.employeeId === staff);
        const appointments = schedule.appointments.filter(
            appointment => !staff || appointment.employeeId === staff
        );
        const dates: string[] = [];

        for (let date = schedule.from; date < schedule.to; date = addDays(date, 1)) {
            dates.push(date);
        }

        return dates.map(date => ({
            date,
            shifts: blocksForDay(shifts, date),
            ...positionAppointments(appointments, date)
        }));
    });

    readonly timeline = computed(() => {
        const blocks = this.days().flatMap(day => [...day.shifts, ...day.blocks]);
        const start = Math.floor(Math.min(480, ...blocks.map(block => block.start)) / 60) * 60;
        const end = Math.ceil(Math.max(1020, ...blocks.map(block => block.end)) / 60) * 60;

        return {
            start,
            height: this.minuteHeight(end - start),
            hours: Array.from({ length: (end - start) / 60 }, (_, index) => start + index * 60)
        };
    });

    readonly hasConflict = computed(() =>
        this.days().some(day => day.blocks.some(block => block.item.conflict)));

    readonly monthStartColumn = computed(() => {
        const from = this.schedule()?.from;
        return from ? (calendarDate(from).getUTCDay() + 6) % 7 + 1 : 1;
    });

    constructor() {
        this.load();
    }

    load(date = this.requestedDate): void {
        this.requestedDate = date;
        this.scheduleRequest?.unsubscribe();
        this.loading.set(true);
        this.loadFailed.set(false);
        this.schedule.set(null);

        let params = new HttpParams().set('view', this.view());
        if (date) params = params.set('date', date);

        this.scheduleRequest = this.http.get<ScheduleResponse>('/api/schedules/employees', { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: schedule => {
                    this.requestedDate = schedule.selected;
                    this.schedule.set(schedule);
                    if (this.staff() && !this.staffIds().includes(this.staff())) this.staff.set('');
                    this.loading.set(false);
                },
                error: () => {
                    this.loading.set(false);
                    this.loadFailed.set(true);
                }
            });
    }

    goToToday(): void {
        this.requestedDate = undefined;
        this.load();
    }

    changeView(view: View): void {
        if (view === this.view()) return;

        this.view.set(view);
        this.load();
    }

    move(direction: -1 | 1): void {
        const schedule = this.schedule();
        if (!schedule) return;

        if (this.view() === 'MONTH') {
            const firstOfMonth = calendarDate(schedule.from);
            firstOfMonth.setUTCMonth(firstOfMonth.getUTCMonth() + direction);
            this.load(dateKey(firstOfMonth));
            return;
        }

        const step = this.view() === 'WEEK' ? 7 : 1;
        this.load(addDays(schedule.selected, direction * step));
    }

    staffName(uid: string): string {
        return uid === this.authorization.user()?.firebaseUid ? this.text().me : uid;
    }

    canOpenDetails(appointment: Appointment): boolean {
        const user = this.authorization.user();
        return user?.role === Role.OWNER || user?.firebaseUid === appointment.employeeId;
    }

    serviceName(appointment: Appointment): string {
        const service = appointment.service;
        if (!service) return this.text().missingService;

        return this.i18n.language() === 'en'
            ? service.englishName || service.name
            : service.name;
    }

    dateLabel(value: string, options: Intl.DateTimeFormatOptions): string {
        return new Intl.DateTimeFormat(this.i18n.locale(), { ...options, timeZone: 'UTC' })
            .format(calendarDate(value));
    }

    periodLabel(schedule: ScheduleResponse): string {
        if (this.view() === 'MONTH') {
            return this.dateLabel(schedule.from, { month: 'long', year: 'numeric' });
        }

        const formatter = new Intl.DateTimeFormat(this.i18n.locale(), {
            month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
        });
        return formatter.formatRange(
            calendarDate(schedule.from), calendarDate(addDays(schedule.to, -1)));
    }

    hourLabel(minutes: number): string {
        const hour = String(minutes / 60).padStart(2, '0');
        return this.dateLabel(`2000-01-01T${hour}:00:00`, { hour: 'numeric', minute: '2-digit' });
    }

    timeRange(interval: Interval): string {
        const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
        if (interval.startsAt.slice(0, 10) !== interval.endsAt.slice(0, 10)) {
            options.month = 'short';
            options.day = 'numeric';
        }
        return `${this.dateLabel(interval.startsAt, options)} – ${this.dateLabel(interval.endsAt, options)}`;
    }

    minuteHeight(minutes: number): number {
        return minutes * hourHeight / 60;
    }

    openDetails(appointment: Appointment, button: HTMLButtonElement): void {
        if (!this.canOpenDetails(appointment)) return;

        this.activeAppointmentId = appointment.id;
        this.openingButton = button;
        this.refreshDetails();
        this.dialog().nativeElement.showModal();
    }

    refreshDetails(): void {
        if (this.activeAppointmentId === undefined) return;

        this.detailsRequest?.unsubscribe();
        this.details.set(null);
        this.detailsFailed.set(false);
        this.loadingDetails.set(true);

        this.detailsRequest = this.http.get<AppointmentDetails>(
            `/api/schedules/appointments/${this.activeAppointmentId}`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: details => {
                    this.details.set(details);
                    this.loadingDetails.set(false);
                },
                error: () => {
                    this.detailsFailed.set(true);
                    this.loadingDetails.set(false);
                }
            });
    }

    closeDetails(): void {
        this.detailsRequest?.unsubscribe();
        this.activeAppointmentId = undefined;
        this.details.set(null);
        this.openingButton?.focus();
        this.openingButton = undefined;
    }
}
import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
    Component, DestroyRef, ElementRef, computed, inject, signal, viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { AuthorizationService, LanguageService, Role } from 'shared';

type View = 'DAY' | 'WEEK' | 'MONTH';
type Status = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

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

interface AppointmentBlock {
    item: Appointment;
    start: number;
    end: number;
    lane: number;
    laneCount: number;
}

interface CalendarDay {
    date: string;
    blocks: AppointmentBlock[];
    laneCount: number;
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

interface AppointmentHistory {
    previousStatus: Status | null;
    newStatus: Status;
    version: number;
    reason: string;
    changedBy: string;
    changedAt: string;
}

const demoStaffNames = new Map<string, string>([
    ['demo-hicham', 'Hicham'],
    ['demo-abdellatif', 'Abdellatif'],
    ['demo-samir', 'Samir'],
    ['demo-mahran', 'Mahran'],
    ['demo-kader', 'Kader']
]);

const openingMinutes = 8 * 60;
const sundayOpeningMinutes = 8 * 60 + 30;
const closingMinutes = 17 * 60;
const breakStartMinutes = 12 * 60;
const breakEndMinutes = 14 * 60;

// Keep the date and clock fields returned by the backend during calendar arithmetic.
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

function positionAppointments(
    items: Appointment[], day: string, start: number, end: number
): Pick<CalendarDay, 'blocks' | 'laneCount'> {
    const laneEnds: number[] = [];

    const blocks = blocksForDay(items, day)
        .map(block => ({ ...block, start: Math.max(start, block.start), end: Math.min(end, block.end) }))
        .filter(block => block.start < block.end)
        .map(block => {
            const freeLane = laneEnds.findIndex(laneEnd => laneEnd <= block.start);
            const lane = freeLane === -1 ? laneEnds.length : freeLane;
            laneEnds[lane] = block.end;
            return { ...block, lane, laneCount: 1 };
        });

    // Reclaim the full column between independent groups of overlapping appointments.
    for (let first = 0; first < blocks.length;) {
        let next = first + 1;
        let end = blocks[first].end;
        let laneCount = 1;
        while (next < blocks.length && blocks[next].start < end) {
            end = Math.max(end, blocks[next].end);
            laneCount = Math.max(laneCount, blocks[next].lane + 1);
            next++;
        }
        for (let index = first; index < next; index++) {
            blocks[index].laneCount = laneCount;
        }
        first = next;
    }

    return { blocks, laneCount: Math.max(1, laneEnds.length) };
}

@Component({
    selector: 'app-work-schedule',
    imports: [NgTemplateOutlet],
    templateUrl: './work-schedule.html',
    styleUrls: ['./work-schedule.css', './work-schedule-dialog.css']
})
export class WorkSchedule {
    private readonly http = inject(HttpClient);
    private readonly destroyRef = inject(DestroyRef);
    private readonly authorization = inject(AuthorizationService);
    readonly i18n = inject(LanguageService);
    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('appointmentDialog');
    private readonly confirmationDialog = viewChild.required<ElementRef<HTMLDialogElement>>('confirmationDialog');

    private scheduleRequest?: Subscription;
    private detailsRequest?: Subscription;
    private historyRequest?: Subscription;
    private requestedDate?: string;
    private openingButton?: HTMLButtonElement;
    private readonly knownStaff = signal<string[]>([]);

    readonly text = computed(() => this.i18n.text().schedule);
    readonly views: View[] = ['DAY', 'WEEK', 'MONTH'];
    readonly statuses: Status[] = ['CONFIRMED', 'PENDING', 'COMPLETED', 'CANCELLED'];
    readonly editableStatuses: Status[] = ['PENDING', 'CONFIRMED', 'COMPLETED'];
    readonly selectedStatus = signal<Status>('CONFIRMED');
    readonly statusUpdating = signal(false);
    readonly statusUpdateFailed = signal(false);
    readonly view = signal<View>('WEEK');
    // Null means the initial staff selection has not been made yet.
    readonly selectedStaff = signal<string | null>(null);
    readonly schedule = signal<ScheduleResponse | null>(null);
    readonly loading = signal(false);
    readonly loadFailed = signal(false);
    readonly details = signal<AppointmentDetails | null>(null);
    readonly loadingDetails = signal(false);
    readonly detailsFailed = signal(false);
    readonly cancellationReason = signal('');
    readonly cancelling = signal(false);
    readonly cancellationFailed = signal(false);
    readonly history = signal<AppointmentHistory[]>([]);
    readonly historyFailed = signal(false);
    readonly historyLoading = signal(false);
    readonly historyLoaded = signal(false);
    readonly detailTab = signal<'details' | 'history'>('details');

    readonly staffOptions = computed(() =>
        this.knownStaff()
            .map(id => ({ id, name: this.staffName(id) }))
            .sort((first, second) => first.name.localeCompare(second.name, this.i18n.locale())));

    private readonly visibleAppointments = computed(() => {
        const appointments = this.schedule()?.appointments ?? [];
        const selectedStaff = this.selectedStaff();
        return selectedStaff
            ? appointments.filter(appointment => appointment.employeeId === selectedStaff)
            : appointments;
    });

    readonly days = computed<CalendarDay[]>(() => {
        const schedule = this.schedule();
        if (!schedule) return [];

        const month = this.view() === 'MONTH';
        const start = month ? 0 : this.timeline().start;
        const end = month ? 1440 : closingMinutes;
        const dates: string[] = [];

        for (let date = schedule.from; date < schedule.to; date = addDays(date, 1)) {
            dates.push(date);
        }

        return dates.map(date => ({
            date,
            ...positionAppointments(this.visibleAppointments(), date, start, end)
        }));
    });

    readonly timeline = computed(() => {
        const selected = this.schedule()?.selected;
        const start = this.view() === 'DAY' && selected ? this.opensAt(selected) : openingMinutes;
        const end = closingMinutes;
        const firstHour = Math.ceil(start / 60) * 60;
        const hours = Array.from(
            { length: (end - firstHour) / 60 + 1 }, (_, index) => firstHour + index * 60);

        return { start, end, hours: firstHour === start ? hours : [start, ...hours] };
    });

    readonly closingMinutes = closingMinutes;
    readonly breakStartMinutes = breakStartMinutes;
    readonly breakEndMinutes = breakEndMinutes;

    opensAt(date: string): number {
        return calendarDate(date).getUTCDay() === 0 ? sundayOpeningMinutes : openingMinutes;
    }

    isFriday(date: string): boolean {
        return calendarDate(date).getUTCDay() === 5;
    }

    readonly weekdays = Array.from({ length: 7 }, (_, day) => addDays('2024-01-01', day));

    readonly hasConflict = computed(() =>
        this.visibleAppointments().some(appointment => appointment.conflict));

    readonly monthCells = computed(() => {
        const days = this.days();
        if (!days.length) return [];

        const first = days[0].date;
        const offset = (calendarDate(first).getUTCDay() + 6) % 7;
        const count = Math.ceil((offset + days.length) / 7) * 7;
        return Array.from({ length: count }, (_, index) => {
            const day = days[index - offset];
            return { day, date: addDays(first, index - offset) };
        });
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
                    const staffIds = [
                        ...schedule.shifts.map(shift => shift.employeeId),
                        ...schedule.appointments.map(appointment => appointment.employeeId)
                    ];
                    this.knownStaff.update(known => [...new Set([...known, ...staffIds])]);

                    if (this.selectedStaff() === null) {
                        const uid = this.authorization.user()?.firebaseUid;
                        this.selectedStaff.set(uid && staffIds.includes(uid) ? uid : '');
                    }

                    this.schedule.set(schedule);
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

    openDay(date: string): void {
        this.view.set('DAY');
        this.load(date);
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
        if (uid === this.authorization.user()?.firebaseUid) {
            return this.text().me;
        }

        return demoStaffNames.get(uid) ?? uid;
    }

    canOpenDetails(): boolean {
        const user = this.authorization.user();

        return user?.role === Role.OWNER ||
            user?.role === Role.EMPLOYEE;
    }

    canUpdateStatus({ appointment }: AppointmentDetails): boolean {
        return this.canOpenDetails()
            && appointment.status !== 'CANCELLED'
            && appointment.status !== 'COMPLETED';
    }

    changeStatusSelection(event: Event): void {
        const status = (event.target as HTMLSelectElement).value as Status;
        this.selectedStatus.set(status);
        this.statusUpdateFailed.set(false);
    }

    saveStatus(): void {
        const details = this.details();
        const status = this.selectedStatus();
        if (!details || !this.canUpdateStatus(details) || status === details.appointment.status
                || this.statusUpdating()) {
            return;
        }

        this.statusUpdating.set(true);
        this.statusUpdateFailed.set(false);
        this.http.patch<AppointmentHistory>(
            '/api/appointments/' + details.appointment.id + '/status', { status })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    const updated = {
                        ...details,
                        appointment: { ...details.appointment, status }
                    };
                    this.details.set(updated);
                    this.statusUpdating.set(false);
                    this.history.set([]);
                    this.historyLoaded.set(false);
                    this.load();
                    if (this.detailTab() === 'history') this.openHistory();
                },
                error: () => {
                    this.statusUpdating.set(false);
                    this.statusUpdateFailed.set(true);
                }
            });
    }

    canCancel({ appointment, customer }: AppointmentDetails): boolean {
        // The backend adds 24 hours to Toronto wall time before comparing local timestamps.
        const cutoff = new Date(Date.parse(`${this.nowInToronto()}Z`) + 24 * 60 * 60_000)
            .toISOString().slice(0, 19);
        return this.canOpenDetails() && customer !== null &&
            appointment.status !== 'CANCELLED' && appointment.status !== 'COMPLETED' &&
            appointment.startsAt >= cutoff;
    }

    nowInToronto(): string {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
        }).formatToParts(new Date());
        const part = (type: string) => parts.find(item => item.type === type)!.value;
        return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}`;
    }

    openCancellation(reasonInput: HTMLTextAreaElement): void {
        const details = this.details();
        if (!details || !this.canCancel(details)) return;

        reasonInput.value = '';
        this.cancellationReason.set('');
        this.cancellationFailed.set(false);
        this.confirmationDialog().nativeElement.showModal();
    }

    submitCancellation(): void {
        const details = this.details();
        const reason = this.cancellationReason().trim();
        const confirmation = this.confirmationDialog().nativeElement;
        if (!confirmation.open || !details || !this.canCancel(details) || !reason || this.cancelling()) return;

        this.cancelling.set(true);
        this.cancellationFailed.set(false);
        this.http.post(`/api/appointments/${details.appointment.id}/cancellation`, { reason })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.cancelling.set(false);
                    confirmation.close();
                    this.dialog().nativeElement.close();
                    this.load();
                },
                error: () => {
                    this.cancelling.set(false);
                    this.cancellationFailed.set(true);
                }
            });
    }

    openHistory(): void {
        this.detailTab.set('history');
        const id = this.details()?.appointment.id;
        if (id === undefined || this.historyLoaded() || this.historyLoading()) return;
        this.historyRequest?.unsubscribe();
        this.historyLoading.set(true);
        this.historyFailed.set(false);
        this.historyRequest = this.http.get<AppointmentHistory[]>(`/api/appointments/${id}/history`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: changes => {
                    this.history.set(changes);
                    this.historyLoaded.set(true);
                    this.historyLoading.set(false);
                },
                error: () => {
                    this.historyFailed.set(true);
                    this.historyLoading.set(false);
                }
            });
    }

    isImportedHistory(change: AppointmentHistory): boolean {
        return change.previousStatus === null && change.changedBy === 'system' &&
            change.reason === 'Existing appointment imported';
    }

    historyTitle(change: AppointmentHistory): string {
        if (change.previousStatus === null) {
            return this.isImportedHistory(change)
                ? this.text().historyImported : this.text().historyCreated;
        }
        return this.text().historyStatusChanged;
    }

    serviceName(appointment: Appointment): string {
        const service = appointment.service;
        if (!service) return this.text().missingService;

        return this.i18n.language() === 'en'
            ? service.englishName || service.name
            : service.name;
    }

    statusLabel(appointment: Appointment): string {
        return this.text().statuses[appointment.status];
    }

    dateLabel(value: string, options: Intl.DateTimeFormatOptions): string {
        return new Intl.DateTimeFormat(this.i18n.locale(), { ...options, timeZone: 'UTC' })
            .format(calendarDate(value));
    }

    historyDateLabel(value: string): string {
        return new Intl.DateTimeFormat(this.i18n.locale(), {
            dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto'
        }).format(new Date(value));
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
        const hour = String(Math.floor(minutes / 60)).padStart(2, '0');
        const minute = String(minutes % 60).padStart(2, '0');
        return `${hour}:${minute}`;
    }

    appointmentStartLabel(appointment: Appointment): string {
        return appointment.startsAt.slice(11, 16);
    }

    dayLabel(day: CalendarDay): string {
        const date = this.dateLabel(day.date, { dateStyle: 'full' });
        const count = day.blocks.length;
        const label = count === 1 ? this.text().oneAppointment : this.text().appointments;
        return `${date} · ${count ? `${count} ${label}` : this.text().noAppointments}`;
    }

    timeRange(interval: Interval): string {
        const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
        if (interval.startsAt.slice(0, 10) !== interval.endsAt.slice(0, 10)) {
            options.month = 'short';
            options.day = 'numeric';
        }
        return `${this.dateLabel(interval.startsAt, options)} – ${this.dateLabel(interval.endsAt, options)}`;
    }

    timelinePercent(minutes: number): number {
        const { start, end } = this.timeline();
        return 100 * minutes / (end - start);
    }

    openDetails(appointment: Appointment, button: HTMLButtonElement): void {
        if (!this.canOpenDetails()) return;

        this.openingButton = button;
        this.selectedStatus.set(appointment.status);
        this.loadDetails(appointment.id);
        this.dialog().nativeElement.showModal();
    }

    private loadDetails(appointmentId: number): void {
        this.detailsRequest?.unsubscribe();
        this.historyRequest?.unsubscribe();
        this.details.set(null);
        this.history.set([]);
        this.historyFailed.set(false);
        this.historyLoading.set(false);
        this.historyLoaded.set(false);
        this.detailTab.set('details');
        this.detailsFailed.set(false);
        this.loadingDetails.set(true);

        this.detailsRequest = this.http.get<AppointmentDetails>(
            `/api/schedules/appointments/${appointmentId}`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: details => {
                    this.details.set(details);
                    this.selectedStatus.set(details.appointment.status);
                    this.statusUpdateFailed.set(false);
                    this.statusUpdating.set(false);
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
        this.historyRequest?.unsubscribe();
        this.details.set(null);
        this.history.set([]);
        this.historyLoading.set(false);
        this.historyLoaded.set(false);
        this.detailTab.set('details');
        this.openingButton?.focus();
        this.openingButton = undefined;
    }

    dismissDetailsOnBackdrop(event: MouseEvent): void {
        const dialog = this.dialog().nativeElement;
        if (event.target !== dialog) return;

        const bounds = dialog.getBoundingClientRect();
        if (
            event.clientX < bounds.left || event.clientX >= bounds.right ||
            event.clientY < bounds.top || event.clientY >= bounds.bottom
        ) {
            dialog.close();
        }
    }

    readonly timedColumns = computed(() => {
        return `2.8rem repeat(${this.days().length}, minmax(0, 1fr))`;
    });

    readonly weekMinimumWidth = computed(() => {
        if (this.view() !== 'WEEK') return null;

        const days = this.days();
        const maxLanes = Math.max(1, ...days.map(day => day.laneCount));
        const minimumDayWidth = Math.max(3.25, maxLanes * 1.2);
        return `${2.8 + days.length * minimumDayWidth}rem`;
    });

    appointmentLabel(appointment: Appointment): string {
        return [
            this.timeRange(appointment),
            this.serviceName(appointment),
            this.staffName(appointment.employeeId),
            this.statusLabel(appointment)
        ].join(' · ');
    }
}

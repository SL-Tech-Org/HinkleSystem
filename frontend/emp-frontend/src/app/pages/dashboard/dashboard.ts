import {
    Component, DestroyRef, computed, inject, signal, OnInit
} from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthorizationService, LanguageService, Role } from 'shared';
import { ServiceManagementService } from '../services/service-management.service';
import { ServiceResponse } from '../services/service.model';

type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

interface DashboardAppointment {
    id: number;
    employeeId: string;
    startsAt: string;
    endsAt: string;
    status: AppointmentStatus;
    service: {
        name: string;
        englishName: string | null;
    } | null;
    conflict: boolean;
}

interface ScheduleResponse {
    today: string;
    selected: string;
    from: string;
    to: string;
    timeZone: string;
    shifts: unknown[];
    appointments: DashboardAppointment[];
}

interface EmployeeResponse {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
}

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.html',
    styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
    private readonly http = inject(HttpClient);
    private readonly destroyRef = inject(DestroyRef);
    private readonly authorization = inject(AuthorizationService);
    private readonly serviceApi = inject(ServiceManagementService);

    readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;

    readonly isOwner = computed(() =>
        this.authorization.user()?.role === Role.OWNER
    );

    readonly appointments = signal<DashboardAppointment[]>([]);
    readonly employees = signal<EmployeeResponse[]>([]);
    readonly services = signal<ServiceResponse[]>([]);

    readonly loading = signal(true);
    readonly loadFailed = signal(false);

    readonly appointmentsToday = computed(() => {
        const today = this.scheduleToday();

        return this.appointments().filter(appointment =>
            appointment.startsAt.startsWith(today) &&
            appointment.status !== 'CANCELLED'
        ).length;
    });

    readonly appointmentsThisMonth = computed(() =>
        this.appointments().filter(appointment =>
            appointment.status !== 'CANCELLED'
        ).length
    );

    readonly activeEmployees = computed(() => this.employees().length);

    readonly servicesOffered = computed(() =>
        this.services().filter(service => service.active).length
    );

    readonly upcomingAppointments = computed(() => {
        const now = Date.now();

        return this.appointments()
            .filter(appointment =>
                appointment.status !== 'CANCELLED' &&
                new Date(appointment.startsAt).getTime() >= now
            )
            .sort((first, second) =>
                first.startsAt.localeCompare(second.startsAt)
            );
    });

    private readonly scheduleToday = signal('');

    ngOnInit(): void {
        this.loadDashboard();
    }

    private loadDashboard(): void {
        this.loading.set(true);
        this.loadFailed.set(false);

        this.loadSchedule();

        if (this.isOwner()) {
            this.loadEmployees();
            this.loadServices();
        }
    }

    private loadSchedule(): void {
        const endpoint = this.isOwner()
            ? '/api/schedules/employees'
            : '/api/schedules/me';

        const params = new HttpParams().set('view', 'MONTH');

        this.http.get<ScheduleResponse>(endpoint, { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: schedule => {
                    this.appointments.set(schedule.appointments);
                    this.scheduleToday.set(schedule.today);
                    this.loading.set(false);
                },
                error: () => {
                    this.loadFailed.set(true);
                    this.loading.set(false);
                }
            });
    }

    private loadEmployees(): void {
        this.http.get<EmployeeResponse[]>('/api/employees')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: employees => this.employees.set(employees),
                error: () => this.loadFailed.set(true)
            });
    }

    private loadServices(): void {
        this.serviceApi.getAllServices()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: services => this.services.set(services),
                error: () => this.loadFailed.set(true)
            });
    }

    serviceName(appointment: DashboardAppointment): string {
        const service = appointment.service;

        if (!service) return this.i18n.translate('Service unavailable');

        return this.i18n.language() === 'en'
            ? service.englishName || service.name
            : service.name;
    }

    dateLabel(value: string): string {
        return new Intl.DateTimeFormat(this.i18n.locale(), {
            dateStyle: 'medium',
            timeZone: 'America/Toronto'
        }).format(new Date(value));
    }

    timeLabel(value: string): string {
        return new Intl.DateTimeFormat(this.i18n.locale(), {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: 'America/Toronto'
        }).format(new Date(value));
    }

    statusLabel(status: AppointmentStatus): string {
        return this.i18n.translate(status);
    }
}

// import { Component, computed, inject } from '@angular/core';
// import { AuthorizationService, LanguageService, Role } from 'shared';

// @Component({
//     selector: 'app-dashboard',
//     template: '<h1>{{ greeting() }}</h1>',
//     styles: ['h1 { margin: 0; color: #002147; font-size: 28px; line-height: 1.3; }'],
//     templateUrl: './dashboard.html',
//     styleUrl: './dashboard.css'
// })
// export class Dashboard {
//     private readonly i18n = inject(LanguageService);
//     private readonly authorization = inject(AuthorizationService);
//     readonly text = this.i18n.text;

// readonly isOwner = computed(
//     () => this.authorization.user()?.role === Role.OWNER
// );

//     readonly greeting = computed(() => {
//         const text = this.i18n.text();

//         return this.authorization.user()?.role === Role.OWNER
//             ? text.welcomeOwner
//             : text.welcomeBack;
//     });
// }

import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthorizationService, LanguageService, Role } from 'shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Dashboard } from '../../app/pages/dashboard/dashboard';
import { ServiceManagementService } from '../../app/pages/services/service-management.service';

const today = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Toronto',
});

const appointments = [
  {
    id: 1,
    employeeId: 'employee-1',
    startsAt: `${today}T16:00:00Z`,
    endsAt: `${today}T17:00:00Z`,
    status: 'CONFIRMED' as const,
    service: { name: 'Lavage extérieur', englishName: 'Exterior Wash' },
    conflict: false
  },
  {
    id: 2,
    employeeId: 'employee-1',
    startsAt: '2026-12-15T16:00:00Z',
    endsAt: '2026-12-15T17:00:00Z',
    status: 'PENDING' as const,
    service: { name: 'Nettoyage intérieur', englishName: 'Interior Cleaning' },
    conflict: false
  },
  {
    id: 3,
    employeeId: 'employee-1',
    startsAt: `${today}T18:00:00Z`,
    endsAt: `${today}T19:00:00Z`,
    status: 'CANCELLED' as const,
    service: null,
    conflict: false
  }
];

const schedule = {
  today,
  selected: today,
  from: '2026-12-01',
  to: '2027-01-01',
  timeZone: 'America/Toronto',
  shifts: [],
  appointments
};

const employees = [
  {
    firstName: 'Alex',
    lastName: 'Demo',
    email: 'alex@example.com',
    phoneNumber: '514-555-0100'
  },
  {
    firstName: 'Sam',
    lastName: 'Demo',
    email: 'sam@example.com',
    phoneNumber: '514-555-0101'
  }
];

const services = [
  {
    serviceId: 'service-1',
    name: 'Exterior Wash',
    summary: '',
    description: '',
    minDuration: 30,
    maxDuration: 30,
    inclusions: [],
    prices: [],
    imageUrl: null,
    active: true
  },
  {
    serviceId: 'service-2',
    name: 'Interior Cleaning',
    summary: '',
    description: '',
    minDuration: 45,
    maxDuration: 45,
    inclusions: [],
    prices: [],
    imageUrl: null,
    active: false
  }
];

describe('Dashboard', () => {
  const user = signal({
    firebaseUid: 'employee-1',
    role: Role.EMPLOYEE
  });

  let http: HttpTestingController;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(() => {
    user.set({
      firebaseUid: 'employee-1',
      role: Role.EMPLOYEE
    });

    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthorizationService,
          useValue: { user }
        },
        {
          provide: ServiceManagementService,
          useValue: {
            getAllServices: () => of(services)
          }
        }
      ]
    });

    TestBed.inject(LanguageService).setLanguage('en');
    http = TestBed.inject(HttpTestingController);
  });

afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
});

  function loadSchedule(): HTMLElement {
    const endpoint = user().role === Role.OWNER
      ? '/api/schedules/employees'
      : '/api/schedules/me';

    http.expectOne(request =>
      request.url === endpoint &&
      request.params.get('view') === 'MONTH'
    ).flush(schedule);

    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('loads the employee dashboard and displays appointment metrics', () => {
    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    const page = loadSchedule();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.appointmentsToday()).toBe(1);
    expect(fixture.componentInstance.appointmentsThisMonth()).toBe(2);

    expect(page.textContent).toContain('Appointments today');
    expect(page.textContent).toContain('Appointments this month');
    expect(page.textContent).not.toContain('Active employees');
  });

  it('loads the owner dashboard and displays business statistics', () => {
    user.set({
      firebaseUid: 'owner-1',
      role: Role.OWNER
    });

    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    const page = loadSchedule();

    http.expectOne('/api/employees').flush(employees);
    fixture.detectChanges();

    expect(fixture.componentInstance.activeEmployees()).toBe(2);
    expect(fixture.componentInstance.servicesOffered()).toBe(1);

    expect(page.textContent).toContain('Active employees');
    expect(page.textContent).toContain('Services offered');
  });

it('shows an error when the schedule request fails', () => {
    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    http.expectOne(request =>
        request.url === '/api/schedules/me' &&
        request.params.get('view') === 'MONTH'
    ).flush(null, {
        status: 503,
        statusText: 'Service Unavailable'
    });

    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.loadFailed()).toBe(true);
    expect(page.querySelector('[role="alert"]')).not.toBeNull();
});

  it('displays the English service name', () => {
    fixture = TestBed.createComponent(Dashboard);

    fixture.componentInstance.i18n.setLanguage('en');

    expect(
      fixture.componentInstance.serviceName(appointments[0])
    ).toBe('Exterior Wash');
  });

  it('displays the French service name', () => {
    fixture = TestBed.createComponent(Dashboard);

    fixture.componentInstance.i18n.setLanguage('fr');

    expect(
      fixture.componentInstance.serviceName(appointments[0])
    ).toBe('Lavage extérieur');
  });


});

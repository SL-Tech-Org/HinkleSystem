import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthorizationService, LanguageService, Role } from 'shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkSchedule } from '../../app/pages/schedule/work-schedule';

const date = '2026-12-18';
const path = '/api/schedules/employees';

function appointment(id: number, employeeId: string, name: string, start: string, end: string) {
    return {
        id,
        assignedEmployeeIds: employeeId ? [employeeId] : [],
        unassigned: !employeeId,
        service: { name, englishName: null },
        startsAt: `${date}T${start}:00`, endsAt: `${date}T${end}:00`,
        status: 'CONFIRMED', conflict: false
    };
}

const appointments = [
    appointment(1, 'employee-uid', 'Exterior Wash', '09:00', '09:20'),
    appointment(2, 'demo-hicham', 'Wax', '09:00', '09:45'),
    appointment(3, 'demo-hicham', 'Shampoo', '10:00', '11:30'),
    appointment(4, 'demo-hicham', 'Window Cleaning', '14:00', '14:30')
];

describe('Work Schedule', () => {
    const user = signal({ firebaseUid: 'employee-uid', role: Role.EMPLOYEE });
    let http: HttpTestingController;

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-14T15:00:00Z'));
        user.set({ firebaseUid: 'employee-uid', role: Role.EMPLOYEE });
        TestBed.configureTestingModule({
            imports: [WorkSchedule],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: AuthorizationService, useValue: { user } }
            ]
        });
        TestBed.inject(LanguageService).setLanguage('en');
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        vi.useRealTimers();
        http.verify();
    });

    function load(
        fixture: ComponentFixture<WorkSchedule>, view = 'WEEK',
        from = '2026-12-14', to = '2026-12-21'
    ): HTMLElement {
        http.expectOne(request => request.url === path && request.params.get('view') === view)
            .flush({ today: date, selected: date, from, to, appointments, shifts: [] });
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    it('starts on the signed-in employee and preserves an explicit All staff choice', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const staff = page.querySelector<HTMLSelectElement>('select[aria-label="Staff"]')!;

        expect(staff.value).toBe('employee-uid');
        expect(page.querySelectorAll('.appointment')).toHaveLength(1);

        staff.value = '';
        staff.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(page.querySelectorAll('.appointment')).toHaveLength(4);
        expect(page.querySelectorAll('button.appointment')).toHaveLength(4);

        fixture.componentInstance.changeView('DAY');
        load(fixture, 'DAY', date, '2026-12-19');
        expect(staff.value).toBe('');
        expect(page.querySelectorAll('.appointment')).toHaveLength(4);
    });

    it('falls back to All staff and uses a Friday-only break with a 17:00 closing label', () => {
        user.set({ firebaseUid: 'unassigned-owner', role: Role.OWNER });
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);

        expect(page.querySelector('select')?.value).toBe('');
        const days = page.querySelectorAll('.calendar-day');
        expect(days[3].querySelectorAll('.closed-hours')).toHaveLength(0);
        expect(days[4].querySelectorAll('.closed-hours')).toHaveLength(1);
        expect(page.querySelector('.closing-hour')?.textContent?.trim()).toBe('17:00');
    });

    it('limits month previews and opens the full date from the overflow button', () => {
        user.set({ firebaseUid: 'unassigned-owner', role: Role.OWNER });
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);

        fixture.componentInstance.changeView('MONTH');
        load(fixture, 'MONTH', '2026-12-01', '2027-01-01');
        expect(page.querySelectorAll('.month-appointment')).toHaveLength(3);
        const more = page.querySelector<HTMLButtonElement>('.month-more')!;
        expect(more.textContent?.trim()).toBe('+1');
        more.click();
        load(fixture, 'DAY', date, '2026-12-19');
        expect(page.querySelectorAll('button.appointment')).toHaveLength(4);
    });

    function openFirstAppointment(page: HTMLElement): HTMLDialogElement {
        const dialog = page.querySelector<HTMLDialogElement>('dialog')!;

        // Simulate opening the native dialog in the unit test environment.
        Object.defineProperty(dialog, 'showModal', {
            configurable: true,
            value: () => dialog.setAttribute('open', '')
        });

        page.querySelector<HTMLButtonElement>('button.appointment')!.click();
        return dialog;
    }

    it('closes on a backdrop click and loads fresh details when reopened', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        const detailsRequest = {
            method: 'GET',
            url: '/api/schedules/appointments/1'
        };

        const response = {
            appointment: appointments[0],
            customer: {
                firstName: 'Alex',
                lastName: 'Demo',
                email: 'alex@example.invalid',
                phoneNumber: '514-555-0100'
            },
            vehicle: { label: 'Demo sedan', type: 'CAR' }
        };

        http.expectOne(detailsRequest).flush(response);
        fixture.detectChanges();

        expect(dialog.open).toBe(true);
        expect(dialog.textContent).toContain('Alex Demo');
        expect(dialog.textContent).toContain('Demo sedan');
        expect(dialog.textContent).not.toContain('514-555-0100');
        expect(dialog.textContent).not.toContain('alex@example.invalid');

        Object.defineProperty(dialog, 'getBoundingClientRect', {
            configurable: true,
            value: () => new DOMRect(20, 20, 300, 300)
        });
        Object.defineProperty(dialog, 'close', {
            configurable: true,
            value: () => {
                dialog.removeAttribute('open');
                dialog.dispatchEvent(new Event('close'));
            }
        });

        expect(Array.from(dialog.querySelectorAll('button'), button => button.textContent?.trim()))
            .toEqual(['Details', 'Version history', 'Save status', 'Close', 'Cancel appointment']);
        dialog.dispatchEvent(new MouseEvent('click', { clientX: 40, clientY: 40 }));
        expect(dialog.open).toBe(true);
        dialog.dispatchEvent(new MouseEvent('click', { clientX: 1, clientY: 1 }));
        fixture.detectChanges();
        expect(dialog.open).toBe(false);
        expect(dialog.querySelector('dl')).toBeNull();
        openFirstAppointment(page);

        http.expectOne(detailsRequest).flush({
            ...response,
            customer: { ...response.customer, phoneNumber: '514-555-0101' },
            vehicle: { ...response.vehicle, label: 'Updated sedan' }
        });
        fixture.detectChanges();

        expect(dialog.textContent).toContain('Updated sedan');
        expect(dialog.textContent).not.toContain('Demo sedan');
        expect(dialog.textContent).not.toContain('514-555-0101');
        expect(dialog.textContent).not.toContain('514-555-0100');
    });

    it('shows an error inside the dialog when appointment details cannot be retrieved', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        fixture.detectChanges();

        expect(dialog.querySelector('[role="status"]')?.textContent)
            .toContain('Loading appointment details');

        http.expectOne({ method: 'GET', url: '/api/schedules/appointments/1' })
            .flush(null, { status: 404, statusText: 'Not Found' });
        fixture.detectChanges();

        expect(dialog.querySelector('[role="alert"]')?.textContent)
            .toContain('Could not retrieve the appointment details.');
        expect(dialog.querySelector('[role="status"]')).toBeNull();
        expect(dialog.querySelector('dl')).toBeNull();
    });

    it('requires a reason and reloads the schedule only after staff cancellation succeeds', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        Object.defineProperty(dialog, 'close', {
            configurable: true,
            value: () => {
                dialog.removeAttribute('open');
                dialog.dispatchEvent(new Event('close'));
            }
        });
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0], customer: { firstName: 'Alex', lastName: 'Demo' },
            vehicle: null
        });
        fixture.detectChanges();

        const popup = page.querySelector<HTMLDialogElement>('.cancellation-dialog')!;
        Object.defineProperties(popup, {
            showModal: { value: () => popup.setAttribute('open', '') },
            close: { value: () => popup.removeAttribute('open') }
        });
        const cancel = dialog.querySelector<HTMLButtonElement>('.cancel-action')!;
        cancel.click();
        fixture.detectChanges();

        const reason = popup.querySelector<HTMLTextAreaElement>('#cancellation-reason')!;
        const confirm = popup.querySelector<HTMLButtonElement>('.confirm-action')!;
        expect(popup.open).toBe(true);
        http.expectNone('/api/appointments/1/cancellation');
        reason.value = 'Discard this draft';
        reason.dispatchEvent(new Event('input'));
        popup.querySelector<HTMLButtonElement>('.secondary')!.click();
        expect(popup.open).toBe(false);
        expect(dialog.open).toBe(true);
        http.expectNone('/api/appointments/1/cancellation');

        cancel.click();
        fixture.detectChanges();
        expect(reason.value).toBe('');
        expect(confirm.disabled).toBe(true);
        reason.value = 'Customer called to cancel';
        reason.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        confirm.click();

        const cancellation = http.expectOne('/api/appointments/1/cancellation');
        expect(cancellation.request.method).toBe('POST');
        expect(cancellation.request.body).toEqual({ reason: 'Customer called to cancel' });
        expect(http.match(path)).toHaveLength(0);
        cancellation.flush(null, { status: 503, statusText: 'Service Unavailable' });
        fixture.detectChanges();
        expect(popup.querySelector('[role="alert"]')?.textContent).toContain('Could not cancel');
        expect(page.querySelectorAll('.appointment')).toHaveLength(1);

        confirm.click();
        http.expectOne('/api/appointments/1/cancellation').flush({});
        http.expectOne(request => request.url === path).flush({
            today: date, selected: date, from: '2026-12-14', to: '2026-12-21',
            appointments: [{ ...appointments[0], status: 'CANCELLED' }], shifts: []
        });
        fixture.detectChanges();
        expect(popup.open).toBe(false);
        expect(dialog.open).toBe(false);
        expect(page.querySelector('.appointment')?.getAttribute('data-status')).toBe('CANCELLED');
    });

    it('offers staff cancellation of another employees future appointment', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const staff = page.querySelector<HTMLSelectElement>('select')!;
        staff.value = '';
        staff.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        const button = Array.from(page.querySelectorAll<HTMLButtonElement>('button.appointment'))
            .find(item => item.getAttribute('aria-label')?.includes('Wax'))!;
        const dialog = page.querySelector<HTMLDialogElement>('dialog')!;
        Object.defineProperty(dialog, 'showModal', { value: () => dialog.setAttribute('open', '') });
        button.click();
        http.expectOne('/api/schedules/appointments/2').flush({
            appointment: appointments[1], customer: { firstName: 'Jane', lastName: 'Demo' }, vehicle: null
        });
        fixture.detectChanges();
        expect(dialog.textContent).toContain('Cancel appointment');
    });

    it('keeps past appointment details visible without offering cancellation', () => {
        vi.setSystemTime(new Date('2026-12-18T15:00:00Z')); // 10:00 in Toronto
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0], customer: { firstName: 'Alex', lastName: 'Demo' },
            vehicle: null
        });
        fixture.detectChanges();

        expect(dialog.textContent).toContain('Alex Demo');
        expect(dialog.textContent).toContain('Exterior Wash');
        expect(dialog.querySelector('.status-badge')?.textContent).toContain('Confirmed');
        expect(dialog.querySelector('.cancel-action')).toBeNull();
        expect(page.querySelector('button.appointment')).not.toBeNull();
    });

    it('shows cancellation only for an upcoming appointment at least 24 hours away', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0], customer: { firstName: 'Alex', lastName: 'Demo' },
            vehicle: null
        });
        fixture.detectChanges();
        expect(dialog.querySelector('.cancel-action')).not.toBeNull();

        const details = fixture.componentInstance.details()!;
        fixture.componentInstance.details.set({
            ...details, appointment: { ...details.appointment, startsAt: '2026-12-15T09:59:59' }
        });
        fixture.detectChanges();
        expect(dialog.querySelector('.cancel-action')).toBeNull();

        fixture.componentInstance.details.set({
            ...details, appointment: { ...details.appointment, startsAt: '2026-12-15T10:00:00' }
        });
        fixture.detectChanges();
        expect(dialog.querySelector('.cancel-action')).not.toBeNull();

        fixture.componentInstance.details.set({
            ...details, appointment: { ...details.appointment, status: 'COMPLETED' }
        });
        fixture.detectChanges();
        expect(dialog.querySelector('.cancel-action')).toBeNull();
    });

    it('matches the Toronto cutoff when the next day starts daylight saving time', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0], customer: { firstName: 'Alex', lastName: 'Demo' },
            vehicle: null
        });
        fixture.detectChanges();

        vi.setSystemTime(new Date('2027-03-13T15:00:00Z')); // 10:00 EST
        const details = fixture.componentInstance.details()!;
        fixture.componentInstance.details.set({
            ...details, appointment: { ...details.appointment, startsAt: '2027-03-14T10:00:00' }
        });
        fixture.detectChanges();

        expect(dialog.querySelector('.cancel-action')).not.toBeNull();
    });

    it('lets staff update an appointment status and refreshes the schedule', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0], customer: { firstName: 'Alex', lastName: 'Demo' }, vehicle: null
        });
        fixture.detectChanges();

        const statusSelect = dialog.querySelector<HTMLSelectElement>('#appointment-status')!;
        expect(statusSelect.value).toBe('CONFIRMED');
        expect(dialog.querySelector<HTMLButtonElement>('.save-status')?.disabled).toBe(true);

        statusSelect.value = 'PENDING';
        statusSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        dialog.querySelector<HTMLButtonElement>('.save-status')!.click();

        const update = http.expectOne('/api/appointments/1/status');
        expect(update.request.method).toBe('PATCH');
        expect(update.request.body).toEqual({ status: 'PENDING' });
        update.flush({
            previousStatus: 'CONFIRMED', newStatus: 'PENDING', version: 1,
            reason: 'Status updated by staff', changedBy: 'employee-uid',
            changedAt: '2026-12-14T15:00:00Z'
        });

        const updatedAppointment = { ...appointments[0], status: 'PENDING' as const };
        http.expectOne(request => request.url === path && request.params.get('view') === 'WEEK')
            .flush({
                today: date, selected: date, from: '2026-12-14', to: '2026-12-21',
                appointments: [updatedAppointment], shifts: []
            });
        fixture.detectChanges();

        expect(dialog.querySelector('[data-status="PENDING"]')?.textContent).toContain('Pending');
        expect(page.querySelector('button.appointment')?.getAttribute('data-status')).toBe('PENDING');
    });

    it('shows a cancelled appointment and its recorded reason', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: { ...appointments[0], status: 'CANCELLED' },
            customer: null, vehicle: null
        });
        fixture.detectChanges();
        Array.from(dialog.querySelectorAll('button'))
            .find(button => button.textContent?.trim() === 'Version history')!.click();
        http.expectOne('/api/appointments/1/history').flush([{
            previousStatus: null, newStatus: 'CONFIRMED', version: 0,
            reason: 'Existing appointment imported', changedBy: 'system',
            changedAt: '2026-12-14T00:00:00Z'
        }, {
            previousStatus: 'CONFIRMED', newStatus: 'CANCELLED', version: 1,
            reason: 'Existing appointment imported', changedBy: 'employee-uid',
            changedAt: '2026-12-13T15:00:00Z'
        }]);
        fixture.detectChanges();
        expect(dialog.textContent).toContain('Existing appointment recorded');
        expect(dialog.textContent).toContain('Version 0');
        expect(dialog.textContent).toContain('Version 1');
        expect(dialog.textContent).toContain('Cancellation reason: Existing appointment imported');
        expect(Array.from(dialog.querySelectorAll('time'), time => time.dateTime))
            .toEqual(['2026-12-13T15:00:00Z']);
        expect(dialog.textContent).not.toContain('Cancel appointment');
    });

    it('allows staff to retry loading the version history', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);
        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0], customer: null, vehicle: null
        });
        fixture.detectChanges();
        Array.from(dialog.querySelectorAll('button'))
            .find(button => button.textContent?.trim() === 'Version history')!.click();
        http.expectOne('/api/appointments/1/history')
            .flush(null, { status: 503, statusText: 'Service Unavailable' });
        fixture.detectChanges();
        expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('Could not load the version history');

        dialog.querySelector<HTMLButtonElement>('.retry-history')!.click();
        http.expectOne('/api/appointments/1/history').flush([{
            previousStatus: null, newStatus: 'CONFIRMED', version: 0,
            reason: 'Appointment created', changedBy: 'customer-uid',
            changedAt: '2026-12-13T15:00:00Z'
        }]);
        fixture.detectChanges();
        expect(dialog.textContent).toContain('Appointment created');
        expect(dialog.textContent).toContain('Version 0');
    });

    it('shows an error when the team calendar cannot be loaded', () => {
        const fixture = TestBed.createComponent(WorkSchedule);

        http.expectOne(request => request.method === 'GET' && request.url === path)
            .flush(null, { status: 503, statusText: 'Service Unavailable' });
        fixture.detectChanges();

        const page = fixture.nativeElement as HTMLElement;
        expect(page.querySelector('[role="alert"]')?.textContent)
            .toContain('Could not load the schedule');
        expect(page.querySelector('.calendar')).toBeNull();
    });

    it('advances one week and resets the date when Today is clicked', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);

        page.querySelector<HTMLButtonElement>('button[aria-label="Next period"]')!.click();

        http.expectOne(request =>
            request.url === path &&
            request.params.get('view') === 'WEEK' &&
            request.params.get('date') === '2026-12-25'
        ).flush({
            today: date,
            selected: '2026-12-25',
            from: '2026-12-21',
            to: '2026-12-28',
            appointments: [],
            shifts: []
        });
        fixture.detectChanges();

        const todayButton = Array.from(page.querySelectorAll('button'))
            .find(button => button.textContent?.trim() === 'Today')!;
        todayButton.click();

        http.expectOne(request =>
            request.url === path &&
            request.params.get('view') === 'WEEK' &&
            !request.params.has('date')
        ).flush({
            today: date,
            selected: date,
            from: '2026-12-14',
            to: '2026-12-21',
            appointments,
            shifts: []
        });
        fixture.detectChanges();

        expect(page.querySelectorAll('.appointment')).toHaveLength(1);
    });

    function flushAssignmentSchedule(
        fixture: ComponentFixture<WorkSchedule>,
        items: ReturnType<typeof appointment>[]
    ): void {
        http.expectOne(request =>
            request.method === 'GET' && request.url === path
        ).flush({
            today: date,
            selected: date,
            from: '2026-12-14',
            to: '2026-12-21',
            appointments: items,
            shifts: [],
            staffNames: {
                'employee-uid': 'Alex Demo',
                'employee-2': 'Sam Demo',
                'employee-3': 'John Demo'
            }
        });

        fixture.detectChanges();
    }

    function openOwnerAssignment(
        booking = appointment(1, '', 'Exterior Wash', '09:00', '09:20')
    ) {
        user.set({ firebaseUid: 'owner-uid', role: Role.OWNER });

        const fixture = TestBed.createComponent(WorkSchedule);
        flushAssignmentSchedule(fixture, [booking]);

        const page = fixture.nativeElement as HTMLElement;
        const dialog = openFirstAppointment(page);

        http.expectOne({
            method: 'GET',
            url: '/api/schedules/appointments/1'
        }).flush({
            appointment: booking,
            customer: { firstName: 'Alex', lastName: 'Customer' },
            vehicle: null
        });

        fixture.detectChanges();

        return { fixture, page, dialog, booking };
    }

    it('allows the owner to identify and filter unassigned appointments', () => {
        user.set({ firebaseUid: 'owner-uid', role: Role.OWNER });

        const fixture = TestBed.createComponent(WorkSchedule);
        const unassigned = appointment(
            5, '', 'Interior Wash', '10:00', '10:30'
        );

        flushAssignmentSchedule(fixture, [
            appointments[0],
            unassigned
        ]);

        const page = fixture.nativeElement as HTMLElement;
        const staff = page.querySelector<HTMLSelectElement>('select[aria-label="Staff"]')!;

        expect(page.querySelectorAll('.appointment')).toHaveLength(2);

        staff.value = fixture.componentInstance.unassignedFilter;
        staff.dispatchEvent(new Event('change'));
        fixture.detectChanges();

        expect(page.querySelectorAll('.appointment')).toHaveLength(1);
        expect(page.querySelector('.appointment')?.getAttribute('aria-label'))
            .toContain('Interior Wash');
        expect(page.querySelector('.appointment')?.getAttribute('aria-label'))
            .toContain(fixture.componentInstance.text().unassigned);
    });

    it('allows the owner to assign multiple employees and refreshes the schedule', () => {
        const { fixture, dialog, booking } = openOwnerAssignment();

        http.expectOne({
            method: 'GET',
            url: '/api/appointments/1/employees'
        }).flush([
            {
                employeeId: 'employee-uid',
                firstName: 'Alex',
                lastName: 'Demo',
                available: true,
                assigned: false
            },
            {
                employeeId: 'employee-2',
                firstName: 'Sam',
                lastName: 'Demo',
                available: true,
                assigned: false
            },
            {
                employeeId: 'employee-3',
                firstName: 'John',
                lastName: 'Demo',
                available: false,
                assigned: false
            }
        ]);

        fixture.detectChanges();

        const checkboxes = dialog.querySelectorAll<HTMLInputElement>(
            '.assignment-option input'
        );

        const save = dialog.querySelector<HTMLButtonElement>(
            '.save-assignments'
        )!;

        expect(checkboxes).toHaveLength(3);
        expect(save.disabled).toBe(true);
        expect(checkboxes[2].disabled).toBe(true);

        checkboxes[0].click();
        checkboxes[1].click();
        fixture.detectChanges();

        expect(save.disabled).toBe(false);

        save.click();

        const request = http.expectOne('/api/appointments/1/employees');

        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual({
            employeeIds: ['employee-uid', 'employee-2']
        });

        http.expectNone(request => request.url === path);

        request.flush({
            appointmentId: 1,
            assignedEmployeeIds: ['employee-uid', 'employee-2'],
            unassigned: false
        });

        flushAssignmentSchedule(fixture, [{
            ...booking,
            assignedEmployeeIds: ['employee-uid', 'employee-2'],
            unassigned: false
        }]);

        expect(fixture.componentInstance.details()?.appointment.assignedEmployeeIds)
            .toEqual(['employee-uid', 'employee-2']);

        expect(fixture.componentInstance.details()?.appointment.unassigned)
            .toBe(false);

        expect(dialog.querySelector('.assignment-success')).not.toBeNull();
        expect(save.disabled).toBe(true);
    });

    it('allows the owner to replace an assigned employee', () => {
        const { fixture, dialog, booking } = openOwnerAssignment(
            appointment(1, 'employee-uid', 'Exterior Wash', '09:00', '09:20')
        );

        http.expectOne('/api/appointments/1/employees').flush([
            {
                employeeId: 'employee-uid',
                firstName: 'Alex',
                lastName: 'Demo',
                available: true,
                assigned: true
            },
            {
                employeeId: 'employee-2',
                firstName: 'Sam',
                lastName: 'Demo',
                available: true,
                assigned: false
            }
        ]);

        fixture.detectChanges();

        const checkboxes = dialog.querySelectorAll<HTMLInputElement>(
            '.assignment-option input'
        );

        expect(checkboxes[0].checked).toBe(true);
        expect(checkboxes[1].checked).toBe(false);

        checkboxes[0].click();
        checkboxes[1].click();
        fixture.detectChanges();

        dialog.querySelector<HTMLButtonElement>('.save-assignments')!.click();

        const request = http.expectOne('/api/appointments/1/employees');

        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual({
            employeeIds: ['employee-2']
        });

        request.flush({
            appointmentId: 1,
            assignedEmployeeIds: ['employee-2'],
            unassigned: false
        });

        flushAssignmentSchedule(fixture, [{
            ...booking,
            assignedEmployeeIds: ['employee-2'],
            unassigned: false
        }]);

        expect(fixture.componentInstance.details()?.appointment.assignedEmployeeIds)
            .toEqual(['employee-2']);

        expect(fixture.componentInstance.selectedEmployeeIds())
            .not.toContain('employee-uid');
    });

    it('allows the owner to remove all assigned employees', () => {
        const { fixture, dialog, booking } = openOwnerAssignment(
            appointment(1, 'employee-uid', 'Exterior Wash', '09:00', '09:20')
        );

        http.expectOne('/api/appointments/1/employees').flush([
            {
                employeeId: 'employee-uid',
                firstName: 'Alex',
                lastName: 'Demo',
                available: true,
                assigned: true
            }
        ]);

        fixture.detectChanges();

        const checkbox = dialog.querySelector<HTMLInputElement>(
            '.assignment-option input'
        )!;

        expect(checkbox.checked).toBe(true);

        checkbox.click();
        fixture.detectChanges();

        dialog.querySelector<HTMLButtonElement>('.save-assignments')!.click();

        const request = http.expectOne('/api/appointments/1/employees');

        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual({
            employeeIds: []
        });

        request.flush({
            appointmentId: 1,
            assignedEmployeeIds: [],
            unassigned: true
        });

        flushAssignmentSchedule(fixture, [{
            ...booking,
            assignedEmployeeIds: [],
            unassigned: true
        }]);

        expect(fixture.componentInstance.details()?.appointment.assignedEmployeeIds)
            .toEqual([]);

        expect(fixture.componentInstance.details()?.appointment.unassigned)
            .toBe(true);

        expect(dialog.querySelector('.unassigned-staff')?.textContent)
            .toContain(fixture.componentInstance.text().unassigned);
    });

    it('displays an assignment conflict without changing the saved assignments', () => {
        const { fixture, dialog } = openOwnerAssignment(
            appointment(1, 'employee-uid', 'Exterior Wash', '09:00', '09:20')
        );

        http.expectOne('/api/appointments/1/employees').flush([
            {
                employeeId: 'employee-uid',
                firstName: 'Alex',
                lastName: 'Demo',
                available: true,
                assigned: true
            },
            {
                employeeId: 'employee-2',
                firstName: 'Sam',
                lastName: 'Demo',
                available: true,
                assigned: false
            }
        ]);

        fixture.detectChanges();

        const checkboxes = dialog.querySelectorAll<HTMLInputElement>(
            '.assignment-option input'
        );

        checkboxes[0].click();
        checkboxes[1].click();
        fixture.detectChanges();

        dialog.querySelector<HTMLButtonElement>('.save-assignments')!.click();

        const request = http.expectOne('/api/appointments/1/employees');

        expect(request.request.body).toEqual({
            employeeIds: ['employee-2']
        });

        request.flush(
            { message: 'Employee has an overlapping appointment.' },
            { status: 409, statusText: 'Conflict' }
        );

        fixture.detectChanges();

        expect(dialog.querySelector('.assignment-editor [role="alert"]')?.textContent)
            .toContain(fixture.componentInstance.text().assignmentConflict);

        expect(fixture.componentInstance.details()?.appointment.assignedEmployeeIds)
            .toEqual(['employee-uid']);

        expect(fixture.componentInstance.assignmentSaved()).toBe(false);
        expect(fixture.componentInstance.assignmentSaving()).toBe(false);

        http.expectNone(request => request.url === path);
    });

    it('allows the owner to retry loading employee assignment options', () => {
        const { fixture, dialog } = openOwnerAssignment();

        http.expectOne('/api/appointments/1/employees').flush(
            null,
            { status: 503, statusText: 'Service Unavailable' }
        );

        fixture.detectChanges();

        expect(dialog.querySelector('.assignment-editor [role="alert"]')?.textContent)
            .toContain(fixture.componentInstance.text().assignmentLoadFailed);

        dialog.querySelector<HTMLButtonElement>(
            '.assignment-editor .retry-history'
        )!.click();

        http.expectOne('/api/appointments/1/employees').flush([
            {
                employeeId: 'employee-uid',
                firstName: 'Alex',
                lastName: 'Demo',
                available: true,
                assigned: false
            }
        ]);

        fixture.detectChanges();

        expect(dialog.querySelector('.assignment-editor [role="alert"]'))
            .toBeNull();

        expect(dialog.querySelectorAll('.assignment-option')).toHaveLength(1);
    });

    it('allows employees to view appointment details but not manage assignments', () => {
        const fixture = TestBed.createComponent(WorkSchedule);
        const page = load(fixture);
        const dialog = openFirstAppointment(page);

        http.expectOne('/api/schedules/appointments/1').flush({
            appointment: appointments[0],
            customer: { firstName: 'Alex', lastName: 'Customer' },
            vehicle: null
        });

        fixture.detectChanges();

        expect(dialog.textContent).toContain('Exterior Wash');
        expect(dialog.textContent).toContain('Alex Customer');
        expect(dialog.querySelector('.assignment-editor')).toBeNull();
        expect(dialog.querySelector('.save-assignments')).toBeNull();

        http.expectNone('/api/appointments/1/employees');
    });

    it('does not allow the owner to change cancelled or completed appointments', () => {
        const { fixture, dialog } = openOwnerAssignment({
            ...appointment(1, 'employee-uid', 'Exterior Wash', '09:00', '09:20'),
            status: 'CANCELLED'
        });

        expect(dialog.querySelector('.assignment-editor')).toBeNull();

        http.expectNone('/api/appointments/1/employees');

        const details = fixture.componentInstance.details()!;

        fixture.componentInstance.details.set({
            ...details,
            appointment: {
                ...details.appointment,
                status: 'COMPLETED'
            }
        });

        fixture.detectChanges();

        expect(dialog.querySelector('.assignment-editor')).toBeNull();

        http.expectNone('/api/appointments/1/employees');
    });
});

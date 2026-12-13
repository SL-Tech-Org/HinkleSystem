import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthorizationService, LanguageService, Role } from 'shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WorkSchedule } from '../app/pages/schedule/work-schedule';

const date = '2026-12-18';
const path = '/api/schedules/employees';

function appointment(id: number, employeeId: string, name: string, start: string, end: string) {
    return {
        id, employeeId, service: { name, englishName: null },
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

    afterEach(() => http.verify());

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
        expect(page.querySelectorAll('button.appointment')).toHaveLength(1);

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
});

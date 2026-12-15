import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyAppointments } from './my-appointments';
import { CustomerAppointmentService } from './appointment.service';
import { CustomerAppointment } from './appointment.model';

describe('MyAppointments', () => {
    let fixture: ComponentFixture<MyAppointments>;
    const api = { getMyAppointments: vi.fn() };

    function localDate(offset: number, time: string): string {
        const date = new Date();
        date.setDate(date.getDate() + offset);
        const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')].join('-');
        return `${day}T${time}:00`;
    }

    const makeAppointment = (id: number, startsAt: string): CustomerAppointment => ({
        id,
        startsAt,
        endsAt: startsAt.replace(/T(\d{2}):(\d{2}):00$/, (_match, hour: string, minute: string) => {
            const totalMinutes = Number(hour) * 60 + Number(minute) + 30;
            return `T${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}:00`;
        }),
        status: 'CONFIRMED',
        serviceName: 'Lavage extérieur',
        serviceNameEnglish: 'Exterior wash',
        vehicleLabel: 'Customer Civic',
        vehicleType: 'CAR',
    });

    beforeEach(async () => {
        localStorage.setItem('hinkle.language', 'en');
        vi.resetAllMocks();
        api.getMyAppointments.mockReturnValue(of([
            makeAppointment(1, localDate(-1, '09:00')),
            makeAppointment(2, localDate(0, '10:00')),
            makeAppointment(3, localDate(2, '11:00')),
        ]));

        await TestBed.configureTestingModule({
            imports: [MyAppointments],
            providers: [provideRouter([]), { provide: CustomerAppointmentService, useValue: api }],
        }).compileComponents();

        fixture = TestBed.createComponent(MyAppointments);
        fixture.detectChanges();
    });

    it('groups persisted appointments by date and displays their details read-only', () => {
        const host = fixture.nativeElement as HTMLElement;
        const sections = [...host.querySelectorAll('.appointment-section')];

        expect(host.querySelector('h1')?.textContent?.trim()).toBe('My appointments');
        expect(sections.map(section => section.querySelector('h2')?.textContent?.trim()))
            .toEqual(['Today', 'Upcoming', 'Past']);
        expect(sections.map(section => section.querySelectorAll('.appointment-card').length))
            .toEqual([1, 1, 1]);
        expect(host.textContent).toContain('Exterior wash');
        expect(host.textContent).toContain('Customer Civic');
        expect(host.querySelectorAll('.appointment-card button, .appointment-card a').length).toBe(0);
        expect(api.getMyAppointments).toHaveBeenCalledOnce();
    });

    it('displays completed appointment statuses for customers', () => {
        const completed = makeAppointment(4, localDate(0, '12:00'));
        completed.status = 'COMPLETED';
        api.getMyAppointments.mockReturnValueOnce(of([completed]));
        fixture.componentInstance.loadAppointments();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('.status')?.textContent?.trim()).toBe('Completed');
    });

    it('shows an empty state in each date section when the customer has no bookings', () => {
        api.getMyAppointments.mockReturnValueOnce(of([]));
        fixture.componentInstance.loadAppointments();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelectorAll('.empty-message').length).toBe(3);
        expect(fixture.nativeElement.querySelectorAll('.appointment-card').length).toBe(0);
    });

    it('guides a customer with no profile to complete it instead of offering a retry', () => {
        api.getMyAppointments.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
        fixture.componentInstance.loadAppointments();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Customer profile required');
        expect(fixture.nativeElement.textContent).toContain('Complete it in My vehicles');
        expect(fixture.nativeElement.querySelector('a[routerLink="/customer-portal/vehicles"]')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.error-panel button')).toBeNull();
    });
});

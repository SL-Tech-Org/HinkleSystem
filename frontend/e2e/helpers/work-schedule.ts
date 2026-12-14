import { expect, type Page } from '@playwright/test';

export const friday = '2026-12-18';
export const staffUid = 'schedule-test-employee';
const email = 'employee@example.invalid';
const schedulePath = '/employee-portal/schedule';
export const cancellationPath = '**/api/appointments/1/cancellation';
type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export async function openWorkSchedule(page: Page) {
    const today = new Date('2026-12-14T15:00:00Z');
    const issuedAt = Math.floor(today.getTime() / 1000);
    const claims = Buffer.from(JSON.stringify({
        sub: staffUid, iat: issuedAt, exp: issuedAt + 3600, auth_time: issuedAt
    })).toString('base64url');
    await page.clock.setFixedTime(today);
    await page.addInitScript(() => localStorage.setItem('hinkle.language', 'en'));

    // Keep browser coverage independent of external accounts and live appointments.
    await page.route('https://identitytoolkit.googleapis.com/**/accounts:signInWithPassword?*', route =>
        route.fulfill({ json: {
            localId: staffUid, email, registered: true, expiresIn: '3600',
            idToken: 'eyJhbGciOiJub25lIn0.' + claims + '.test', refreshToken: 'test-refresh-token'
        } })
    );
    await page.route('https://identitytoolkit.googleapis.com/**/accounts:lookup?*', route =>
        route.fulfill({ json: { users: [{ localId: staffUid, email, emailVerified: true }] } })
    );
    await page.route('**/api/auth/current-user', route =>
        route.fulfill({ json: { firebaseUid: staffUid, role: 'EMPLOYEE' } })
    );

    await page.goto('/login?returnUrl=' + encodeURIComponent(schedulePath));
    await page.getByLabel('Email address').fill(email);
    await page.locator('#password').fill('schedule-test-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(url => url.pathname === schedulePath);
}

export function appointmentDetails(page: Page) {
    return page.getByRole('dialog', { name: 'Appointment details' });
}

export function confirmationDialog(page: Page) {
    return page.getByRole('dialog', { name: 'Cancel this appointment?' });
}

export async function mockSingleBooking(page: Page) {
    const appointment = booking(1, staffUid, 'Exterior Wash', '09:00', '10:00');
    await page.route('**/api/schedules/employees?*', route => route.fulfill({ json: {
        today: friday, selected: friday, from: '2026-12-14', to: '2026-12-21',
        timeZone: 'America/Toronto', appointments: [appointment], shifts: []
    } }));
    await page.route('**/api/schedules/appointments/1', route => route.fulfill({ json: {
        appointment,
        customer: { firstName: 'Alex', lastName: 'Demo' },
        vehicle: null
    } }));
    return page.locator('button.appointment');
}

export function booking(
    id: number,
    employeeId: string,
    serviceName: string,
    start: string,
    end: string
) {
    return {
        id,
        employeeId,
        startsAt: `${friday}T${start}:00`,
        endsAt: `${friday}T${end}:00`,
        status: 'CONFIRMED' as BookingStatus,
        service: { name: serviceName, englishName: serviceName },
        conflict: false
    };
}

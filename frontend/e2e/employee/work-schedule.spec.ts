import { expect, test } from '@playwright/test';
import { loginAs, requireTestCredentials } from '../helpers/rbac';

const friday = '2026-12-18';

function booking(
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
        status: 'CONFIRMED',
        service: { name: serviceName, englishName: serviceName },
        conflict: false
    };
}

test('employee opens their schedule, reads appointment details, and views other employees’ appointments', async ({ page }) => {
    requireTestCredentials('EMPLOYEE');

    const [identityResponse] = await Promise.all([
        page.waitForResponse(response =>
            response.ok() &&
            response.request().method() === 'GET' &&
            new URL(response.url()).pathname === '/api/auth/current-user'
        ),
        loginAs(page, 'EMPLOYEE')
    ]);

    const { firebaseUid } = await identityResponse.json() as {
        firebaseUid: string
    };

    await expect(page).toHaveURL(/\/employee-portal\/?$/);

    const ownBooking = booking(
        1, firebaseUid, 'Exterior Wash', '09:00', '09:20'
    );

    const otherBooking = booking(
        2, 'demo-hicham', 'Wax Application', '09:00', '09:45'
    );

    const appointments = [
        ownBooking,
        otherBooking,
        booking(3, 'demo-hicham', 'Seat Shampoo', '10:00', '11:30'),
        booking(4, 'demo-hicham', 'Rim Cleaning', '14:30', '15:15')
    ];

    await page.route(
        url => url.pathname === '/api/schedules/employees',
        route => {
            const view = new URL(
                route.request().url()
            ).searchParams.get('view');

            const from = view === 'MONTH' ? '2026-12-01'
                : view === 'DAY' ? friday : '2026-12-14';

            const to = view === 'MONTH' ? '2027-01-01'
                : view === 'DAY' ? '2026-12-19' : '2026-12-21';

            return route.fulfill({
                json: {
                    today: friday,
                    selected: friday,
                    from,
                    to,
                    timeZone: 'America/Toronto',
                    shifts: [],
                    appointments
                }
            });
        }
    );

    // Mock the employee's own appointment details.
    let detailsRequests = 0;

    await page.route('**/api/schedules/appointments/1', route => {
        detailsRequests += 1;

        if (detailsRequests === 2) {
            return route.fulfill({ status: 503 });
        }

        return route.fulfill({
            json: {
                appointment: ownBooking,
                customer: {
                    firstName: 'Alex',
                    lastName: 'Demo',
                    email: 'alex@example.invalid',
                    phoneNumber: detailsRequests === 1
                        ? '514-555-0100'
                        : '514-555-0101'
                },
                vehicle: {
                    label: 'Demo sedan',
                    type: 'CAR'
                }
            }
        });
    });

    // Mock another employee's appointment details.
    await page.route('**/api/schedules/appointments/2', route => {
        return route.fulfill({
            json: {
                appointment: otherBooking,
                customer: {
                    firstName: 'Jane',
                    lastName: 'Demo',
                    email: 'jane@example.invalid',
                    phoneNumber: '514-555-0200'
                },
                vehicle: {
                    label: 'Demo SUV',
                    type: 'SUV'
                }
            }
        });
    });

    // Navigate to the work schedule.
    await page.getByRole('navigation', { name: 'Portal navigation' })
        .getByRole('link', {
            name: 'Work Schedule',
            exact: true
        })
        .click();

    // Verify that the employee's schedule is selected by default.
    const staff = page.getByRole('combobox', { name: 'Staff' });

    await expect(staff).toHaveValue(firebaseUid);
    await expect(page.locator('.appointment')).toHaveCount(1);

    // Open the employee's own appointment.
    const ownAppointment = page.getByRole('button', {
        name: /Exterior Wash/
    });

    await ownAppointment.click();

    const details = page.getByRole('dialog', {
        name: 'Appointment details'
    });

    await expect(details).toBeVisible();

    await expect(
        details.getByText('Alex Demo', { exact: true })
    ).toBeVisible();

    await expect(
        details.getByText('514-555-0100', { exact: true })
    ).toBeVisible();

    // Verify that clicking inside the dialog does not close it.
    await expect(details.getByRole('button')).toHaveCount(1);

    await details.getByRole('heading', {
        name: 'Appointment details'
    }).click();

    await expect(details).toBeVisible();

    // Verify that clicking the backdrop closes the dialog.
    await page.mouse.click(2, 2);
    await expect(details).toBeHidden();
    await expect(ownAppointment).toBeFocused();

    // Verify that a failed request displays an error.
    await ownAppointment.click();

    await expect(details.getByRole('alert'))
        .toHaveText('Could not retrieve the appointment details.');

    await details.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    // Verify that reopening the appointment retrieves updated details.
    await ownAppointment.click();

    await expect(
        details.getByText('514-555-0101', { exact: true })
    ).toBeVisible();

    await expect(details.getByRole('alert')).toHaveCount(0);

    await details.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    // Switch to the team calendar.
    await staff.selectOption({ label: 'All staff' });

    await expect(page.locator('.appointment')).toHaveCount(4);

    // All appointments should be accessible to the employee.
    await expect(page.locator('button.appointment')).toHaveCount(4);
    await expect(page.locator('div.appointment')).toHaveCount(0);

    // Verify that an employee can open another employee's appointment.
    const otherAppointment = page.getByRole('button', {
        name: /Wax Application/
    });

    await expect(otherAppointment).toBeVisible();
    await otherAppointment.click();

    await expect(details).toBeVisible();

    await expect(
        details.getByText('Wax Application', { exact: true })
    ).toBeVisible();

    await expect(
        details.getByText('Jane Demo', { exact: true })
    ).toBeVisible();

    await expect(
        details.getByText('jane@example.invalid', { exact: true })
    ).toBeVisible();

    await expect(
        details.getByText('514-555-0200', { exact: true })
    ).toBeVisible();

    await expect(
        details.getByText('Demo SUV · SUV', { exact: true })
    ).toBeVisible();

    await expect(details.getByRole('alert')).toHaveCount(0);

    await details.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    await expect(details).toBeHidden();
    await expect(otherAppointment).toBeFocused();

    // Switch to the monthly calendar.
    await page.getByRole('button', {
        name: 'Month',
        exact: true
    }).click();

    await expect(page.locator('.month-appointment')).toHaveCount(3);

    // All displayed monthly appointments should also be accessible.
    await expect(
        page.locator('button.month-appointment')
    ).toHaveCount(3);

    // Verify that additional appointments can be accessed.
    const busyDate = page.locator('.month-cell').filter({
        has: page.getByRole('button', {
            name: 'Friday, December 18, 2026 · 4 appointments'
        })
    });

    await expect(busyDate.locator('.month-more')).toHaveText('+1');
    await busyDate.locator('.month-more').click();

    // Verify that the calendar switches to the daily view.
    await expect(page.getByRole('button', {
        name: 'Day',
        exact: true
    })).toHaveAttribute('aria-pressed', 'true');

    await expect(page.locator('.appointment')).toHaveCount(4);
    await expect(page.locator('button.appointment')).toHaveCount(4);
    await expect(staff).toHaveValue('');
});
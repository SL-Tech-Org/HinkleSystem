import { expect, test, type Page } from '@playwright/test';

const friday = '2026-12-18';
const staffUid = 'schedule-test-employee';
const email = 'employee@example.invalid';
const schedulePath = '/employee-portal/schedule';
const cancellationPath = '**/api/appointments/1/cancellation';
type BookingStatus = 'CONFIRMED' | 'PENDING' | 'COMPLETED' | 'CANCELLED';

async function openWorkSchedule(page: Page) {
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

function appointmentDetails(page: Page) {
    return page.getByRole('dialog', { name: 'Appointment details' });
}

function confirmationDialog(page: Page) {
    return page.getByRole('dialog', { name: 'Cancel this appointment?' });
}

async function mockSingleBooking(page: Page) {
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

function booking(
    id: number,
    employeeId: string,
    serviceName: string,
    start: string,
    end: string
) {
    return {
        id,
        assignedEmployeeIds: employeeId ? [employeeId] : [],
        unassigned: !employeeId,
        startsAt: `${friday}T${start}:00`,
        endsAt: `${friday}T${end}:00`,
        status: 'CONFIRMED' as BookingStatus,
        service: { name: serviceName, englishName: serviceName },
        conflict: false
    };
}

test('mobile week keeps crowded appointment strips separate and readable', { tag: '@schedule-mobile' }, async ({ page }) => {
    const staff = [staffUid, 'demo-hicham', 'demo-abdellatif', 'demo-samir', 'demo-kader'];
    const appointments = staff.map((employeeId, index) =>
        booking(index + 1, employeeId, 'Exterior Wash', '09:00', '09:30'));
    appointments.push(booking(6, 'demo-hicham', 'Wax Application', '10:00', '10:30'));
    await page.route('**/api/schedules/employees?*', route => route.fulfill({ json: {
            today: friday, selected: friday, from: '2026-12-14', to: '2026-12-21',
            timeZone: 'America/Toronto', appointments, shifts: [],
            staffNames: {
                'demo-hicham': 'Hicham',
                'demo-abdellatif': 'Abdellatif',
                'demo-samir': 'Samir',
                'demo-kader': 'Kader'
            }
        } }));
    await page.route('**/api/schedules/appointments/2', route => route.fulfill({
        json: { appointment: appointments[1], customer: null, vehicle: null }
    }));
    await openWorkSchedule(page);
    await page.getByRole('combobox', { name: 'Staff' }).selectOption('');

    const strips = page.getByRole('button', { name: /Exterior Wash/ });
    await expect(strips).toHaveCount(5);
    const hicham = strips.filter({ has: page.locator('.appointment-staff', { hasText: /^\s*Hicham\s*$/ }) });
    await expect(hicham.locator('.appointment-service')).toBeVisible();
    await expect(hicham.locator('.appointment-staff')).toBeHidden();
    expect(await page.locator('.week-scroll').evaluate(calendar => calendar.scrollWidth > calendar.clientWidth)).toBe(true);
    const lanes = await strips.evaluateAll(cards => cards.map(card => {
        const { left, top, right } = card.getBoundingClientRect();
        return { left, top, right };
    }));
    for (const [index, lane] of lanes.entries()) {
        expect(lane.top).toBe(lanes[0].top);
        if (index > 0) expect(lane.left).toBeGreaterThanOrEqual(lanes[index - 1].right);
    }

    const fullCard = page.getByRole('button', { name: /Wax Application/ });
    await expect(fullCard.locator('.appointment-service')).toBeVisible();
    await expect(fullCard.locator('.appointment-staff')).toHaveText('Hicham');
    await expect(fullCard.locator('.appointment-staff')).toBeVisible();

    await hicham.tap();
    await expect(appointmentDetails(page)).toBeVisible();
});

test('employee cancels a booking and sees the new status and version history on desktop', { tag: '@schedule-desktop' }, async ({ page }) => {
    const firebaseUid = staffUid;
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
                    label: detailsRequests === 1 ? 'Demo sedan' : 'Updated sedan',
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

    await openWorkSchedule(page);

    // Verify that the employee's schedule is selected by default.
    const staff = page.getByRole('combobox', { name: 'Staff' });

    await expect(staff).toHaveValue(firebaseUid);
    await expect(page.locator('.appointment')).toHaveCount(1);

    // Open the employee's own appointment.
    const ownAppointment = page.getByRole('button', {
        name: /Exterior Wash/
    });

    await ownAppointment.click();

    const details = appointmentDetails(page);

    await expect(details).toBeVisible();

    await expect(
        details.getByText('Alex Demo', { exact: true })
    ).toBeVisible();

    await expect(
        details.getByText('514-555-0100', { exact: true })
    ).toHaveCount(0);
    await expect(details.getByText('alex@example.invalid', { exact: true })).toHaveCount(0);
    await expect(details.locator('summary').filter({ hasText: 'Customer information' })).toHaveCount(0);
    await details.locator('summary').filter({ hasText: 'Vehicle information' }).click();
    await expect(details.getByText('Demo sedan', { exact: true })).toBeVisible();

    // Verify that clicking inside the dialog does not close it.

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

    await details.locator('summary').filter({ hasText: 'Vehicle information' }).click();
    await expect(details.getByText('Updated sedan', { exact: true })).toBeVisible();
    await expect(details.getByText('Demo sedan', { exact: true })).toHaveCount(0);
    await expect(
        details.getByText('514-555-0101', { exact: true })
    ).toHaveCount(0);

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
    ).toHaveCount(0);

    await expect(
        details.getByText('514-555-0200', { exact: true })
    ).toHaveCount(0);

    await details.locator('summary').filter({ hasText: 'Vehicle information' }).click();
    await expect(details.getByText('Demo SUV', { exact: true })).toBeVisible();
    await expect(details.getByText('SUV', { exact: true })).toBeVisible();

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

    const reason = 'Customer called to cancel';
    const created = {
        previousStatus: null, newStatus: 'CONFIRMED', version: 0,
        reason: 'Appointment created', changedBy: 'customer-test', changedAt: '2026-12-10T14:00:00Z'
    };
    const cancelled = {
        previousStatus: 'CONFIRMED', newStatus: 'CANCELLED', version: 1,
        reason, changedBy: staffUid, changedAt: '2026-12-14T15:00:00Z'
    };
    await page.route(cancellationPath, async route => {
        expect(route.request().method()).toBe('POST');
        expect(route.request().postDataJSON()).toEqual({ reason });
        ownBooking.status = 'CANCELLED';
        await route.fulfill({ json: cancelled });
    });
    await page.route('**/api/appointments/1/history', route => route.fulfill({ json: [created, cancelled] }));

    await ownAppointment.click();
    await details.getByRole('button', { name: 'Cancel appointment', exact: true }).click();
    const confirmation = confirmationDialog(page);
    const confirm = confirmation.getByRole('button', { name: 'Confirm cancellation' });
    await expect(confirmation.getByText('Alex Demo', { exact: true })).toBeVisible();
    await expect(confirm).toBeDisabled();
    await confirmation.getByLabel('Reason for cancellation').fill('  ' + reason + '  ');
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(confirmation).toBeHidden();
    await expect(details).toBeHidden();
    await expect(ownAppointment).toHaveAttribute('data-status', 'CANCELLED');
    await expect(ownAppointment.getByText('Cancelled', { exact: true })).toBeVisible();
    await ownAppointment.click();
    await expect(details.getByText('Cancelled', { exact: true })).toBeVisible();
    await expect(details.getByRole('button', { name: 'Cancel appointment', exact: true })).toHaveCount(0);
    await details.getByRole('button', { name: 'Version history' }).click();
    await expect(details.getByText('Version 0', { exact: true })).toBeVisible();
    await expect(details.getByText('Version 1', { exact: true })).toBeVisible();
    await expect(details.getByText('Cancellation reason: ' + reason, { exact: true })).toBeVisible();
});

test('failed cancellation leaves the booking in its occupied slot on desktop', { tag: '@schedule-desktop' }, async ({ page }) => {
    const appointment = await mockSingleBooking(page);
    await openWorkSchedule(page);
    await expect(appointment).toHaveAttribute('data-status', 'CONFIRMED');
    const originalSlot = await appointment.boundingBox();
    await page.route(cancellationPath, route => route.fulfill({ status: 503 }));

    await appointment.click();
    const details = appointmentDetails(page);
    await details.getByRole('button', { name: 'Cancel appointment', exact: true }).click();
    const confirmation = confirmationDialog(page);
    const reason = confirmation.getByLabel('Reason for cancellation');
    await reason.fill('Customer called to cancel');
    await confirmation.getByRole('button', { name: 'Confirm cancellation' }).click();

    await expect(confirmation.getByRole('alert')).toHaveText('Could not cancel the appointment. Please try again.');
    await expect(reason).toHaveValue('Customer called to cancel');
    const cancel = details.getByRole('button', { name: 'Cancel appointment', exact: true });
    await page.keyboard.press('Escape');
    await expect(confirmation).toBeHidden();
    await expect(cancel).toBeFocused();
    await expect(details.locator('.status-badge')).toHaveText('Confirmed');
    await details.getByRole('button', { name: 'Close', exact: true }).click();

    await expect(appointment).toHaveAttribute('data-status', 'CONFIRMED');
    expect(await appointment.boundingBox()).toEqual(originalSlot);
});

test('mobile confirmation fits the screen and keeping the appointment sends no request', { tag: '@schedule-mobile' }, async ({ page }) => {
    const appointment = await mockSingleBooking(page);
    let cancellationRequests = 0;
    await page.route(cancellationPath, route => {
        cancellationRequests += 1;
        return route.fulfill({ status: 503 });
    });

    await openWorkSchedule(page);
    await appointment.tap();
    const details = appointmentDetails(page);
    await details.getByRole('button', { name: 'Cancel appointment', exact: true }).tap();
    const confirmation = confirmationDialog(page);
    await expect(confirmation).toBeVisible();
    const box = await confirmation.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    const confirm = confirmation.getByRole('button', { name: 'Confirm cancellation' });
    await expect(confirm).toBeDisabled();
    await confirmation.getByLabel('Reason for cancellation').fill('Customer called to cancel');
    await expect(confirm).toBeEnabled();
    await confirmation.getByRole('button', { name: 'Keep appointment' }).tap();

    await expect(confirmation).toBeHidden();
    await expect(details.locator('.status-badge')).toHaveText('Confirmed');
    expect(cancellationRequests).toBe(0);
});

test('employee can update a booking status on desktop and mobile', async ({ page }) => {
        const appointment = await mockSingleBooking(page);
    let statusBody: { status: BookingStatus } | undefined;
    let scheduleStatus: BookingStatus = 'CONFIRMED';
    const scheduledAppointment = booking(1, staffUid, 'Exterior Wash', '09:00', '10:00');

    await page.route('**/api/schedules/employees?*', route => route.fulfill({ json: {
        today: friday, selected: friday, from: '2026-12-14', to: '2026-12-21',
        timeZone: 'America/Toronto', appointments: [{ ...scheduledAppointment, status: scheduleStatus }], shifts: []
    } }));

    await page.route('**/api/appointments/1/status', async route => {
        statusBody = route.request().postDataJSON() as { status: BookingStatus };
        scheduleStatus = statusBody.status;
        return route.fulfill({ json: {
            previousStatus: 'CONFIRMED', newStatus: statusBody.status, version: 1,
            reason: 'Status updated by staff', changedBy: staffUid,
            changedAt: '2026-12-18T15:00:00Z'
        } });
    });

    await openWorkSchedule(page);
    await appointment.click();
    const details = appointmentDetails(page);
    await expect(details.locator('.status-badge')).toHaveText('Confirmed');
    await details.getByLabel('Update status').selectOption('COMPLETED');
    await details.getByRole('button', { name: 'Save status' }).click();

    await expect.poll(() => statusBody?.status).toBe('COMPLETED');
    await expect(details.locator('.status-badge')).toHaveText('Completed');
    await expect(appointment).toHaveAttribute('data-status', 'COMPLETED');
});

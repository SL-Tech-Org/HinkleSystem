import { expect, test, type Page } from '@playwright/test';

const friday = '2026-12-18';

const ownerUid = 'assignment-test-owner';
const employeeOneUid = 'assignment-test-employee-one';
const employeeTwoUid = 'assignment-test-employee-two';

type StaffRole = 'OWNER' | 'EMPLOYEE';

type Appointment = {
    id: number;
    assignedEmployeeIds: string[];
    unassigned: boolean;
    startsAt: string;
    endsAt: string;
    status: 'CONFIRMED';
    service: {
        name: string;
        englishName: string;
    };
    conflict: boolean;
};

const staff = [
    {
        employeeId: ownerUid,
        firstName: 'Morgan',
        lastName: 'Owner'
    },
    {
        employeeId: employeeOneUid,
        firstName: 'Alex',
        lastName: 'Demo'
    },
    {
        employeeId: employeeTwoUid,
        firstName: 'Sam',
        lastName: 'Demo'
    }
];

function booking(
    id: number,
    assignedEmployeeIds: string[],
    serviceName: string,
    start: string,
    end: string
): Appointment {
    return {
        id,
        assignedEmployeeIds,
        unassigned: assignedEmployeeIds.length === 0,
        startsAt: `${friday}T${start}:00`,
        endsAt: `${friday}T${end}:00`,
        status: 'CONFIRMED',
        service: {
            name: serviceName,
            englishName: serviceName
        },
        conflict: false
    };
}

async function openWorkSchedule(
    page: Page,
    role: StaffRole = 'OWNER'
): Promise<void> {
    const firebaseUid = role === 'OWNER'
        ? ownerUid
        : employeeOneUid;

    const email = role === 'OWNER'
        ? 'owner@example.invalid'
        : 'employee@example.invalid';

    const schedulePath = role === 'OWNER'
        ? '/owner-portal/schedule'
        : '/employee-portal/schedule';

    const today = new Date('2026-12-14T15:00:00Z');
    const issuedAt = Math.floor(today.getTime() / 1000);

    const claims = Buffer.from(JSON.stringify({
        sub: firebaseUid,
        iat: issuedAt,
        exp: issuedAt + 3600,
        auth_time: issuedAt
    })).toString('base64url');

    await page.clock.setFixedTime(today);

    await page.addInitScript(() =>
        localStorage.setItem('hinkle.language', 'en')
    );

    await page.route(
        'https://identitytoolkit.googleapis.com/**/accounts:signInWithPassword?*',
        route => route.fulfill({
            json: {
                localId: firebaseUid,
                email,
                registered: true,
                expiresIn: '3600',
                idToken: 'eyJhbGciOiJub25lIn0.' + claims + '.test',
                refreshToken: 'test-refresh-token'
            }
        })
    );

    await page.route(
        'https://identitytoolkit.googleapis.com/**/accounts:lookup?*',
        route => route.fulfill({
            json: {
                users: [{
                    localId: firebaseUid,
                    email,
                    emailVerified: true
                }]
            }
        })
    );

    await page.route('**/api/auth/current-user', route =>
        route.fulfill({
            json: {
                firebaseUid,
                role
            }
        })
    );

    await page.goto('/login?returnUrl=' + encodeURIComponent(schedulePath));

    await page.getByLabel('Email address').fill(email);
    await page.locator('#password').fill('assignment-test-password');

    await page.getByRole('button', {
        name: 'Sign in',
        exact: true
    }).click();

    await expect(page).toHaveURL(url => url.pathname === schedulePath);
}

function appointmentDetails(page: Page) {
    return page.getByRole('dialog', {
        name: 'Appointment details'
    });
}

async function openAppointment(page: Page, serviceName: string) {
    await page.getByRole('button', {
        name: new RegExp(serviceName)
    }).click();

    const dialog = appointmentDetails(page);

    await expect(dialog).toBeVisible();

    return dialog;
}

async function openAppointmentForAssignment(page: Page, serviceName: string) {
    const dialog = await openAppointment(page, serviceName);
    const editor = dialog.locator('details.assignment-editor');
    await expect(editor).toHaveJSProperty('open', false);
    await editor.locator('summary').click();
    await expect(editor).toHaveJSProperty('open', true);
    return dialog;
}

async function mockAssignments(
    page: Page,
    appointments: Appointment[]
) {
    const saveRequests: {
        appointmentId: number;
        employeeIds: string[];
    }[] = [];

    let optionRequests = 0;

    function hasConflict(
        appointment: Appointment,
        employeeId: string
    ): boolean {
        return appointments.some(other =>
            other.id !== appointment.id
            && other.assignedEmployeeIds.includes(employeeId)
            && other.startsAt < appointment.endsAt
            && other.endsAt > appointment.startsAt
        );
    }

    await page.route(
        url => url.pathname === '/api/schedules/employees',
        route => route.fulfill({
            json: {
                today: friday,
                selected: friday,
                from: '2026-12-14',
                to: '2026-12-21',
                timeZone: 'America/Toronto',
                appointments,
                shifts: [],
                staffNames: {
                    [ownerUid]: 'Morgan Owner',
                    [employeeOneUid]: 'Alex Demo',
                    [employeeTwoUid]: 'Sam Demo'
                }
            }
        })
    );

    await page.route(
        url => /^\/api\/schedules\/appointments\/\d+$/.test(url.pathname),
        route => {
            const id = Number(
                new URL(route.request().url()).pathname.split('/').pop()
            );

            const appointment = appointments.find(item => item.id === id);

            if (!appointment) {
                return route.fulfill({ status: 404 });
            }

            return route.fulfill({
                json: {
                    appointment,
                    customer: {
                        firstName: 'Taylor',
                        lastName: 'Customer',
                        email: 'customer@example.invalid',
                        phoneNumber: '514-555-0100'
                    },
                    vehicle: {
                        label: 'Demo sedan',
                        type: 'CAR'
                    }
                }
            });
        }
    );

    await page.route(
        url => /^\/api\/appointments\/\d+\/employees$/.test(url.pathname),
        route => {
            const request = route.request();

            const id = Number(
                new URL(request.url()).pathname.split('/')[3]
            );

            const appointment = appointments.find(item => item.id === id);

            if (!appointment) {
                return route.fulfill({ status: 404 });
            }

            if (request.method() === 'GET') {
                optionRequests += 1;

                return route.fulfill({
                    json: staff.map(employee => ({
                        ...employee,
                        available: !hasConflict(
                            appointment,
                            employee.employeeId
                        ),
                        assigned: appointment.assignedEmployeeIds.includes(
                            employee.employeeId
                        )
                    }))
                });
            }

            if (request.method() === 'PUT') {
                const body = request.postDataJSON() as {
                    employeeIds: string[];
                };

                saveRequests.push({
                    appointmentId: id,
                    employeeIds: body.employeeIds
                });

                const conflictingEmployee = body.employeeIds.find(
                    employeeId => hasConflict(appointment, employeeId)
                );

                if (conflictingEmployee) {
                    return route.fulfill({
                        status: 409,
                        json: {
                            message: 'Employee already has an overlapping appointment.'
                        }
                    });
                }

                appointment.assignedEmployeeIds = [
                    ...body.employeeIds
                ];

                appointment.unassigned = body.employeeIds.length === 0;

                return route.fulfill({
                    json: {
                        appointmentId: appointment.id,
                        assignedEmployeeIds: appointment.assignedEmployeeIds,
                        unassigned: appointment.unassigned
                    }
                });
            }

            return route.fulfill({ status: 405 });
        }
    );

    return {
        saveRequests,
        getOptionRequests: () => optionRequests
    };
}

test('owner assigns multiple employees to an unassigned appointment', async ({ page }) => {
    const appointment = booking(
        1, [], 'Exterior Wash', '09:00', '09:30'
    );

    const state = await mockAssignments(page, [appointment]);

    await openWorkSchedule(page);

    const staffFilter = page.getByRole('combobox', {
        name: 'Staff'
    });

    await staffFilter.selectOption({ label: 'Unassigned' });

    await expect(page.locator('button.appointment')).toHaveCount(1);

    const dialog = await openAppointmentForAssignment(page, 'Exterior Wash');

    await expect(dialog.locator('.unassigned-staff'))
        .toHaveText('Unassigned');

    await dialog.locator('summary').filter({ hasText: 'Customer information' }).click();
    await expect(dialog.getByText('customer@example.invalid', { exact: true })).toBeVisible();
    await expect(dialog.getByText('514-555-0100', { exact: true })).toBeVisible();
    await dialog.locator('summary').filter({ hasText: 'Customer information' }).click();

    const ownerCheckbox = dialog.getByRole('checkbox', {
        name: /Morgan Owner/
    });

    const employeeCheckbox = dialog.getByRole('checkbox', {
        name: /Alex Demo/
    });

    const save = dialog.getByRole('button', {
        name: 'Save assignments',
        exact: true
    });

    await expect(ownerCheckbox).toBeEnabled();
    await expect(employeeCheckbox).toBeEnabled();
    await expect(save).toBeDisabled();

    await ownerCheckbox.check();
    await employeeCheckbox.check();

    await expect(save).toBeEnabled();
    await save.click();

    await expect(dialog.locator('.assignment-success'))
        .toContainText('Employee assignments saved successfully.');

    expect(state.saveRequests).toEqual([{
        appointmentId: 1,
        employeeIds: [ownerUid, employeeOneUid]
    }]);

    await dialog.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    await expect(page.locator('button.appointment')).toHaveCount(0);

    await page.reload();

    await staffFilter.selectOption({ label: 'All staff' });

    const reopened = await openAppointmentForAssignment(page, 'Exterior Wash');

    await expect(reopened.getByRole('checkbox', {
        name: /Morgan Owner/
    })).toBeChecked();

    await expect(reopened.getByRole('checkbox', {
        name: /Alex Demo/
    })).toBeChecked();
});

test('owner replaces an assigned employee and the schedules are refreshed', async ({ page }) => {
    const appointment = booking(
        1, [employeeOneUid], 'Exterior Wash', '09:00', '09:30'
    );

    const state = await mockAssignments(page, [appointment]);

    await openWorkSchedule(page);

    const dialog = await openAppointmentForAssignment(page, 'Exterior Wash');

    const firstEmployee = dialog.getByRole('checkbox', {
        name: /Alex Demo/
    });

    const secondEmployee = dialog.getByRole('checkbox', {
        name: /Sam Demo/
    });

    await expect(firstEmployee).toBeChecked();
    await expect(secondEmployee).not.toBeChecked();

    await firstEmployee.uncheck();
    await secondEmployee.check();

    await dialog.getByRole('button', {
        name: 'Save assignments',
        exact: true
    }).click();

    await expect(dialog.locator('.assignment-success')).toBeVisible();

    expect(state.saveRequests).toEqual([{
        appointmentId: 1,
        employeeIds: [employeeTwoUid]
    }]);

    await dialog.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    const staffFilter = page.getByRole('combobox', {
        name: 'Staff'
    });

    await staffFilter.selectOption(employeeOneUid);

    await expect(page.locator('button.appointment')).toHaveCount(0);

    await staffFilter.selectOption(employeeTwoUid);

    await expect(page.locator('button.appointment')).toHaveCount(1);

    const reopened = await openAppointmentForAssignment(page, 'Exterior Wash');

    await expect(reopened.getByRole('checkbox', {
        name: /Alex Demo/
    })).not.toBeChecked();

    await expect(reopened.getByRole('checkbox', {
        name: /Sam Demo/
    })).toBeChecked();
});

test('owner removes all employees and the appointment becomes unassigned', async ({ page }) => {
    const appointment = booking(
        1,
        [employeeOneUid, employeeTwoUid],
        'Exterior Wash',
        '09:00',
        '09:30'
    );

    const state = await mockAssignments(page, [appointment]);

    await openWorkSchedule(page);

    const dialog = await openAppointmentForAssignment(page, 'Exterior Wash');

    await dialog.getByRole('checkbox', {
        name: /Alex Demo/
    }).uncheck();

    await dialog.getByRole('checkbox', {
        name: /Sam Demo/
    }).uncheck();

    await dialog.getByRole('button', {
        name: 'Save assignments',
        exact: true
    }).click();

    await expect(dialog.locator('.assignment-success')).toBeVisible();

    expect(state.saveRequests).toEqual([{
        appointmentId: 1,
        employeeIds: []
    }]);

    await expect(dialog.locator('.unassigned-staff'))
        .toHaveText('Unassigned');

    await expect(dialog.locator('.status-badge'))
        .toHaveText('Confirmed');

    await dialog.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    await page.reload();

    await page.getByRole('combobox', {
        name: 'Staff'
    }).selectOption({ label: 'Unassigned' });

    await expect(page.locator('button.appointment')).toHaveCount(1);
});

test('owner cannot assign conflicting employees and a rejected save preserves previous assignments', async ({ page }) => {
    const firstAppointment = booking(
        1,
        [employeeOneUid],
        'Exterior Wash',
        '09:00',
        '09:30'
    );

    const overlappingAppointment = booking(
        2,
        [employeeTwoUid],
        'Wax Application',
        '09:15',
        '09:45'
    );

    const state = await mockAssignments(page, [
        firstAppointment,
        overlappingAppointment
    ]);

    await openWorkSchedule(page);

    const dialog = await openAppointmentForAssignment(page, 'Exterior Wash');

    const firstEmployee = dialog.getByRole('checkbox', {
        name: /Alex Demo/
    });

    const conflictingEmployee = dialog.getByRole('checkbox', {
        name: /Sam Demo/
    });

    const ownerCheckbox = dialog.getByRole('checkbox', {
        name: /Morgan Owner/
    });

    await expect(firstEmployee).toBeChecked();
    await expect(conflictingEmployee).toBeDisabled();
    await expect(ownerCheckbox).toBeEnabled();

    await firstEmployee.uncheck();
    await ownerCheckbox.check();

    // Simulate availability changing after the options were loaded.
    overlappingAppointment.assignedEmployeeIds.push(ownerUid);

    await dialog.getByRole('button', {
        name: 'Save assignments',
        exact: true
    }).click();

    await expect(
        dialog.locator('.assignment-editor [role="alert"]')
    ).toContainText('An employee already has an overlapping appointment.');

    await expect(dialog.locator('.assignment-success')).toHaveCount(0);

    expect(state.saveRequests).toEqual([{
        appointmentId: 1,
        employeeIds: [ownerUid]
    }]);

    await dialog.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    const reopened = await openAppointmentForAssignment(page, 'Exterior Wash');

    await expect(reopened.getByRole('checkbox', {
        name: /Alex Demo/
    })).toBeChecked();

    await expect(reopened.getByRole('checkbox', {
        name: /Morgan Owner/
    })).not.toBeChecked();
});

test('employee can view assigned work but cannot manage assignments', async ({ page }) => {
    const state = await mockAssignments(page, [
        booking(
            1,
            [employeeOneUid],
            'Exterior Wash',
            '09:00',
            '09:30'
        ),
        booking(
            2,
            [employeeTwoUid],
            'Wax Application',
            '10:00',
            '10:30'
        ),
        booking(
            3,
            [],
            'Interior Wash',
            '11:00',
            '11:30'
        )
    ]);

    await openWorkSchedule(page, 'EMPLOYEE');

    const staffFilter = page.getByRole('combobox', {
        name: 'Staff'
    });

    await expect(staffFilter).toHaveValue(employeeOneUid);

    await expect(page.locator('button.appointment')).toHaveCount(1);

    const dialog = await openAppointment(page, 'Exterior Wash');

    await expect(dialog.getByText('Taylor Customer', {
        exact: true
    })).toBeVisible();

    await expect(dialog.locator('summary').filter({ hasText: 'Customer information' })).toHaveCount(0);
    await expect(dialog.getByText('customer@example.invalid', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('514-555-0100', { exact: true })).toHaveCount(0);
    await expect(dialog.locator('.assignment-editor')).toHaveCount(0);

    await expect(dialog.getByRole('button', {
        name: 'Save assignments',
        exact: true
    })).toHaveCount(0);

    await dialog.getByRole('button', {
        name: 'Close',
        exact: true
    }).click();

    await staffFilter.selectOption({ label: 'All staff' });

    await expect(page.locator('button.appointment')).toHaveCount(3);

    const otherAppointment = await openAppointment(page, 'Wax Application');

    await expect(otherAppointment.locator('.assignment-editor'))
        .toHaveCount(0);

    expect(state.getOptionRequests()).toBe(0);
    expect(state.saveRequests).toHaveLength(0);
});

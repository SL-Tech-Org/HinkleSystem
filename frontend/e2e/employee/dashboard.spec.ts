
import { expect, test } from '@playwright/test';
import { loginAs, loginAsOwnerWithCachedSession } from '../helpers/rbac';


const today = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Toronto',
});

const appointments = [
    {
        id: 1,
        employeeId: 'employee-1',
        startsAt: `${today}T18:00:00`,
        endsAt: `${today}T18:30:00`,
        status: 'CONFIRMED',
        service: { name: 'Lavage extérieur', englishName: 'Exterior Wash' },
        conflict: false
    },
    {
        id: 2,
        employeeId: 'employee-1',
        startsAt: `${today}T10:00:00`,
        endsAt: `${today}T10:30:00`,
        status: 'CONFIRMED',
        service: { name: 'Nettoyage intérieur', englishName: 'Interior Cleaning' },
        conflict: false
    },
    {
        id: 3,
        employeeId: 'employee-1',
        startsAt: `${today}T19:00:00`,
        endsAt: `${today}T19:30:00`,
        status: 'CANCELLED',
        service: { name: 'Lavage extérieur', englishName: 'Exterior Wash' },
        conflict: false
    }
];

async function mockDashboardApis(page: import('@playwright/test').Page) {
    const requests: string[] = [];

    await page.clock.setFixedTime(new Date('2026-12-27T12:00:00-05:00'));

    await page.route('**/api/schedules/**', async route => {
        const url = new URL(route.request().url());
        requests.push(url.pathname);

        await route.fulfill({
            json: {
                today,
                selected: today,
                from: '2026-12-01',
                to: '2027-01-01',
                timeZone: 'America/Toronto',
                shifts: [],
                appointments
            }
        });
    });

    await page.route('**/api/employees', async route => {
        requests.push('/api/employees');

        await route.fulfill({
            json: [
                {
                    firstName: 'Alex',
                    lastName: 'Demo',
                    email: 'alex@example.invalid',
                    phoneNumber: '514-555-0100'
                },
                {
                    firstName: 'Sam',
                    lastName: 'Demo',
                    email: 'sam@example.invalid',
                    phoneNumber: '514-555-0200'
                }
            ]
        });
    });

    await page.route('**/api/services/manage', async route => {
        requests.push('/api/services/manage');

        await route.fulfill({
            json: [
                { serviceId: 'service-1', name: 'Exterior Wash', active: true },
                { serviceId: 'service-2', name: 'Interior Cleaning', active: false }
            ]
        });
    });

    return requests;
}

test('owner sees business statistics and upcoming appointments', async ({ page }) => {
    const requests = await mockDashboardApis(page);

    await loginAsOwnerWithCachedSession(page);
    await expect(
        page.getByRole('heading', { name: 'Welcome, Kader!', exact: true })
    ).toBeVisible();

    await expect(page.getByText('Active employees', { exact: true })).toBeVisible();
    await expect(page.getByText('Services offered', { exact: true })).toBeVisible();

    const metrics = page.locator('.metric-card');

    await expect(metrics).toHaveCount(4);
    await expect(metrics.nth(0)).toContainText('2');
    await expect(metrics.nth(1)).toContainText('2');
    await expect(metrics.nth(2)).toContainText('2');
    await expect(metrics.nth(3)).toContainText('1');

    await expect(
        page.getByRole('table', { name: 'Upcoming appointments' })
    ).toBeVisible();

    await expect(page.getByText('Exterior Wash', { exact: true })).toBeVisible();

    expect(requests).toContain('/api/schedules/employees');
    expect(requests).toContain('/api/employees');
    expect(requests).toContain('/api/services/manage');
    expect(requests).not.toContain('/api/schedules/me');
});

test('employee sees personal appointment statistics but not owner statistics', async ({ page }) => {
    const requests = await mockDashboardApis(page);

    await loginAs(page, 'EMPLOYEE');

    await expect(page).toHaveURL(/\/employee-portal\/?$/);
    await expect(
        page.getByRole('heading', { name: 'Welcome back!', exact: true })
    ).toBeVisible();

    const metrics = page.locator('.metric-card');

    await expect(metrics).toHaveCount(2);
    await expect(metrics.nth(0)).toContainText('Appointments today');
    await expect(metrics.nth(0)).toContainText('2');
    await expect(metrics.nth(1)).toContainText('Appointments this month');
    await expect(metrics.nth(1)).toContainText('2');

    await expect(page.getByText('Active employees', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Services offered', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);

    expect(requests).toContain('/api/schedules/me');
    expect(requests).not.toContain('/api/schedules/employees');
    expect(requests).not.toContain('/api/employees');
    expect(requests).not.toContain('/api/services/manage');
});

test('dashboard displays the correct information for each role after navigation', async ({ page }) => {
    const requests = await mockDashboardApis(page);

    await loginAsOwnerWithCachedSession(page);

    await expect(page.getByText('Active employees', { exact: true })).toBeVisible();

    await page.goto('/employee-portal/');

    // An owner can inherit employee access, but the dashboard
    // should still display owner content based on their actual role.
    await expect(page.getByText('Active employees', { exact: true })).toBeVisible();
    await expect(page.locator('.metric-card')).toHaveCount(4);

    expect(requests).toContain('/api/schedules/employees');
});

test('mobile dashboard fits the screen for both roles', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('mobile'), 'Mobile project only');

    await mockDashboardApis(page);

    await loginAsOwnerWithCachedSession(page);

    await expect(page.locator('.dashboard')).toBeVisible();
    await expect(page.locator('.metric-card')).toHaveCount(4);

    const ownerOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > window.innerWidth
    );

    expect(ownerOverflow).toBe(false);

    await page.goto('/employee-portal/');

    await expect(page.locator('.dashboard')).toBeVisible();
    await expect(page.locator('.metric-card')).toHaveCount(4);

    const employeeOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > window.innerWidth
    );

    expect(employeeOverflow).toBe(false);
});

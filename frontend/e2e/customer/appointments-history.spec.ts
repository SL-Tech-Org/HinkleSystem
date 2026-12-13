import { test, expect } from '@playwright/test';
import { loginAs, requireTestCredentials } from '../helpers/rbac';

test('guest cannot open the customer appointment history', async ({ page }) => {
    await page.goto('/customer-portal/appointments');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);
});

test('customer can view the three read-only appointment sections on one page', async ({ page }) => {
    requireTestCredentials('CUSTOMER');

    const identityRequest = page.waitForRequest(request =>
        request.url().endsWith('/api/auth/current-user') && request.method() === 'GET');
    await loginAs(page, 'CUSTOMER');
    const authorization = await (await identityRequest).headerValue('authorization');
    if (!authorization) throw new Error('The authenticated request did not contain a bearer token.');

    const headers = { Authorization: authorization };
    const existing = await page.request.get('/api/customers/me/vehicles', { headers });
    if (existing.status() === 404) {
        const registration = await page.request.post('/api/customers/register', {
            headers,
            data: { firstName: 'Appointment', lastName: 'Viewer', phoneNumber: '5145550100' },
        });
        expect(registration.ok()).toBeTruthy();
    } else {
        expect(existing.ok()).toBeTruthy();
    }

    await page.goto('/customer-portal/appointments');
    await expect(page.getByRole('heading', { name: 'My appointments', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Upcoming', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Past', exact: true })).toBeVisible();
    await expect(page.locator('.appointment-card button, .appointment-card a')).toHaveCount(0);
});

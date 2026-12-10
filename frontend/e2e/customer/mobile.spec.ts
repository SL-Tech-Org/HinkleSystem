import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test('appointment availability is usable on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This check targets a phone viewport');

    await page.route('**/api/customers/me/vehicles', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
                {
                    vehicleId: 'b1000000-0000-4000-8000-000000000001',
                    label: 'Daily car',
                    vehicleType: 'CAR',
                },
            ]),
        }),
    );
    await page.route('**/api/appointments/availability/services', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
                {
                    id: 'a1000000-0000-4000-8000-000000000001',
                    name: 'Exterior Wash',
                    summary: 'Hand wash the exterior.',
                    description: 'A detailed exterior hand wash.',
                    inclusions: ['Rinse the vehicle'],
                    durationMinutes: 20,
                    minDuration: 10,
                    maxDuration: 20,
                },
            ]),
        }),
    );
    await page.route('**/api/appointments/availability?*', (route) => {
        const requestUrl = new URL(route.request().url());
        const date = requestUrl.searchParams.get('date')!;
        return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                serviceId: requestUrl.searchParams.get('serviceId'),
                date,
                durationMinutes: 20,
                slots: [
                    {
                        startsAt: `${date}T09:00:00`,
                        endsAt: `${date}T09:20:00`,
                        available: true,
                        availableCapacity: 1,
                    },
                ],
            }),
        });
    });

    await loginAs(page, 'CUSTOMER');
    await page.goto('/appointments/availability');

    await expect(page.getByRole('heading', { name: 'Select date and time' })).toBeVisible();
    await expect(page.getByLabel('Service')).toBeVisible();
    await expect(page.getByLabel('Saved vehicle')).toHaveCount(0);
    await expect(page.locator('.time')).toHaveCount(1);
    await expect(page.locator('.time').first()).toBeVisible();

    await page.locator('.time').first().click();
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible();
    await expect(page.getByLabel('Saved vehicle')).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
});

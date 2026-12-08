import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';
test('customer can view availability and select an available appointment slot', async ({
    page
}) => {
    const availabilityRequests: URL[] = [];

    await page.route('**/api/appointments/availability/services', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
                {
                    id: 'a1000000-0000-4000-8000-000000000001',
                    name: 'Exterior wash',
                    durationMinutes: 30,
                    minDuration: 20,
                    maxDuration: 30
                },
                {
                    id: 'a1000000-0000-4000-8000-000000000002',
                    name: 'Interior cleaning',
                    durationMinutes: 45
                }
            ])
        })
    );
    await page.route('**/api/appointments/availability?*', (route) => {
        const requestUrl = new URL(route.request().url());
        availabilityRequests.push(requestUrl);
        const date = requestUrl.searchParams.get('date')!;
        return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                serviceId: requestUrl.searchParams.get('serviceId'),
                date,
                durationMinutes:
                    requestUrl.searchParams.get('serviceId') ===
                    'a1000000-0000-4000-8000-000000000001'
                        ? 30
                        : 45,
                slots: [
                    {
                        startsAt: `${date}T09:00:00`,
                        endsAt: `${date}T09:30:00`,
                        available: true,
                        availableCapacity: 1
                    },
                    {
                        startsAt: `${date}T09:30:00`,
                        endsAt: `${date}T10:00:00`,
                        available: false,
                        availableCapacity: 0
                    }
                ]
            })
        });
    });

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/');

    await page.goto('/appointments/availability');
    await expect(page.getByRole('heading', { name: 'Select date and time' })).toBeVisible();
    await expect(page.locator('.time')).toHaveCount(2);
    await expect(page.locator('.summary-card')).toContainText('20–30 min');
    await expect(page.locator('.time').nth(0)).toBeEnabled();
    await expect(page.locator('.time').nth(1)).toBeDisabled();

    const initialDate = availabilityRequests.at(-1)?.searchParams.get('date');
    await page.getByLabel('Service').selectOption('a1000000-0000-4000-8000-000000000002');
    await expect
        .poll(() => availabilityRequests.at(-1)?.searchParams.get('serviceId'))
        .toBe('a1000000-0000-4000-8000-000000000002');
    await expect
        .poll(() => availabilityRequests.at(-1)?.searchParams.get('date'))
        .toBe(initialDate);

    await page.getByRole('button', { name: 'Next month' }).click();
    await expect
        .poll(() => availabilityRequests.at(-1)?.searchParams.get('date'))
        .not.toBe(initialDate);

    await page.locator('.time').nth(0).click();
    await expect(page.getByRole('button', { name: 'Continue to information' })).toBeEnabled();
});

import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';
test('customer can book an available appointment for an owned vehicle', async ({
    page
}) => {
    const availabilityRequests: URL[] = [];
    let bookingRequest: Record<string, string> | undefined;

    await page.route('**/api/customers/me/vehicles', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
                {
                    vehicleId: 'b1000000-0000-4000-8000-000000000001',
                    label: 'Daily car',
                    vehicleType: 'CAR'
                }
            ])
        })
    );
    await page.route('**/api/appointments', async (route) => {
        bookingRequest = route.request().postDataJSON() as Record<string, string>;
        return route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({
                id: 10,
                ...bookingRequest,
                endsAt: `${bookingRequest.startsAt.slice(0, 11)}09:30:00`,
                status: 'CONFIRMED'
            })
        });
    });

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
                    maxDuration: 20
                },
                {
                    id: 'a1000000-0000-4000-8000-000000000002',
                    name: 'Interior Cleaning',
                    summary: 'Clean the vehicle interior.',
                    description: 'A detailed interior clean.',
                    inclusions: ['Vacuum the vehicle'],
                    durationMinutes: 30,
                    minDuration: 20,
                    maxDuration: 30
                }
            ])
        })
    );
    await page.route('**/api/appointments/availability?*', (route) => {
        const requestUrl = new URL(route.request().url());
        availabilityRequests.push(requestUrl);
        const date = requestUrl.searchParams.get('date')!;
        const durationMinutes = requestUrl.searchParams.get('serviceId') ===
            'a1000000-0000-4000-8000-000000000001' ? 20 : 30;
        const slotEndTime = (startMinute: number) => {
            const totalMinutes = 9 * 60 + startMinute + durationMinutes;
            const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
            const minutes = String(totalMinutes % 60).padStart(2, '0');
            return `${date}T${hours}:${minutes}:00`;
        };
        return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                serviceId: requestUrl.searchParams.get('serviceId'),
                date,
                durationMinutes,
                slots: [
                    {
                        startsAt: `${date}T09:00:00`,
                        endsAt: slotEndTime(0),
                        available: true,
                        availableCapacity: 1
                    },
                    {
                        startsAt: `${date}T09:30:00`,
                        endsAt: slotEndTime(30),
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
    await expect(page.locator('.summary-card')).toContainText('10–20 min');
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
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible();
    await page.getByLabel('Saved vehicle').selectOption('b1000000-0000-4000-8000-000000000001');
    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await expect(page.getByRole('heading', { name: 'Review your appointment' })).toBeVisible();
    const confirmButton = page.getByRole('button', { name: 'Confirm appointment' });
    await expect(confirmButton).toBeEnabled();
    await confirmButton.click();
    await expect(page.getByRole('status')).toContainText('Appointment confirmed');
    expect(bookingRequest).toEqual({
        serviceId: 'a1000000-0000-4000-8000-000000000002',
        vehicleId: 'b1000000-0000-4000-8000-000000000001',
        startsAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT09:00:00$/),
    });
});


import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { loginAs, requireTestCredentials } from '../helpers/rbac';

function futureDate(days: number): string {
    const date = new Date(Date.now() + days * 86_400_000);
    return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'America/Toronto',
    }).format(date);
}

test('customer cancels an upcoming appointment and sees the saved status after reloading', async ({ page }) => {
    test.setTimeout(90_000);
    requireTestCredentials('CUSTOMER');

    const identity = page.waitForRequest(request =>
        request.url().endsWith('/api/auth/current-user') && request.method() === 'GET');

    await loginAs(page, 'CUSTOMER');

    const authorization = await (await identity).headerValue('authorization');
    expect(authorization).toBeTruthy();

    const headers = { Authorization: authorization! };

    const vehicles = await page.request.get('/api/customers/me/vehicles', { headers });

    if (vehicles.status() === 404) {
        const profile = await page.request.post('/api/customers/register', {
            headers,
            data: {
                firstName: 'Appointment',
                lastName: 'Tester',
                phoneNumber: '5145550100',
            },
        });
        expect(profile.ok()).toBe(true);
    } else {
        expect(vehicles.ok()).toBe(true);
    }

    const serviceResponse = await page.request.get(
        '/api/appointments/availability/services',
        { headers },
    );
    expect(serviceResponse.ok()).toBe(true);

    const services: Array<{ id: string }> = await serviceResponse.json();
    const date = futureDate(8);

    let bookingSlot: { serviceId: string; startsAt: string } | undefined;

    for (const service of services) {
        const response = await page.request.get(
            `/api/appointments/availability?serviceId=${service.id}&date=${date}`,
            { headers },
        );

        expect(response.ok()).toBe(true);

        const { slots }: {
            slots: Array<{ startsAt: string; available: boolean }>;
        } = await response.json();

        const slot = slots.find(candidate => candidate.available);

        if (slot) {
            bookingSlot = {
                serviceId: service.id,
                startsAt: slot.startsAt,
            };
            break;
        }
    }

    expect(bookingSlot).toBeDefined();

    const vehicle = await page.request.post('/api/customers/me/vehicles', {
        headers,
        data: {
            label: `Cancellation E2E ${randomUUID().slice(0, 8)}`,
            vehicleType: 'CAR',
        },
    });

    expect(vehicle.status()).toBe(201);

    const { vehicleId } = await vehicle.json();

    const booking = await page.request.post('/api/appointments', {
        headers,
        data: { ...bookingSlot, vehicleId },
    });

    expect(booking.status()).toBe(201);

    const { id } = await booking.json();

    await page.goto('/customer-portal/appointments');

    const upcoming = page.locator('.appointment-section').filter({
        has: page.getByRole('heading', { name: 'Upcoming', exact: true }),
    });

    const card = upcoming.locator('.appointment-card').filter({
        hasText: new RegExp(`Booking number ${id}\\b`),
    });

    await expect(card).toBeVisible();
    await expect(card).toContainText('Confirmed');

    await card.getByRole('button', {
        name: 'Cancel appointment',
    }).click();

    const dialog = page.getByRole('dialog');

    await dialog.getByLabel('I can no longer make it.').check();

    const cancellation = page.waitForResponse(response =>
        response.url().endsWith(`/api/appointments/${id}/cancellation`)
        && response.request().method() === 'POST');

    await dialog.getByRole('button', {
        name: 'Confirm cancellation',
    }).click();

    const confirmation = await cancellation;
    expect(confirmation.ok()).toBe(true);

    await expect(dialog).toBeHidden();

    await expect(page.getByRole('status')).toContainText(
        'Your appointment has been cancelled.',
    );

    await page.reload();

    await expect(card).toContainText('Cancelled');

    await expect(card.getByRole('button', {
        name: 'Cancel appointment',
    })).toHaveCount(0);
});

test('customer can cancel an appointment with a custom reason', async ({ page }) => {
    test.setTimeout(90_000);
    requireTestCredentials('CUSTOMER');

    // Use the same appointment creation setup from the first test.
    // Create a new appointment and keep its ID in `id`.

    // After creating the appointment:
    await page.goto('/customer-portal/appointments');

    const upcoming = page.locator('.appointment-section').filter({
        has: page.getByRole('heading', { name: 'Upcoming', exact: true }),
    });

    const card = upcoming.locator('.appointment-card').filter({
        hasText: new RegExp(`Booking number ${id}\\b`),
    });

    await card.getByRole('button', {
        name: 'Cancel appointment',
    }).click();

    const dialog = page.getByRole('dialog');

    await dialog.getByLabel('Other').check();

    await dialog.locator('#other-cancellation-reason')
        .fill('I have an unexpected schedule conflict.');

    const cancellation = page.waitForResponse(response =>
        response.url().endsWith(`/api/appointments/${id}/cancellation`)
        && response.request().method() === 'POST');

    await dialog.getByRole('button', {
        name: 'Confirm cancellation',
    }).click();

    const response = await cancellation;

    expect(response.ok()).toBe(true);
    expect(response.request().postDataJSON()).toEqual({
        reason: 'I have an unexpected schedule conflict.',
    });

    await page.reload();
    await expect(card).toContainText('Cancelled');
});

test('customer can close cancellation without cancelling the appointment', async ({ page }) => {
    test.setTimeout(90_000);
    requireTestCredentials('CUSTOMER');

    // Use the same appointment creation setup from the first test.
    // Create a new appointment and keep its ID in `id`.

    await page.goto('/customer-portal/appointments');

    const upcoming = page.locator('.appointment-section').filter({
        has: page.getByRole('heading', { name: 'Upcoming', exact: true }),
    });

    const card = upcoming.locator('.appointment-card').filter({
        hasText: new RegExp(`Booking number ${id}\\b`),
    });

    await card.getByRole('button', {
        name: 'Cancel appointment',
    }).click();

    const dialog = page.getByRole('dialog');

    await dialog.getByRole('button', {
        name: 'Keep appointment',
    }).click();

    await expect(dialog).toBeHidden();
    await expect(card).toContainText('Confirmed');

    await expect(card.getByRole('button', {
        name: 'Cancel appointment',
    })).toBeVisible();
});
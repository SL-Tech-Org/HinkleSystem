import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { loginAs, requireTestCredentials } from '../helpers/rbac';

function futureDate(days: number): string {
    const date = new Date(Date.now() + days * 86_400_000);
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Toronto' }).format(date);
}

test('customer reschedules a booking and sees the saved time after reloading', async ({ page }) => {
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
            data: { firstName: 'Appointment', lastName: 'Tester', phoneNumber: '5145550100' },
        });
        expect(profile.ok()).toBe(true);
    } else {
        expect(vehicles.ok()).toBe(true);
    }

    const serviceResponse = await page.request.get('/api/appointments/availability/services', { headers });
    expect(serviceResponse.ok()).toBe(true);
    const services: Array<{ id: string }> = await serviceResponse.json();
    const originalDate = futureDate(8);
    const replacementDate = futureDate(9);
    let bookingSlot: { serviceId: string; startsAt: string } | undefined;
    for (const service of services) {
        const response = await page.request.get(
            `/api/appointments/availability?serviceId=${service.id}&date=${originalDate}`, { headers },
        );
        expect(response.ok()).toBe(true);
        const { slots }: { slots: Array<{ startsAt: string; available: boolean }> } = await response.json();
        const slot = slots.find(candidate => candidate.available);
        if (slot) {
            bookingSlot = { serviceId: service.id, startsAt: slot.startsAt };
            break;
        }
    }
    expect(bookingSlot, 'Expected an available slot to create the initial booking').toBeDefined();

    const vehicle = await page.request.post('/api/customers/me/vehicles', {
        headers,
        data: { label: `Reschedule E2E ${randomUUID().slice(0, 8)}`, vehicleType: 'CAR' },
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
    const card = page.locator('.appointment-card').filter({ hasText: new RegExp(`Booking number ${id}\\b`) });
    await card.getByRole('button', { name: 'Reschedule', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('New appointment date')).toHaveValue(originalDate);
    await dialog.getByLabel('New appointment date').fill(replacementDate);
    await expect(dialog.locator('.time-wheel-option.selected')).toBeVisible();

    const saved = page.waitForResponse(response =>
        response.url().endsWith(`/api/appointments/${id}/reschedule`) && response.request().method() === 'PATCH');
    await dialog.getByRole('button', { name: 'Confirm rescheduling' }).click();
    const confirmation = await saved;
    expect(confirmation.ok()).toBe(true);
    const { startsAt } = await confirmation.json();
    expect(startsAt.slice(0, 10)).toBe(replacementDate);
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Your appointment has been successfully rescheduled.')).toBeVisible();

    await page.reload();
    await card.getByRole('button', { name: 'Reschedule', exact: true }).click();
    await expect(page.getByRole('dialog').getByLabel('New appointment date')).toHaveValue(replacementDate);
});

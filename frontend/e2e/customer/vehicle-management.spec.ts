import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { loginWithCustomerProfile } from '../helpers/customer-profile';

test('customer can edit and remove a vehicle', async ({ page }) => {
    test.setTimeout(90_000);
    const headers = await loginWithCustomerProfile(page);
    const url = '/api/customers/me/vehicles';

    const originalLabel = `Test car ${randomUUID().slice(0, 8)}`;
    const newLabel = `Updated SUV ${randomUUID().slice(0, 8)}`;
    const created = await page.request.post(url, {
        headers,
        data: { label: originalLabel, vehicleType: 'CAR' },
    });
    expect(created.status()).toBe(201);
    const { vehicleId } = await created.json();

    await page.goto('/customer-portal/vehicles');
    const card = page.locator('.vehicle-card').filter({
        has: page.getByRole('heading', { name: originalLabel, exact: true }),
    });
    await card.getByRole('button', { name: 'Edit' }).click();

    const dialog = page.getByRole('dialog', { name: 'Edit vehicle' });
    await dialog.getByLabel('Vehicle label').fill(newLabel);
    await dialog.getByLabel('Vehicle type').selectOption('SUV');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    const updatedCard = page.locator('.vehicle-card').filter({
        has: page.getByRole('heading', { name: newLabel, exact: true }),
    });
    await expect(updatedCard).toBeVisible();
    await expect(updatedCard.getByText('SUV', { exact: true })).toBeVisible();

    page.once('dialog', confirmation => void confirmation.accept());
    await updatedCard.getByRole('button', { name: 'Remove' }).click();
    await expect(updatedCard).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('heading', { name: newLabel, exact: true }))
        .toHaveCount(0);

    const vehicles = await page.request.get(url, { headers });
    expect(vehicles.status()).toBe(200);
    expect((await vehicles.json()).some(
        (vehicle: { vehicleId: string }) => vehicle.vehicleId === vehicleId
    )).toBe(false);
});

import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { loginAs, requireTestCredentials } from '../helpers/rbac';

test('guest cannot open the vehicle page', async ({ page }) => {
    await page.goto('/customer-portal/vehicles');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);
});

test('customer can add vehicles, validate required fields and reload persisted data', async ({ page }) => {
    test.setTimeout(60_000);
    requireTestCredentials('CUSTOMER');
    const identityRequest = page.waitForRequest(req =>
        req.url().endsWith('/api/auth/current-user') && req.method() === 'GET');
    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/');
    const authorization = await (await identityRequest).headerValue('authorization');
    if (!authorization) throw new Error('The authenticated request did not contain a bearer token.');
    const headers = { Authorization: authorization };
    const url = '/api/customers/me/vehicles';
    // CI uses a fresh database with an existing Firebase test identity. Register its profile
    // through the normal idempotent endpoint only if it is absent; never create a new Firebase user.
    const initial = await page.request.get(url, { headers });
    if (initial.status() === 404) {
        const registration = await page.request.post('/api/customers/register', {
            headers, data: { firstName: 'Vehicle', lastName: 'Tester', phoneNumber: '5145550100' },
        });
        expect(registration.ok()).toBeTruthy();
    } else {
        expect(initial.ok()).toBeTruthy();
    }
    await page.getByRole('button', { name: 'Account options' }).click();
    await page.getByRole('link', { name: 'My vehicles', exact: true }).click();
    await expect(page).toHaveURL(/\/customer-portal\/vehicles$/);
    await expect(page.getByRole('heading', { name: 'My vehicles', exact: true })).toBeVisible();
    await expect(page.getByText('Loading your vehicles…')).toHaveCount(0);
    const addVehicle = page.getByRole('button', { name: '+ Add vehicle', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Add a vehicle' });
    await expect(dialog).toBeHidden();
    await addVehicle.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Vehicle label')).toBeFocused();
    await dialog.getByLabel('Vehicle label').fill('Canceled draft');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(addVehicle).toBeFocused();
    await addVehicle.click();
    await expect(dialog.getByLabel('Vehicle label')).toBeEmpty();
    await dialog.getByRole('button', { name: 'Save vehicle' }).click();
    await expect(page.getByText('Enter a vehicle label between 1 and 100 characters.')).toBeVisible();
    await expect(page.getByText('Vehicle type is required.')).toBeVisible();
    const suffix = randomUUID().slice(0, 8);
    const car = `E2E Civic ${suffix}`;
    const truck = `E2E Truck ${suffix}`;
    for (const [index, label, type] of [[0, car, 'CAR'], [1, truck, 'PICKUP_TRUCK']] as const) {
        if (index) await page.getByRole('button', { name: '+ Add vehicle', exact: true }).click();
        await page.getByLabel('Vehicle label').fill(label);
        await page.getByLabel('Vehicle type').selectOption(type);
        const posted = page.waitForResponse(response => response.url().endsWith(url) && response.request().method() === 'POST');
        await page.getByRole('button', { name: 'Save vehicle' }).click();
        expect((await posted).status()).toBe(201);
        await expect(dialog).toBeHidden();
        await expect(page.getByText('Vehicle added successfully.')).toBeVisible();
        await expect(page.getByRole('heading', { name: label, exact: true })).toBeVisible();
        await expect(page.getByText('Loading your vehicles…')).toHaveCount(0);
    }
    await page.reload();
    await expect(page.getByRole('heading', { name: car, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: truck, exact: true })).toBeVisible();
    const persisted = await page.request.get(url, { headers });
    expect(persisted.status()).toBe(200);
    expect(await persisted.json()).toEqual(expect.arrayContaining([
        expect.objectContaining({ label: car, vehicleType: 'CAR' }),
        expect.objectContaining({ label: truck, vehicleType: 'PICKUP_TRUCK' }),
    ]));
});


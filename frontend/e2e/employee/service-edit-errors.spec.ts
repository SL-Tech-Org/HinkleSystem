import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

const serviceName = 'Exterior Wash';

test.beforeEach(async ({ page }) => {
    await loginAs(page, 'OWNER');
    await expect(page).toHaveURL(/\/owner-portal\/?$/);
    await page.goto('/owner-portal/services');

    await page.getByRole('button', { name: serviceName, exact: true }).click();
    await expect(page.getByRole('dialog', { name: serviceName, exact: true })).toBeVisible();
});

test('clicking the backdrop closes the service details popup', async ({ page }) => {
    const details = page.getByRole('dialog', { name: serviceName, exact: true });

    await page.mouse.click(1, 1);

    await expect(details).toBeHidden();
});

test('a reversed duration focuses the maximum duration field', async ({ page }) => {
    const details = page.getByRole('dialog', { name: serviceName, exact: true });
    await details.getByRole('button', { name: 'Edit', exact: true }).click();

    const edit = page.getByRole('dialog', { name: 'Edit service' });
    await edit.getByLabel('Minimum duration').fill('40');
    const maximum = edit.getByLabel('Maximum duration');
    await maximum.fill('20');

    await edit.getByRole('button', { name: 'Save changes' }).click();

    await expect(maximum).toBeFocused();
    await expect(edit.getByText(/maximum must be at least the minimum/i)).toBeVisible();
});

test('a rejected edit preserves the owner’s input and focuses the invalid field', async ({
                                                                                             page
                                                                                         }) => {
    const details = page.getByRole('dialog', { name: serviceName, exact: true });
    await details.getByRole('button', { name: 'Edit', exact: true }).click();

    await page.route(/\/api\/services\/[^/]+$/, async (route) => {
        if (route.request().method() !== 'PUT') {
            await route.continue();
            return;
        }

        await route.fulfill({
            status: 400,
            json: { errors: { 'prices[0].amount': 'This amount is invalid.' } }
        });
    });

    const edit = page.getByRole('dialog', { name: 'Edit service' });
    const description = edit.locator('#service-description');
    await description.fill('An unsaved description.');

    await edit.getByRole('button', { name: 'Save changes' }).click();

    await expect(edit.getByRole('alert')).toContainText('This amount is invalid.');
    await expect(edit.getByLabel('Amount (CAD)').first()).toBeFocused();
    await expect(description).toHaveValue('An unsaved description.');
});

test('a failed deactivation leaves the service active and allows a retry', async ({ page }) => {
    await page.route(/\/api\/services\/[^/]+\/deactivate$/, (route) =>
        route.fulfill({ status: 500 })
    );

    const details = page.getByRole('dialog', { name: serviceName, exact: true });
    const deactivate = details.getByRole('button', { name: 'Deactivate', exact: true });

    page.once('dialog', (confirm) => confirm.accept());
    await deactivate.click();

    await expect(details.getByRole('alert')).toContainText('Unable to deactivate');
    await expect(details.getByText('Active', { exact: true })).toBeVisible();
    await expect(deactivate).toBeEnabled();
    await expect(details.getByRole('button', { name: 'Reactivate', exact: true })).toHaveCount(0);
});
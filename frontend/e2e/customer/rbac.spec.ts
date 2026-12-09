import { test, expect } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test('Customer RBAC journey', async ({ page }) => {
    // Legacy protected routes remain guarded even though the separate UI is gone.
    await page.goto('/customer-portal');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/');
    await expect(page.locator('lib-public-navbar')).toBeVisible();
    await expect(page.locator('lib-public-footer')).toBeVisible();
    await expect(page.locator('lib-portal-layout')).toHaveCount(0);
    await expect(page.locator('.sidebar')).toHaveCount(0);

    // Direct access still checks the customer's role, without a separate portal.
    await page.goto('/customer-portal/booking');
    await expect(page).toHaveURL(/\/customer-portal\/booking\/?$/);
    await expect(page.locator('lib-public-navbar')).toBeVisible();
    await expect(page.locator('lib-portal-layout')).toHaveCount(0);

    await page.getByRole('button', { name: 'Account options' }).click();
    const account = page.locator('.account-dropdown');
    await expect(account.getByRole('button')).toHaveCount(1);
    await expect(account.getByRole('link', { name: 'My vehicles', exact: true })).toBeVisible();
    await expect(account.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
    await account.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();

    await page.goto('/customer-portal');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);
    await page.goto('/customer-portal/booking');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);
});

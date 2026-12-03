
import { test, expect } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test('Customer RBAC journey', async ({ page, isMobile }) => {

    // Guest cannot access protected portal
    await page.goto('/customer-portal');

    await expect(page).toHaveURL(/\/login(\?.*)?$/);

    // Customer can sign in
    await loginAs(page, 'CUSTOMER');

    await expect(page).toHaveURL(/\/customer-portal\/?$/);

    // Customer portal is displayed
    await expect(
        page.locator('lib-portal-layout')
    ).toBeVisible();

    // Customer can access booking
    await page.goto('/customer-portal/booking');

    await expect(page).toHaveURL(
        /\/customer-portal\/booking\/?$/
    );

    // Open sidebar on mobile
    if (isMobile) {
        await page.locator(
            '.portal-header .menu-toggle'
        ).click();
    }

    // Sign out
    await page.getByRole('button', {
        name: 'Sign Out',
        exact: true
    }).click();

    // Protected portal is no longer accessible
    await page.goto('/customer-portal');

    await expect(page).toHaveURL(/\/login(\?.*)?$/);
});

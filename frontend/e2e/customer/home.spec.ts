import { test, expect } from '@playwright/test';

test('customer homepage displays the navigation', async ({ page }, testInfo) => {
    await page.goto('/');

    await expect(
        page.getByRole('navigation')
    ).toBeVisible();

    await expect(
        page.getByRole('link', { name: 'Home', exact: true })
    ).toBeVisible();
});
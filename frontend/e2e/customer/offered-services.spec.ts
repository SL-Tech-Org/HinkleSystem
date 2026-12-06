import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('a guest can browse services and return home', async ({ page }) => {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });

    await navigation.getByRole('link', { name: 'Services', exact: true }).click();

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByText('Exterior Wash', { exact: true })).toBeVisible();

    await navigation.getByRole('link', { name: 'Home', exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
});
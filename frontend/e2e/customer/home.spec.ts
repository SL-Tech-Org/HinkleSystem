import { test, expect } from '@playwright/test';

test('customer homepage displays the navigation', async ({ page }) => {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });

    await expect(
        navigation
    ).toBeVisible();

    await expect(
        navigation.getByRole('link', { name: 'Home', exact: true })
    ).toBeVisible();
});

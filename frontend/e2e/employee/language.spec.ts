import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('staff can switch language while signing in and return in English', async ({ page, context }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible();
    await page.locator('#email').fill('employee@example.com');
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.locator('#email')).toHaveValue('employee@example.com');
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
    const nextPage = await context.newPage();
    await nextPage.goto('/login');
    await expect(nextPage.getByRole('heading', { name: 'Welcome' })).toBeVisible();
});

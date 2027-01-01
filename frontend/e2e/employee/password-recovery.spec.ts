import {test, expect} from '@playwright/test';

test('staff can open the password recovery page from sign in', async ({page}) => {
    await page.goto('/login');
    await page.getByRole('link', {name: 'Forgot password?'}).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole('button', {name: 'Send reset link'})).toBeVisible();
});

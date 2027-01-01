import {test, expect} from '@playwright/test';

test('customer can request a reset without revealing whether the account exists', async ({page}) => {
    await page.route('**/api/auth/password-reset?language=en', async route => {
        const body = route.request().postDataJSON();
        expect(body).toEqual({email: 'customer@example.com'});
        await route.fulfill({status: 204});
    });

    await page.goto('/login');
    await page.getByRole('link', {name: 'Forgot password?'}).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await page.getByLabel('Email address').fill('customer@example.com');
    await page.getByRole('button', {name: 'Send reset link'}).click();
    await expect(page.getByRole('status')).toContainText('If this address can be reset');
});

test('invalid reset link offers a new request', async ({page}) => {
    await page.goto('/reset-password?lang=en#oobCode=invalid%20code');
    await expect(page.getByRole('alert')).toContainText('invalid, expired, or has already been used');
    await expect(page.getByRole('link', {name: 'Request a new link'})).toBeVisible();
    await expect(page).toHaveURL(/\/reset-password\?lang=en$/);
});

import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {

    test('guest can access the homepage', async ({ page }) => {
        await page.goto('/');

        await expect(page.getByRole('link', {
            name: 'Sign in',
            exact: true
        })).toBeVisible();
    });

    test('user can access the login page', async ({ page }) => {
        await page.goto('/');

        await page.getByRole('link', {
            name: 'Sign in',
            exact: true
        }).click();

        await expect(page).toHaveURL(/\/login$/);
        await expect(page.getByLabel('Email address')).toBeVisible();
        await expect(page.getByLabel('Password', {
            exact: true
        })).toBeVisible();
    });

    test('invalid credentials display an error', async ({ page }) => {
        await page.goto('/login');

        await page.getByLabel('Email address')
            .fill('invalid@example.com');

        await page.getByLabel('Password', { exact: true })
            .fill('WrongPassword123');

        await page.getByRole('button', {
            name: 'Sign in',
            exact: true
        }).click();

        await expect(page.locator('.error-message')).toHaveText(
            'Invalid email or password. Please try again.'
        );
    });

    test('user can log in and log out', async ({ page }) => {
        await page.goto('/login');

        await page.getByLabel('Email address')
            .fill(process.env.CUSTOMER_TEST_EMAIL!);

        await page.getByLabel('Password', { exact: true })
            .fill(process.env.CUSTOMER_TEST_PASSWORD!);

        // Verify that the button is enabled
        await expect(page.getByRole('button', {
            name: 'Sign in',
            exact: true
        })).toBeEnabled();

        await page.getByRole('button', {
            name: 'Sign in',
            exact: true
        }).click();

        await expect(page).toHaveURL('/');

        await page.getByRole('button', {
            name: 'Account options'
        }).click();

        await page.getByRole('button', {
            name: 'Sign out',
            exact: true
        }).click();

        await expect(page.getByRole('link', {
            name: 'Sign in',
            exact: true
        })).toBeVisible();
    });
});
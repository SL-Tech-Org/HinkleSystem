import { test, expect } from '@playwright/test';

test('employee sign-in form fits and remains usable on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This check targets a phone viewport');
    await page.goto('/login');

    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
});

import { test, expect } from '@playwright/test';

test('customer registration is usable on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This check targets a phone viewport');
    await page.goto('/register');

    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await expect(page.getByLabel('First name')).toBeVisible();
    await expect(page.getByLabel('Last name')).toBeVisible();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByLabel('Phone number')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Confirm password', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('First name is required.')).toBeVisible();
    await expect(page.getByText('Last name is required.')).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
});

test('customer mobile navigation opens and closes after selection', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This check targets a phone viewport');
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Toggle navigation' });
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expect(navigation.getByRole('link', { name: 'Home', exact: true })).toBeVisible();
    await navigation.getByRole('link', { name: 'Home', exact: true }).click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
});

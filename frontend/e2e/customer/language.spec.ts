import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('first visit is French and switching preserves input, errors and the current route', async ({ page }) => {
    await page.goto('/register');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByText('Créez votre compte')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Français' })).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#firstName').fill('Camille');
    await page.locator('#email').fill('invalid');
    await expect(page.getByText('Entrez une adresse courriel valide.')).toBeVisible();
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Français' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#firstName')).toHaveValue('Camille');
    await expect(page.locator('#email')).toHaveValue('invalid');
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    await page.getByRole('link', { name: 'Log in', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
    await page.locator('#password').fill('temporary');
    await page.getByRole('button', { name: 'Français' }).click();
    await expect(page.locator('#password')).toHaveValue('temporary');
    await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible();
});

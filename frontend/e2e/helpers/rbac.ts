import { Page } from '@playwright/test';
import process from 'node:process';

export type TestRole = 'CUSTOMER' | 'EMPLOYEE' | 'OWNER';

export async function loginAs(page: Page, role: TestRole) {

    const email = process.env[`E2E_${role}_EMAIL`] || process.env[`${role}_TEST_EMAIL`];
    const password = process.env[`E2E_${role}_PASSWORD`] || process.env[`${role}_TEST_PASSWORD`];

    if (!email || !password) {
        throw new Error(`Set E2E_${role}_EMAIL and E2E_${role}_PASSWORD in the environment or frontend/.env.e2e`);
    }

    await page.goto('/login');

    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);

    await page.locator('form button[type="submit"]').click();
}

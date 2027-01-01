import { expect, Page, test } from '@playwright/test';
import process from 'node:process';

export type TestRole = 'CUSTOMER' | 'EMPLOYEE' | 'OWNER';

const ownerSessions = new Map<string, Record<string, string>>();

export function requireTestCredentials(role: TestRole) {
    const email = process.env[`E2E_${role}_EMAIL`] || process.env[`${role}_TEST_EMAIL`];
    const password = process.env[`E2E_${role}_PASSWORD`] || process.env[`${role}_TEST_PASSWORD`];

    if (!email || !password) {
        const message = `Set E2E_${role}_EMAIL and E2E_${role}_PASSWORD to run this authenticated journey`;
        test.skip(true, message);
        throw new Error(message);
    }

    return { email, password };
}

export async function loginAs(page: Page, role: TestRole) {
    const { email, password } = requireTestCredentials(role);

    await page.goto('/login');

    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);

    await page.locator('form button[type="submit"]').click();
}

export async function loginAsOwnerWithCachedSession(page: Page) {
    const { origin } = new URL('/owner-portal', test.info().project.use.baseURL);
    const session = ownerSessions.get(origin);

    if (session) {
        // Firebase uses session storage in the sign-in flow, so reuse it across isolated test pages.
        await page.addInitScript(({ origin, session }) => {
            const restored = 'hinkle.e2e.owner-session-restored';
            if (location.origin !== origin || sessionStorage.getItem(restored)) {
                return;
            }
            for (const [key, value] of Object.entries(session)) {
                sessionStorage.setItem(key, value);
            }
            sessionStorage.setItem(restored, 'true');
        }, { origin, session });
        await page.goto('/owner-portal');
    } else {
        await loginAs(page, 'OWNER');
    }

    await expect(page).toHaveURL(/\/owner-portal\/?$/, { timeout: 15_000 });
    if (!session) {
        ownerSessions.set(origin, await page.evaluate(() => Object.fromEntries(Object.entries(sessionStorage))));
    }
}

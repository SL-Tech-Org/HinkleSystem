import { expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loginAs, requireTestCredentials } from './rbac';

export async function loginWithCustomerProfile(page: Page): Promise<{ Authorization: string }> {
    const { email } = requireTestCredentials('CUSTOMER');
    const identityRequest = page.waitForRequest(request =>
        request.url().endsWith('/api/auth/current-user') && request.method() === 'GET');

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/', { timeout: 15_000 });
    const authorization = await (await identityRequest).headerValue('authorization');
    if (!authorization) throw new Error('The authenticated request did not contain a bearer token.');

    const headers = { Authorization: authorization };
    const vehiclesUrl = '/api/customers/me/vehicles';
    let vehicles = await page.request.get(vehiclesUrl, { headers });

    if (vehicles.status() === 404) {
        // CI seeds its own isolated database before Playwright starts. Never seed a remote application.
        if (process.env.CI || new URL(page.url()).origin !== 'http://localhost:4200') {
            throw new Error('The E2E customer profile must be seeded in the test database before running these tests.');
        }

        const identity = await page.request.get('/api/auth/current-user', { headers });
        expect(identity.ok(), 'Expected a verified customer test identity.').toBe(true);
        const { firebaseUid, role } = await identity.json() as { firebaseUid: string; role: string };
        expect(role).toBe('CUSTOMER');
        expect(firebaseUid).toBeTruthy();

        // The existing CI SQL fixture is idempotent and only inserts the test profile if missing.
        const fixture = readFileSync(resolve(__dirname, '../fixtures/customer.sql'), 'utf8');
        try {
            execFileSync('docker', [
                'compose', 'exec', '-T', 'db', 'psql',
                '-v', 'ON_ERROR_STOP=1', '-U', 'hinkle', '-d', 'hinkle',
                '-v', `customer_uid=${firebaseUid}`, '-v', `customer_email=${email}`, '-f', '-',
            ], {
                cwd: resolve(__dirname, '../../..'),
                input: fixture,
                stdio: ['pipe', 'pipe', 'pipe'],
                timeout: 15_000,
            });
        } catch (error) {
            throw new Error('Could not seed the local E2E customer profile. Make sure the local Docker Compose database is running and accessible.', { cause: error });
        }
        vehicles = await page.request.get(vehiclesUrl, { headers });
    }

    expect(vehicles.status(), 'Expected the authenticated customer profile to exist in the test database.').toBe(200);
    return headers;
}

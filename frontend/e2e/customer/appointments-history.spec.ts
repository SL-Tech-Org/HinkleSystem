import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { loginAs, requireTestCredentials } from '../helpers/rbac';

test('guest cannot open the customer appointment history', async ({ page }) => {
    await page.goto('/customer-portal/appointments');
    await expect(page).toHaveURL(/\/login(\?.*)?$/);
});

test('customer sees a saved booking in the correct section with its details', async ({ page }) => {
    test.setTimeout(90_000);
    requireTestCredentials('CUSTOMER');

    const identityRequest = page.waitForRequest(request =>
        request.url().endsWith('/api/auth/current-user') && request.method() === 'GET');
    await loginAs(page, 'CUSTOMER');
    const authorization = await (await identityRequest).headerValue('authorization');
    if (!authorization) throw new Error('The authenticated request did not contain a bearer token.');

    const headers = { Authorization: authorization };
    const existing = await page.request.get('/api/customers/me/vehicles', { headers });
    if (existing.status() === 404) {
        const registration = await page.request.post('/api/customers/register', {
            headers,
            data: { firstName: 'Appointment', lastName: 'Viewer', phoneNumber: '5145550100' },
        });
        expect(registration.ok()).toBeTruthy();
    }

    const vehiclesResponse = await page.request.get('/api/customers/me/vehicles', { headers });
    expect(vehiclesResponse.ok()).toBeTruthy();
    let vehicles = await vehiclesResponse.json() as Array<{ vehicleId: string; label: string }>;
    if (vehicles.length === 0) {
        const createdVehicle = await page.request.post('/api/customers/me/vehicles', {
            headers,
            data: { label: `Appointment E2E ${randomUUID().slice(0, 8)}`, vehicleType: 'CAR' },
        });
        expect(createdVehicle.status()).toBe(201);
        vehicles = [await createdVehicle.json()];
    }

    const servicesResponse = await page.request.get('/api/appointments/availability/services', { headers });
    expect(servicesResponse.ok()).toBeTruthy();
    const services = await servicesResponse.json() as Array<{ id: string }>;
    expect(services.length).toBeGreaterThan(0);

    const dateAtOffset = (offset: number): string => {
        const date = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
        }).formatToParts(date);
        const part = (type: string) => parts.find(value => value.type === type)!.value;
        return `${part('year')}-${part('month')}-${part('day')}`;
    };

    let eligible: { serviceId: string; startsAt: string } | undefined;
    for (const service of services) {
        for (let offset = 2; offset <= 30 && !eligible; offset++) {
            const date = dateAtOffset(offset);
            const response = await page.request.get(
                `/api/appointments/availability?serviceId=${service.id}&date=${date}`,
                { headers },
            );
            expect(response.ok()).toBeTruthy();
            const availability = await response.json() as {
                slots: Array<{ startsAt: string; available: boolean }>;
            };
            const slot = availability.slots.find(candidate => candidate.available);
            if (slot) eligible = { serviceId: service.id, startsAt: slot.startsAt };
        }
        if (eligible) break;
    }
    expect(eligible, 'Expected at least one available customer appointment slot').toBeDefined();

    const bookingResponse = await page.request.post('/api/appointments', {
        headers,
        data: {
            serviceId: eligible!.serviceId,
            vehicleId: vehicles[0].vehicleId,
            startsAt: eligible!.startsAt,
        },
    });
    expect(bookingResponse.status()).toBe(201);
    const booking = await bookingResponse.json() as { id: number };

    const appointmentsResponse = await page.request.get('/api/appointments', { headers });
    expect(appointmentsResponse.ok()).toBeTruthy();
    const savedAppointments = await appointmentsResponse.json() as Array<{
        id: number;
        startsAt: string;
        status: string;
        serviceName: string;
        serviceNameEnglish: string | null;
        vehicleLabel: string;
    }>;
    const savedBooking = savedAppointments.find(item => item.id === booking.id);
    expect(savedBooking).toBeDefined();

    await page.goto('/customer-portal/appointments');
    await expect(page.getByRole('heading', { name: 'My appointments', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Upcoming', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Past', exact: true })).toBeVisible();
    const menuToggle = page.getByRole('button', { name: 'Toggle navigation' });
    if (await menuToggle.isVisible()) await menuToggle.click();
    await expect(page.locator('#public-navigation').getByRole('link', { name: 'My appointments' })).toBeVisible();
    await expect(page.locator('.footer-navigation').getByRole('link', { name: 'My appointments' })).toBeVisible();

    const upcoming = page.locator('.appointment-section').filter({
        has: page.getByRole('heading', { name: 'Upcoming', exact: true }),
    });
    const card = upcoming.locator('.appointment-card').filter({ hasText: `Booking number ${booking.id}` });
    await expect(card).toBeVisible();
    await expect(card).toContainText(savedBooking!.serviceNameEnglish || savedBooking!.serviceName);
    await expect(card).toContainText(savedBooking!.vehicleLabel);
    await expect(card).toContainText('Confirmed');
    await expect(card.locator('button, a')).toHaveCount(0);
});

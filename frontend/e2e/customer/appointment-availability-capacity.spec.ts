import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';
import {
    mockAppointmentBookingApi,
    savedVehicleId,
} from '../helpers/appointment-booking';

test('customer can choose another slot after a capacity conflict', async ({ page }) => {
    const { availabilityRequests, bookingRequests } = await mockAppointmentBookingApi(page, {
        conflictOnFirstBooking: true,
    });

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await page.goto('/appointments/availability');

    await expect(page.getByRole('heading', { name: 'Select date and time' })).toBeVisible();
    await expect.poll(() => availabilityRequests.length).toBeGreaterThan(0);
    await page.locator('.time').nth(0).click();
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await page.getByLabel('Saved vehicle').selectOption(savedVehicleId);
    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await page.getByRole('button', { name: 'Confirm appointment' }).click();

    await expect(page.getByRole('alert')).toContainText('That time was just booked');
    await expect.poll(() => availabilityRequests.length).toBe(2);
    expect(bookingRequests).toHaveLength(1);

    await page.getByRole('button', { name: 'Back to information' }).click();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Select date and time' })).toBeVisible();
    await expect(page.locator('.time').nth(0)).toBeDisabled();
    await expect(page.locator('.time').nth(1)).toBeEnabled();

    await page.locator('.time').nth(1).click();
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await page.getByRole('button', { name: 'Confirm appointment' }).click();

    await expect(page.getByRole('heading', { name: 'Appointment confirmed', level: 2 })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Appointment confirmed');
    expect(bookingRequests).toHaveLength(2);
    expect(bookingRequests.map(request => request.startsAt.slice(11, 16))).toEqual(['09:00', '09:30']);
});

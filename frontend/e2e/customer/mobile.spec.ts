import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';
import {
    exteriorWashId,
    mockAppointmentBookingApi,
    savedVehicleId,
} from '../helpers/appointment-booking';

test('customer can complete appointment booking on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This journey targets a phone viewport');
    const { bookingRequests } = await mockAppointmentBookingApi(page);

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/');
    await page.goto('/appointments/availability');

    await expect(page.getByRole('heading', { name: 'Select date and time' })).toBeVisible();
    await expect(page.getByLabel('Service')).toBeVisible();
    await expect(page.locator('.time')).toHaveCount(2);
    await expect(page.locator('.time').first()).toBeVisible();
    await expect(page.locator('.time').nth(1)).toBeDisabled();

    const hasDateTimeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasDateTimeOverflow).toBe(false);

    await page.locator('.time').first().click();
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible();
    await page.getByLabel('Saved vehicle').selectOption(savedVehicleId);

    const hasInformationOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasInformationOverflow).toBe(false);

    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await expect(page.getByRole('heading', { name: 'Review your appointment' })).toBeVisible();
    await expect(page.locator('.review-card')).toContainText('Daily car');

    const hasSummaryOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasSummaryOverflow).toBe(false);

    await page.getByRole('button', { name: 'Confirm appointment' }).click();
    await expect(page.getByRole('heading', { name: 'Appointment confirmed', level: 2 })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Appointment confirmed');
    await expect(page.locator('.confirmation-card')).toContainText('Daily car');
    expect(bookingRequests).toHaveLength(1);
    expect(bookingRequests[0]).toMatchObject({
        serviceId: exteriorWashId,
        vehicleId: savedVehicleId,
        startsAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT09:00:00$/),
    });

    const hasConfirmationOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasConfirmationOverflow).toBe(false);
});
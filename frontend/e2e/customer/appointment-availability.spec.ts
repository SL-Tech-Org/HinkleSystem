import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';
import {
    interiorCleaningId,
    mockAppointmentBookingApi,
    savedVehicleId,
} from '../helpers/appointment-booking';

test('customer can book an available appointment for an owned vehicle', async ({ page }) => {
    const { availabilityRequests, bookingRequests } = await mockAppointmentBookingApi(page);

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/');

    await page.goto('/appointments/availability');
    await expect(page.getByRole('heading', { name: 'Select date and time' })).toBeVisible();
    const progress = page.getByRole('list', { name: 'Booking progress' });
    await expect(progress.getByRole('listitem')).toHaveText([
        '1 Date & time',
        '2 Information',
        '3 Summary',
        '4 Confirmation',
    ]);
    await expect(progress.getByRole('listitem').first()).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('.time')).toHaveCount(2);
    await expect(page.locator('.summary-card')).toContainText('10–20 min');
    await expect(page.locator('.time').nth(0)).toBeEnabled();
    await expect(page.locator('.time').nth(1)).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Continue to information' })).toBeDisabled();

    const initialDate = availabilityRequests.at(-1)?.searchParams.get('date');
    await page.getByLabel('Service').selectOption(interiorCleaningId);
    await expect
        .poll(() => availabilityRequests.at(-1)?.searchParams.get('serviceId'))
        .toBe(interiorCleaningId);
    await expect(page.locator('.summary-card')).toContainText('20–30 min');
    await expect
        .poll(() => availabilityRequests.at(-1)?.searchParams.get('date'))
        .toBe(initialDate);

    await page.getByRole('button', { name: 'Next month' }).click();
    await expect
        .poll(() => availabilityRequests.at(-1)?.searchParams.get('date'))
        .not.toBe(initialDate);

    await page.locator('.time').nth(0).click();
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible();

    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await expect(page.getByRole('alert')).toContainText('Select a saved vehicle');
    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible();

    await page.getByLabel('Saved vehicle').selectOption(savedVehicleId);
    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await expect(page.getByRole('heading', { name: 'Review your appointment' })).toBeVisible();
    await expect(page.locator('.review-card')).toContainText('Daily car');

    await page.getByRole('button', { name: 'Confirm appointment' }).click();
    await expect(page.getByRole('heading', { name: 'Appointment confirmed', level: 2 })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Appointment confirmed');
    expect(bookingRequests).toEqual([
        {
            serviceId: interiorCleaningId,
            vehicleId: savedVehicleId,
            startsAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT09:00:00$/),
        },
    ]);
    expect(bookingRequests).toHaveLength(1);
});

test('customer sees feedback when appointment booking fails', async ({ page }) => {
    const { bookingRequests } = await mockAppointmentBookingApi(page, { bookingStatus: 500 });

    await loginAs(page, 'CUSTOMER');
    await expect(page).toHaveURL('/');
    await page.goto('/appointments/availability');
    await page.locator('.time').first().click();
    await page.getByRole('button', { name: 'Continue to information' }).click();
    await page.getByLabel('Saved vehicle').selectOption(savedVehicleId);
    await page.getByRole('button', { name: 'Continue to summary' }).click();
    await page.getByRole('button', { name: 'Confirm appointment' }).click();

    await expect(page.getByRole('alert')).toContainText(
        'Your appointment could not be booked. Please try again.',
    );
    await expect(page.getByRole('heading', { name: 'Review your appointment' })).toBeVisible();
    expect(bookingRequests).toHaveLength(1);
});
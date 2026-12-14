import { expect, test } from '@playwright/test';
import {
    appointmentDetails, cancellationPath, confirmationDialog, mockSingleBooking, openWorkSchedule
} from '../helpers/work-schedule';

test('mobile confirmation fits the screen and keeping the appointment sends no request', async ({ page }) => {
    const appointment = await mockSingleBooking(page);
    let cancellationRequests = 0;
    await page.route(cancellationPath, route => {
        cancellationRequests += 1;
        return route.fulfill({ status: 503 });
    });

    await openWorkSchedule(page);
    await appointment.tap();
    const details = appointmentDetails(page);
    await details.getByRole('button', { name: 'Cancel appointment', exact: true }).tap();
    const confirmation = confirmationDialog(page);
    await expect(confirmation).toBeVisible();
    const box = await confirmation.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    const confirm = confirmation.getByRole('button', { name: 'Confirm cancellation' });
    await expect(confirm).toBeDisabled();
    await confirmation.getByLabel('Reason for cancellation').fill('Customer called to cancel');
    await expect(confirm).toBeEnabled();
    await confirmation.getByRole('button', { name: 'Keep appointment' }).tap();

    await expect(confirmation).toBeHidden();
    await expect(details.getByText('Confirmed', { exact: true })).toBeVisible();
    expect(cancellationRequests).toBe(0);
});

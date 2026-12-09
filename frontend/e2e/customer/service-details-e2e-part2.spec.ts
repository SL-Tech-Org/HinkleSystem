
import { expect, test } from '@playwright/test';

const serviceId = '123e4567-e89b-12d3-a456-426614174000';

const serviceSummary = {
    serviceId,
    name: 'Exterior Wash',
    summary: 'Complete exterior cleaning.',
    minDuration: 30,
    maxDuration: 45,
    imageUrl: null
};

test('displays an error when service details cannot be loaded', async ({ page }) => {
    await page.route('**/api/services', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([serviceSummary])
        });
    });

    await page.route(`**/api/services/${serviceId}`, async (route) => {
        await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Internal server error' })
        });
    });

    await page.goto('/services/exterior-wash');

    await expect(page.getByRole('heading', {
        name: 'Service unavailable'
    })).toBeVisible();

    await expect(page.getByRole('alert')).toContainText(
        'Unable to load service details.'
    );

    await expect(page.getByText('Loading service details...')).toHaveCount(0);

    await expect(page.getByRole('link', {
        name: 'Return to services'
    })).toHaveAttribute('href', '/services');
});

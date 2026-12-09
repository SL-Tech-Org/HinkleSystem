import { expect, test } from '@playwright/test';

const serviceId = '123e4567-e89b-12d3-a456-426614174000';

const serviceSummary = {
    serviceId,
    name: 'Exterior Wash',
    summary: 'Complete exterior cleaning for your vehicle.',
    minDuration: 30,
    maxDuration: 45,
    imageUrl: '/images/exterior-wash.jpg'
};

const serviceDetails = {
    ...serviceSummary,
    description: 'A complete exterior wash to remove dirt and improve your vehicle appearance.',
    inclusions: ['Exterior hand wash', 'Wheel cleaning', 'Exterior drying'],
    active: true,
    prices: [
        {
            servicePriceId: 'price-1',
            vehicleType: 'CAR',
            methodType: 'BY_HAND',
            pricingType: 'FIXED',
            amount: 80,
            currency: 'CAD'
        }
    ]
};

test('guest can view service details on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This check targets a phone viewport');

    await page.route('**/api/services', route => route.fulfill({ json: [serviceSummary] }));
    await page.route(`**/api/services/${serviceId}`, route =>
        route.fulfill({ json: serviceDetails })
    );

    await page.goto('/services');
    const serviceCard = page.locator('.service-card').filter({ hasText: serviceSummary.name });
    await expect(serviceCard).toBeVisible();
    await serviceCard.getByRole('link').click();

    await expect(page).toHaveURL('/services/exterior-wash');
    await expect(page.getByRole('heading', { name: 'Exterior Wash', exact: true })).toBeVisible();
    await expect(page.getByText(serviceDetails.description)).toBeVisible();
    await expect(page.getByText('30–45 min')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pricing', exact: true })).toBeVisible();
    await expect(page.locator('.price-row')).toContainText('Car');
    await expect(page.locator('.price-row')).toContainText('By hand');
    await expect(page.locator('.price-row')).toContainText(/80\.00/);

    const inclusions = page.getByRole('list');
    for (const inclusion of serviceDetails.inclusions) {
        await expect(inclusions.getByText(inclusion)).toBeVisible();
    }

    const bookingButton = page.getByRole('button', { name: 'Book appointment' });
    await bookingButton.scrollIntoViewIfNeeded();
    await expect(bookingButton).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
});

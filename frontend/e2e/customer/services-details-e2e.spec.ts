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
    inclusions: [
        'Exterior hand wash',
        'Wheel cleaning',
        'Exterior drying'
    ],
    active: true,
    prices: [
        {
            servicePriceId: 'price-1',
            vehicleType: 'CAR',
            methodType: 'BY_HAND',
            pricingType: 'FIXED',
            amount: 80,
            currency: 'CAD'
        },
        {
            servicePriceId: 'price-2',
            vehicleType: 'SUV',
            methodType: 'BY_HAND',
            pricingType: 'FIXED',
            amount: 95,
            currency: 'CAD'
        },
        {
            servicePriceId: 'price-3',
            vehicleType: 'TRUCK',
            methodType: 'BY_HAND',
            pricingType: 'FIXED',
            amount: 110,
            currency: 'CAD'
        }
    ]
};

test('guest can open and view service details', async ({ page }) => {
    // Mock the services catalog response.
    await page.route('**/api/services', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([serviceSummary])
        });
    });

    // Mock the selected service details response.
    await page.route(`**/api/services/${serviceId}`, async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(serviceDetails)
        });
    });

    // Open the services catalog as a guest.
    await page.goto('/services');

    // Select Exterior Wash.
    await page.locator('.service-card-link').filter({
        hasText: 'Exterior Wash'
    }).click();

    // Verify navigation to the service details page.
    await expect(page).toHaveURL(/\/services\/exterior-wash$/);

    // Verify service information.
    await expect(
        page.getByRole('heading', { name: 'Exterior Wash' })
    ).toBeVisible();

    await expect(
        page.getByText(serviceDetails.description)
    ).toBeVisible();

    // Verify pricing information.
    await expect(page.getByText(/80\.00/)).toBeVisible();
    await expect(page.getByText(/95\.00/)).toBeVisible();
    await expect(page.getByText(/110\.00/)).toBeVisible();

    // Verify service inclusions.
    for (const inclusion of serviceDetails.inclusions) {
        await expect(page.getByText(inclusion)).toBeVisible();
    }
});


import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('service details switch translated catalog content and custom pricing in place', async ({ page }) => {
    const serviceId = 'a1000000-0000-4000-8000-000000000001';
    const service = {
        serviceId,
        name: 'Lavage des jantes',
        summary: 'Des jantes propres.',
        description: 'Nettoyage de chaque jante.',
        minDuration: 10,
        maxDuration: 15,
        inclusions: ['Rincer les jantes'],
        english: {
            name: 'Rim cleaning',
            summary: 'Clean rims.',
            description: 'Cleaning for each rim.',
            inclusions: ['Rinse the rims']
        },
        prices: [{
            servicePriceId: 'price',
            vehicleType: 'CAR',
            methodType: 'BY_HAND',
            pricingType: 'Par jante',
            englishPricingLabel: 'Per rim',
            amount: 5,
            currency: 'CAD'
        }]
    };
    await page.route('**/api/services', route => route.fulfill({ json: [service] }));
    await page.route('**/api/services/' + serviceId, route => route.fulfill({ json: service }));

    await page.goto('/services/lavage-des-jantes');
    await expect(page.getByRole('heading', { name: 'Lavage des jantes', level: 1 })).toBeVisible();
    await expect(page.getByText(/Par jante/)).toBeVisible();
    await expect(page.getByText('Rincer les jantes')).toBeVisible();
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.getByRole('heading', { name: 'Rim cleaning', level: 1 })).toBeVisible();
    await expect(page.getByText(/Per rim/)).toBeVisible();
    await expect(page.getByText('Rinse the rims')).toBeVisible();
    await expect(page).toHaveURL(/\/services\/lavage-des-jantes$/);
});

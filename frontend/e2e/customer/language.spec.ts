import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('first visit is French and switching preserves input, errors and the current route', async ({ page }) => {
    await page.goto('/register');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByText('Créez votre compte')).toBeVisible();
    await page.locator('#firstName').fill('Camille');
    await page.locator('#email').fill('invalid');
    await expect(page.getByText('Entrez une adresse courriel valide.')).toBeVisible();
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.locator('#firstName')).toHaveValue('Camille');
    await expect(page.locator('#email')).toHaveValue('invalid');
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    await page.getByRole('link', { name: 'Log in', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
    await page.locator('#password').fill('temporary');
    await page.getByRole('button', { name: 'Passer au français' }).click();
    await expect(page.locator('#password')).toHaveValue('temporary');
    await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible();
});

test('switching translates the empty catalog in place without reloading it', async ({ page }) => {
    let requests = 0;
    await page.route('**/api/services', route => {
        requests++;
        return route.fulfill({ json: [] });
    });
    await page.goto('/services');
    await expect(page.getByText('Aucun service n’est disponible pour le moment.')).toBeVisible();
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.getByText('No services are currently available.')).toBeVisible();
    expect(requests).toBe(1);
});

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

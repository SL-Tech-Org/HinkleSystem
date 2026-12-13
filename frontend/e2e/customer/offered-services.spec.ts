import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

const seededServiceNames = [
    'Calcium Removal (Per Unit)',
    'Carpet & Mat Shampoo',
    'Decontamination',
    'Engine Cleaning',
    'Exterior Wash',
    'Headlight Buffing & Polishing',
    'Interior & Exterior Hand Wash',
    'Interior & Exterior Restoration',
    'Leather Cleaning & Treatment',
    'Paint Compound',
    'Rim Cleaning (Per Rim)',
    'Seat Shampoo',
    'Wax Application'
];

async function catalogCards(page: Page) {
    const response = await page.request.get('/api/services');
    await expect(response).toBeOK();
    const services: { serviceId: string }[] = await response.json();
    expect(services.length).toBeGreaterThanOrEqual(seededServiceNames.length);

    const cards = page.locator('.service-card');
    await expect(cards).toHaveCount(services.length);
    return cards;
}

async function expectSeededServices(page: Page) {
    const cards = await catalogCards(page);
    for (const name of seededServiceNames) {
        await expect(cards.getByRole('heading', { name, exact: true })).toBeVisible();
    }
}

test.describe('Browse active services', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/services');
    });

    test('a guest can browse services without signing in', async ({ page }) => {
        await expect(page).toHaveURL(/\/services$/);

        await expect(
            page.getByRole('link', {
                name: 'Sign in',
                exact: true
            })
        ).toBeVisible();

        await expect(
            page.getByRole('heading', {
                name: 'Exterior Wash',
                exact: true
            })
        ).toBeVisible();
    });

    test('a guest can view all seeded active services', async ({ page }) => {
        await expectSeededServices(page);
    });

    test('inactive services should not be displayed', async ({ page }) => {
        const cards = await catalogCards(page);

        await expect(
            cards.getByRole('heading', {
                name: 'Interior Cleaning',
                exact: true
            })
        ).toHaveCount(0);
    });

    test('each service should display a name, summary and image', async ({ page }) => {
        const cards = await catalogCards(page);

        for (const card of await cards.all()) {
            const name = card.locator('h3');
            const summary = card.locator('p');
            const image = card.locator('.service-image');

            await expect(name).toBeVisible();
            await expect(name).toHaveText(/\S/);

            await expect(summary).toBeVisible();
            await expect(summary).toHaveText(/\S/);

            await expect(image).toBeVisible();
            await expect(image).toHaveAttribute('alt', /\S/);
            await expect(image).toHaveAttribute('src', /\S/);
        }
    });

    test('all service images should load successfully', async ({ page }) => {
        const cards = await catalogCards(page);
        const images = cards.locator('.service-image');
        await expect(images).toHaveCount(await cards.count());

        for (const image of await images.all()) {
            await image.scrollIntoViewIfNeeded();

            await expect
                .poll(async () => {
                    return image.evaluate(
                        (element: HTMLImageElement) => element.complete && element.naturalWidth > 0
                    );
                })
                .toBe(true);
        }
    });

    test('service cards expose a link to each service detail page', async ({ page }) => {
        const cards = await catalogCards(page);

        for (const card of await cards.all()) {
            const link = card.getByRole('link');
            await expect(link).toHaveCount(1);
            await expect(link).toHaveAttribute('href', /^\/services\/[a-z0-9-]+$/);
        }
    });

    test('clicking a service image opens that service details page', async ({ page }) => {
        const cards = await catalogCards(page);

        const firstCard = cards.first();
        const link = firstCard.getByRole('link');
        const href = await link.getAttribute('href');
        const serviceName = await firstCard.locator('h3').innerText();
        expect(href).toMatch(/^\/services\/[a-z0-9-]+$/);

        await firstCard.locator('.service-image').click();

        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(page.getByRole('heading', { name: serviceName, exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: /Back to services/ })).toBeVisible();
    });

    test('services should remain accessible on mobile devices', async ({ page }) => {
        await page.setViewportSize({
            width: 390,
            height: 844
        });

        const cards = await catalogCards(page);

        for (const card of await cards.all()) {
            await card.scrollIntoViewIfNeeded();
            await expect(card).toBeInViewport();
        }
    });

    test.describe('Browse active services as an authenticated customer', () => {
        test.beforeEach(async ({ page }) => {
            await loginAs(page, 'CUSTOMER');
            await expect(page).toHaveURL('/');
            await page.goto('/services');
        });

        test('a signed-in customer can view all seeded active services', async ({
            page
        }) => {
            await expectSeededServices(page);
        });

        test('inactive services should not be displayed to signed-in customers', async ({
            page
        }) => {
            const cards = await catalogCards(page);

            await expect(
                cards.getByRole('heading', {
                    name: 'Interior Cleaning',
                    exact: true
                })
            ).toHaveCount(0);
        });

        test('a signed-in customer can view service names, summaries and images', async ({
            page
        }) => {
            const cards = await catalogCards(page);

            for (const card of await cards.all()) {
                await expect(card.locator('h3')).toBeVisible();
                await expect(card.locator('h3')).toHaveText(/\S/);

                await expect(card.locator('p')).toBeVisible();
                await expect(card.locator('p')).toHaveText(/\S/);

                await expect(card.locator('.service-image')).toBeVisible();
            }
        });

        test('a signed-in customer can open a service details page', async ({
            page
        }) => {
            const cards = await catalogCards(page);

            const firstCard = cards.first();
            const link = firstCard.getByRole('link');
            const href = await link.getAttribute('href');
            const serviceName = await firstCard.locator('h3').innerText();
            expect(href).toMatch(/^\/services\/[a-z0-9-]+$/);

            await firstCard.locator('.service-image').click();

            await expect(page).toHaveURL(new RegExp(`${href}$`));
            await expect(page.getByRole('heading', { name: serviceName, exact: true })).toBeVisible();
            await expect(page.getByRole('link', { name: /Back to services/ })).toBeVisible();
        });
    });
});

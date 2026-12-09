import { test, expect } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test.use({ storageState: { cookies: [], origins: [] } });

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

    test('a guest can view at least the 12 seeded active services', async ({ page }) => {
        const cards = page.locator('.service-card');

        await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

        for (const card of await cards.all()) {
            await expect(card).toBeVisible();
        }
    });

    test('inactive services should not be displayed', async ({ page }) => {
        const cards = page.locator('.service-card');

        await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

        await expect(
            cards.getByRole('heading', {
                name: 'Interior Cleaning',
                exact: true
            })
        ).toHaveCount(0);
    });

    test('each service should display a name, summary and image', async ({ page }) => {
        const cards = page.locator('.service-card');

        await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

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
        const images = page.locator('.service-card .service-image');

        await expect.poll(() => images.count()).toBeGreaterThanOrEqual(12);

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

    // test('service cards should not contain interactive elements', async ({ page }) => {
    //     const cards = page.locator('.service-card');

    //     await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

    //     for (const card of await cards.all()) {
    //         await expect(card.locator('a, button, [role="button"], [role="link"]')).toHaveCount(0);
    //     }
    // });

    // test('clicking a service image should not open service details', async ({ page }) => {
    //     const cards = page.locator('.service-card');

    //     await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

    //     await cards.first().locator('.service-image').click();

    //     await expect(page).toHaveURL(/\/services$/);

    //     await expect(page.getByRole('dialog')).toHaveCount(0);

    //     await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);
    // });

    test('services should remain accessible on mobile devices', async ({ page }) => {
        await page.setViewportSize({
            width: 390,
            height: 844
        });

        const cards = page.locator('.service-card');

        await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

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

        test('a signed-in customer can view at least the 12 seeded active services', async ({
            page
        }) => {
            const cards = page.locator('.service-card');

            await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

            for (const card of await cards.all()) {
                await expect(card).toBeVisible();
            }
        });

        test('inactive services should not be displayed to signed-in customers', async ({
            page
        }) => {
            const cards = page.locator('.service-card');

            await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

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
            const cards = page.locator('.service-card');

            await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

            for (const card of await cards.all()) {
                await expect(card.locator('h3')).toBeVisible();
                await expect(card.locator('h3')).toHaveText(/\S/);

                await expect(card.locator('p')).toBeVisible();
                await expect(card.locator('p')).toHaveText(/\S/);

                await expect(card.locator('.service-image')).toBeVisible();
            }
        });

    //     test('a signed-in customer can browse services without opening service details', async ({
    //         page
    //     }) => {
    //         const cards = page.locator('.service-card');

    //         await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);

    //         await cards.first().locator('.service-image').click();

    //         await expect(page).toHaveURL('/services');
    //         await expect(page.getByRole('dialog')).toHaveCount(0);
    //         await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(12);
    //     });
    // });

    test('service cards should contain links to service details', async ({ page }) => {
    const firstCard = page.locator('.service-card').first();
    const serviceLink = firstCard.locator('a');

    await expect(serviceLink).toHaveCount(1);
    await expect(serviceLink).toHaveAttribute(
        'href',
        /\/services\/[^/]+$/
    );
});

test('clicking a service image should open service details', async ({ page }) => {
    const firstCard = page.locator('.service-card').first();

    await firstCard.locator('img').click();

    await expect(page).toHaveURL(/\/services\/[^/]+$/);
});

test('a signed-in customer can browse services and open service details', async ({ page }) => {
    const firstCard = page.locator('.service-card').first();

    await firstCard.locator('img').click();

    await expect(page).toHaveURL(/\/services\/[^/]+$/);
    });
});
});

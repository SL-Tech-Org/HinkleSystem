import { expect, test } from '@playwright/test';

const services = [
    {
        serviceId: 'a1000000-0000-4000-8000-000000000001',
        name: 'Exterior Wash',
        summary: 'Enjoy a clean exterior.',
        image: '/api/services/a1000000-0000-4000-8000-000000000001/image'
    },
    {
        serviceId: 'a1000000-0000-4000-8000-000000000003',
        name: 'Interior & Exterior Wash',
        summary: 'Complete cleaning inside and out.',
        image: '/api/services/a1000000-0000-4000-8000-000000000003/image'
    },
    ...Array.from({ length: 10 }, (_, index) => ({
        serviceId: `test-service-${index + 3}`,
        name: `Test service ${index + 3}`,
        summary: `Summary ${index + 3}.`,
        image: '/images/service-placeholder.svg'
    }))
];

test.beforeEach(async ({ page }) => {
    await page.route('**/api/services', (route) =>
        route.fulfill({
            json: services.map(({ serviceId, name, summary, image }) => ({
                serviceId,
                name,
                summary,
                imageUrl: image
            }))
        })
    );
});

test('Home previews six services and the navbar opens the full catalog', async ({ page }) => {
    await page.goto('/');
    const navbar = page.getByRole('navigation', { name: 'Main navigation' });
    const homeLink = navbar.getByRole('link', { name: 'Home', exact: true });
    const servicesLink = navbar.getByRole('link', { name: 'Services', exact: true });
    const cards = page.locator('.service-card');

    async function checkCards(expectedServices: typeof services) {
        await expect(cards).toHaveCount(expectedServices.length);
        for (const [index, service] of expectedServices.entries()) {
            const card = cards.nth(index);
            await expect(card.getByRole('heading')).toHaveText(service.name);
            await expect(card.locator('p')).toHaveText(service.summary);
            await expect(card.getByRole('img', { name: service.name })).toHaveAttribute(
                'src',
                service.image
            );
        }
    }

    await expect(homeLink).toHaveAttribute('aria-current', 'page');
    await checkCards(services.slice(0, 6));
    await servicesLink.click();

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByRole('heading', { name: 'Our services', exact: true })).toBeVisible();
    await expect(servicesLink).toHaveAttribute('aria-current', 'page');
    await expect(servicesLink).toHaveClass(/\bactive\b/);
    await expect(homeLink).not.toHaveAttribute('aria-current', 'page');
    await checkCards(services);
});

test('the home page button opens the services page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.service-card')).toHaveCount(6);
    await page
        .locator('.services-grid + .catalog-actions')
        .getByRole('link', {
            name: 'View all services',
            exact: true
        })
        .click();

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByRole('heading', { name: 'Our services', exact: true })).toBeVisible();
});

test('the footer Services link opens the full catalog', async ({ page }) => {
    await page.goto('/');

    await page
        .getByRole('navigation', { name: 'Footer navigation' })
        .getByRole('link', { name: 'Services', exact: true })
        .click();

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.locator('.service-card')).toHaveCount(12);
});

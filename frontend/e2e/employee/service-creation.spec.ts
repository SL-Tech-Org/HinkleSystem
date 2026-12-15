import { test, expect } from '@playwright/test';
import { loginAs } from '../helpers/rbac';
import { randomUUID } from 'node:crypto';

const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNkUHRnYGBgYmBgYGBgAAAEwwBsuS5oMQAAAABJRU5ErkJggg==',
    'base64'
);

test('owner creates a service and a guest sees the saved image and duration', async ({
    page,
    browser
}) => {
    test.setTimeout(60000);

    const name = `SLH-19 E2E ${randomUUID()}`;

    await loginAs(page, 'OWNER');

    await expect(page).toHaveURL(/\/owner-portal\/?$/);

    await page
        .getByRole('navigation', { name: 'Portal navigation' })
        .getByRole('link', { name: 'Services', exact: true })
        .click();

    await page.getByRole('button', { name: 'Create Service', exact: false }).click();

    const dialog = page.getByRole('dialog', {
        name: 'Create a service'
    });

    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Create service', exact: true }).click();

    await expect(dialog.getByRole('alert')).toContainText('required fields');

    await dialog.locator('#service-name').fill(name);

    await dialog.getByLabel('Short summary').fill('Nettoyage des jantes');

    await dialog.locator('#service-description').fill('Nettoyage minutieux des jantes');

    await dialog.getByLabel('Minimum duration').fill('30');

    await dialog.getByLabel('Maximum duration').fill('60');

    await dialog.getByRole('button', { name: 'Add included service', exact: false }).click();

    await dialog.getByLabel('Included service 1', { exact: true }).fill('Lavage des jantes');
    await dialog.getByLabel('English service name', { exact: true }).fill(name);
    await dialog.getByLabel('English summary', { exact: true }).fill('E2E rim cleaning');
    await dialog.getByLabel('English description', { exact: true }).fill('Detailed rim cleaning');
    await dialog.getByLabel('English included service 1', { exact: true }).fill('Rim cleaning');

    const first = dialog.getByRole('region', {
        name: 'Pricing option 1'
    });

    await first.getByLabel('Vehicle type').selectOption('CAR');

    await first.getByLabel('Cleaning method').selectOption('BY_HAND');

    await first.getByLabel('Amount (CAD)').fill('4.00');

    await first.getByLabel('Pricing type').selectOption({ label: 'Custom label' });
    await first.getByLabel('Custom pricing label').fill('Par jante');
    await first.getByLabel('English pricing label').fill('Per rim');

    await dialog.getByRole('button', { name: 'Add pricing option', exact: false }).click();

    const second = dialog.getByRole('region', {
        name: 'Pricing option 2'
    });

    await second.getByLabel('Vehicle type').selectOption('CAR');

    await second.getByLabel('Cleaning method').selectOption('BY_MACHINE');

    await second.getByLabel('Amount (CAD)').fill('6.00');

    await second.getByLabel('Pricing type').selectOption({ label: 'Custom label' });
    await second.getByLabel('Custom pricing label').fill('Par jante');
    await second.getByLabel('English pricing label').fill('Per rim');

    await dialog.getByLabel('Service image').setInputFiles({
        name: 'rim.png',
        mimeType: 'image/png',
        buffer: PNG
    });

    await expect(dialog.getByAltText('Preview of the uploaded service image')).toBeVisible();

    const pending = page.waitForResponse(
        (response) =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === '/api/services'
    );

    await dialog.getByRole('button', { name: 'Create service', exact: true }).click();

    const response = await pending;

    expect(response.status(), await response.text()).toBe(201);

    const saved = await response.json();

    expect(saved.serviceId).toBeTruthy();

    expect(saved.prices).toHaveLength(2);

    await expect(dialog).not.toBeVisible();

    await expect(page.locator('.success')).toContainText('created successfully');

    const ownerCard = page.locator('.service-card').filter({
        has: page.getByRole('heading', {
            name,
            exact: true
        })
    });

    await ownerCard.getByRole('button', { name, exact: true }).click();
    const details = page.getByRole('dialog', { name, exact: true });
    await expect(details).toContainText('30–60 min');
    await expect(details).toContainText('Per rim');

    const guest = await browser.newContext({
        baseURL: 'http://localhost:4200',
        storageState: { cookies: [], origins: [] }
    });

    try {
        const publicPage = await guest.newPage();

        await publicPage.goto('/services');

        const card = publicPage.locator('.service-card').filter({
            has: publicPage.getByRole('heading', {
                name,
                exact: true
            })
        });

        await expect(card).toBeVisible();

        await expect(card).toContainText('Nettoyage des jantes');
        await publicPage.getByRole('button', { name: 'English' }).click();
        await expect(card).toContainText('E2E rim cleaning');

        await expect(card).toContainText('30–60 min');

        const image = card.getByRole('img', {
            name,
            exact: true
        });

        await image.scrollIntoViewIfNeeded();

        expect(new URL(saved.imageUrl, publicPage.url()).pathname).toBe(`/api/services/${saved.serviceId}/image`);
        await expect(image).toHaveAttribute('src', saved.imageUrl);

        await expect
            .poll(() =>
                image.evaluate(
                    (element: HTMLImageElement) => element.complete && element.naturalWidth > 0
                )
            )
            .toBe(true);

        const denied = await guest.request.post('http://localhost:4200/api/services', {
            data: {}
        });

        expect(denied.status()).toBe(401);
    } finally {
        await guest.close();
    }
});

test('employee cannot access the owner service creation page', async ({ page }) => {
    await loginAs(page, 'EMPLOYEE');

    await expect(page).toHaveURL(/\/employee-portal\/?$/);

    await page.goto('/owner-portal/services');

    await expect(page).toHaveURL(/\/access-denied\/?$/);
});

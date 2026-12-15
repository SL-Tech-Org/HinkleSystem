import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test('owner edits, deactivates, and reactivates a service', async ({ page, browser, isMobile, storageState }) => {

    test.setTimeout(90_000);

    const name = `SLH-63 ${randomUUID()}`;
    const summary = 'Updated catalog summary';
    const description = 'Updated service description for customers.';

    await loginAs(page, 'OWNER');
    await expect(page).toHaveURL(/\/owner-portal\/?$/);
    await page.goto('/owner-portal/services');

    await page.getByRole('button', { name: /Create Service/ }).click();
    const create = page.getByRole('dialog', { name: 'Create a service' });
    await create.locator('#service-name').fill(name);
    await create.getByLabel('Short summary').fill('Résumé initial');
    await create.locator('#service-description').fill('Description initiale');
    await create.getByLabel('English service name', { exact: true }).fill(name);
    await create.getByLabel('English summary', { exact: true }).fill('Original summary');
    await create.getByLabel('English description', { exact: true }).fill('Original description');
    await create.getByLabel('Minimum duration').fill('30');
    await create.getByLabel('Maximum duration').fill('45');
    await create.getByLabel('Amount (CAD)').fill('20');
    await create.getByLabel('Pricing type').selectOption('FIXED');
    await create.getByRole('button', { name: 'Create service', exact: true }).click();
    await expect(create).toBeHidden();

    const card = page.locator('.service-card').filter({
        has: page.getByRole('heading', { name, exact: true })
    });
    const cardButton = card.getByRole('button', { name, exact: true });
    const details = page.getByRole('dialog', { name, exact: true });
    const edit = page.getByRole('dialog', { name: 'Edit service' });

    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Deactivate', exact: true })).toHaveCount(0);
    await expect(card.locator('.price-list')).toHaveCount(0);

    await cardButton.click();
    await expect(details).toBeVisible();
    await page.mouse.click(1, 1);
    await expect(details).toBeHidden();

    await cardButton.click();
    await details.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(edit.getByLabel('Short summary')).toHaveValue('Résumé initial');
    await expect(edit.locator('#service-description')).toHaveValue('Description initiale');
    await expect(edit.getByLabel('Amount (CAD)')).toHaveValue('20');

    await edit.getByLabel('Short summary').fill('Résumé du catalogue mis à jour');
    await edit.locator('#service-description').fill('Description du service mise à jour.');
    await edit.getByLabel('English summary', { exact: true }).fill(summary);
    await edit.getByLabel('English description', { exact: true }).fill(description);
    await edit.getByLabel('Minimum duration').fill('40');
    const maxDuration = edit.getByLabel('Maximum duration');
    await maxDuration.fill('10');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(maxDuration).toBeFocused();
    await expect(edit.getByText(/maximum must be at least the minimum/i)).toBeVisible();
    await maxDuration.fill('55');

    await edit.getByRole('button', { name: /Add included service/ }).click();
    const inclusion = edit.getByLabel('Included service 1', { exact: true });
    await inclusion.fill('exterior wash');
    await edit.getByRole('button', { name: 'Exterior Wash', exact: true }).click();
    await expect(inclusion).toHaveValue('Exterior Wash');
    await edit.getByLabel('English included service 1', { exact: true }).fill('Exterior Wash');

    await edit.getByLabel('Amount (CAD)').fill('25');
    await edit.getByLabel('Pricing type').selectOption('PER_UNIT');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden();

    const confirmation = page.getByRole('status').filter({ hasText: 'was updated' });
    await expect(confirmation).toBeVisible();
    await expect(confirmation).toBeHidden({ timeout: 8_000 });

    await page.reload();
    await expect(card).toContainText(summary);
    await cardButton.click();
    await expect(details.getByText(description, { exact: true })).toBeVisible();
    await expect(details).toContainText('40–55 min');
    await expect(details).toContainText('Exterior Wash');
    await expect(details).toContainText(/25\.00 per unit/);

    const guest = await browser.newContext({
        baseURL: 'http://localhost:4200',
        storageState,
        viewport: page.viewportSize() ?? undefined,
        isMobile,
        hasTouch: isMobile
    });

    try {
        const customer = await guest.newPage();
        const publicCard = customer.locator('.service-card').filter({
            has: customer.getByRole('heading', { name, exact: true })
        });

        await customer.goto('/services');
        await expect(publicCard).toContainText(summary);
        await publicCard.getByRole('link').click();
        await expect(customer.locator('.service-description')).toHaveText(description);

        page.once('dialog', (confirm) => confirm.accept());
        await details.getByRole('button', { name: 'Deactivate', exact: true }).click();
        await expect(details.getByRole('button', { name: 'Reactivate', exact: true }))
            .toBeVisible();
        await expect(details.getByRole('status')).toContainText('was deactivated');

        await customer.goto('/services');
        await expect(customer.getByRole('heading', { name: 'Exterior Wash', exact: true }))
            .toBeVisible();
        await expect(publicCard).toHaveCount(0);

        await details.getByRole('button', { name: 'Reactivate', exact: true }).click();
        await expect(details.getByRole('button', { name: 'Deactivate', exact: true }))
            .toBeVisible();
        await customer.reload();
        await expect(publicCard).toBeVisible();
    } finally {
        await guest.close();
    }
});

test('owner can recover from a rejected edit and failed deactivation', async ({ page }) => {
    await loginAs(page, 'OWNER');
    await expect(page).toHaveURL(/\/owner-portal\/?$/);
    await page.goto('/owner-portal/services');

    const name = 'Exterior Wash';
    const card = page.getByRole('button', { name, exact: true });
    const details = page.getByRole('dialog', { name, exact: true });
    const edit = page.getByRole('dialog', { name: 'Edit service' });

    await card.click();
    await details.getByRole('button', { name: 'Edit', exact: true }).click();

    await page.route(/\/api\/services\/[^/]+$/, async (route) => {
        if (route.request().method() !== 'PUT') {
            await route.continue();
            return;
        }
        await route.fulfill({
            status: 400,
            json: { errors: { 'prices[0].amount': 'This amount is invalid.' } }
        });
    });

    const description = edit.locator('#service-description');
    const updatedDescription = 'An unsaved change the owner should keep.';
    await description.fill(updatedDescription);
    await edit.getByRole('button', { name: 'Save changes' }).click();

    await expect(edit).toBeVisible();
    await expect(edit.getByRole('alert')).toContainText('This amount is invalid.');
    await expect(edit.getByLabel('Amount (CAD)').first()).toBeFocused();
    await expect(description).toHaveValue(updatedDescription);

    await edit.getByRole('button', { name: 'Cancel', exact: true }).click();
    await card.click();
    await expect(details.getByText(updatedDescription, { exact: true })).toHaveCount(0);

    await page.route(/\/api\/services\/[^/]+\/deactivate$/, (route) =>
        route.fulfill({ status: 500 })
    );
    page.once('dialog', (confirm) => confirm.accept());
    await details.getByRole('button', { name: 'Deactivate', exact: true }).click();

    await expect(details.getByRole('alert')).toContainText('Unable to deactivate');
    await expect(details.getByText('Active', { exact: true })).toBeVisible();
    await expect(details.getByRole('button', { name: 'Deactivate', exact: true })).toBeEnabled();
    await expect(details.getByRole('button', { name: 'Reactivate', exact: true })).toHaveCount(0);
});

test('SLH-22 owner replaces and removes a service image visible to customers', async ({
    page, browser, isMobile, storageState
}) => {
    test.setTimeout(90_000);

    const name = `SLH-22 ${randomUUID()}`;
    await loginAs(page, 'OWNER');
    await expect(page).toHaveURL(/\/owner-portal\/?$/, { timeout: 15_000 });
    const [catalogRequest] = await Promise.all([
        page.waitForRequest(request => new URL(request.url()).pathname === '/api/services/manage'),
        page.goto('/owner-portal/services')
    ]);
    const ownerHeaders = { Authorization: await catalogRequest.headerValue('authorization') ?? '' };

    const [original, replacement] = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 2;
        const context = canvas.getContext('2d')!;
        return ['#245c99', '#af3535'].map(color => {
            context.fillStyle = color;
            context.fillRect(0, 0, 2, 2);
            return canvas.toDataURL('image/png');
        });
    });

    const created = await page.request.post('/api/services', {
        headers: ownerHeaders,
        data: {
            name, summary: 'Nettoyage des jantes', description: 'Nettoyage minutieux des jantes',
            minDuration: 30, maxDuration: 45, inclusions: [],
            prices: [{ vehicleType: 'CAR', methodType: 'BY_HAND', pricingType: 'FIXED', amount: 20, currency: 'CAD' }],
            imageDataUrl: original, autoTranslate: true,
            englishOverrides: { name, summary: 'Rim cleaning', description: 'Detailed rim cleaning', inclusions: [] }
        }
    });
    expect(created.status(), await created.text()).toBe(201);
    const { serviceId, imageUrl: originalImageUrl } = await created.json();
    expect(originalImageUrl).toBeTruthy();
    const servicePath = `/api/services/${serviceId}`;
    const guest = await browser.newContext({
        baseURL: 'http://localhost:4200',
        storageState,
        viewport: page.viewportSize() ?? undefined,
        isMobile,
        hasTouch: isMobile
    });

    try {
        const customer = await guest.newPage();
        await customer.goto('/services');
        const publicCard = customer.locator('.service-card').filter({
            has: customer.getByRole('heading', { name, exact: true })
        });
        const publicImage = publicCard.getByRole('img', { name, exact: true });
        await expect(publicImage).toHaveAttribute('src', originalImageUrl);
        const originalResponse = await guest.request.get(originalImageUrl);
        expect(originalResponse.ok()).toBe(true);
        expect(await originalResponse.body()).toEqual(Buffer.from(original.split(',')[1], 'base64'));

        await page.reload();
        const ownerCard = page.getByRole('button', { name, exact: true });
        const details = page.getByRole('dialog', { name, exact: true });
        const edit = page.getByRole('dialog', { name: 'Edit service' });
        const openEditor = async () => {
            await ownerCard.click();
            await expect(details.getByRole('group', { name: 'Language' })).toHaveCount(0);
            await details.getByRole('button', { name: 'Edit', exact: true }).click();
            await expect(edit).toBeVisible();
        };
        const save = async () => {
            const [response] = await Promise.all([
                page.waitForResponse(item => item.request().method() === 'PUT' &&
                    new URL(item.url()).pathname === servicePath),
                edit.getByRole('button', { name: 'Save changes', exact: true }).click()
            ]);
            expect(response.status(), await response.text()).toBe(200);
            await expect(edit).toBeHidden();
            return response.json();
        };

        await openEditor();
        await expect(edit.getByRole('group', { name: 'Language' })).toHaveCount(0);
        await expect(edit.locator('.upload-area').getByRole('button')).toHaveCount(0);
        const preview = edit.getByAltText('Preview of the uploaded service image');
        await expect(preview).toHaveAttribute('src', originalImageUrl);
        const [picker] = await Promise.all([
            page.waitForEvent('filechooser'),
            edit.getByRole('button', { name: 'Choose image file' }).click()
        ]);
        const replacementBytes = Buffer.from(replacement.split(',')[1], 'base64');
        await picker.setFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: replacementBytes });
        await expect(preview).toHaveAttribute('src', replacement);
        const { imageUrl: replacementImageUrl } = await save();
        expect(replacementImageUrl).toBeTruthy();
        expect(replacementImageUrl).not.toBe(originalImageUrl);

        await customer.reload();
        await expect(publicImage).toHaveAttribute('src', replacementImageUrl);
        await publicImage.scrollIntoViewIfNeeded();
        await expect.poll(() => publicImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(2);
        const replacedResponse = await guest.request.get(replacementImageUrl);
        expect(replacedResponse.ok()).toBe(true);
        expect(await replacedResponse.body()).toEqual(replacementBytes);

        await openEditor();
        await edit.getByRole('button', { name: 'Remove image' }).click();
        await expect(preview).toHaveCount(0);
        expect((await save()).imageUrl).toBeNull();

        await customer.reload();
        await expect(publicImage).toHaveAttribute('src', '/images/service-placeholder.svg');
        expect((await guest.request.get(`${servicePath}/image`)).status()).toBe(404);
    } finally {
        await guest.close();
        await page.request.patch(`${servicePath}/deactivate`, { headers: ownerHeaders });
    }
});

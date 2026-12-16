import { randomUUID } from 'node:crypto';
import { expect, test, Locator, Page } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

type Discount = {
    discountId: string;
    percentageOff: number;
    description: string;
    startDate: string;
    endDate: string;
    active: boolean;
    serviceIds: string[];
};

const serviceId = 'e2e-exterior-wash';

const services = [
    {
        serviceId,
        name: 'Exterior Wash',
        summary: 'Exterior vehicle cleaning',
        description: 'Complete exterior wash.',
        minDuration: 30,
        maxDuration: 45,
        inclusions: [],
        prices: [],
        imageUrl: null,
        active: true
    }
];

async function mockDiscountApi(
    page: Page,
    startingDiscounts: Discount[] = []
): Promise<void> {
    let discounts = [...startingDiscounts];

    await page.route('**/api/services/manage', route =>
        route.fulfill({
            status: 200,
            json: services
        })
    );

    await page.route('**/api/services/discounts**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        const pathname = url.pathname;

        if (request.method() === 'GET' && pathname === '/api/services/discounts') {
            await route.fulfill({ status: 200, json: discounts });
            return;
        }

        if (request.method() === 'POST' && pathname === '/api/services/discounts') {
            const body = request.postDataJSON();

            const created: Discount = {
                discountId: randomUUID(),
                percentageOff: body.percentageOff,
                description: body.description,
                startDate: body.startDate,
                endDate: body.endDate,
                active: true,
                serviceIds: body.serviceIds
            };

            discounts.push(created);

            await route.fulfill({
                status: 201,
                json: created
            });
            return;
        }

        const discountId = pathname.split('/')[4];
        const existing = discounts.find(item => item.discountId === discountId);

        if (!existing) {
            await route.fulfill({ status: 404 });
            return;
        }

        if (request.method() === 'PUT') {
            const body = request.postDataJSON();

            const updated: Discount = {
                ...existing,
                percentageOff: body.percentageOff,
                description: body.description,
                startDate: body.startDate,
                endDate: body.endDate,
                serviceIds: body.serviceIds
            };

            discounts = discounts.map(item =>
                item.discountId === discountId ? updated : item
            );

            await route.fulfill({
                status: 200,
                json: updated
            });
            return;
        }

        if (request.method() === 'PATCH') {
            const active = url.searchParams.get('active') === 'true';

            discounts = discounts.map(item =>
                item.discountId === discountId
                    ? { ...item, active }
                    : item
            );

            await route.fulfill({ status: 204 });
            return;
        }

        if (request.method() === 'DELETE') {
            discounts = discounts.filter(
                item => item.discountId !== discountId
            );

            await route.fulfill({ status: 204 });
            return;
        }

        await route.continue();
    });
}

async function openDiscountPage(page: Page): Promise<void> {
    await loginAs(page, 'OWNER');
    await expect(page).toHaveURL(/\/owner-portal\/?$/);

    await page.goto('/owner-portal/discounts');

    await expect(
        page.getByRole('heading', { name: 'Your Discounts' })
    ).toBeVisible();
}

async function checkMobileLayout(page: Page): Promise<void> {
    const viewport = page.viewportSize();

    if (!viewport || viewport.width > 600) return;

    const hasOverflow = await page.locator('main.discounts-page')
        .evaluate(element => element.scrollWidth > element.clientWidth);

    expect(hasOverflow).toBe(false);
}

// The actions menu is a <details>/<summary>, which Playwright does not expose as a
// button, and it stays open after an option is chosen: only click it when closed.
async function openActionsMenu(card: Locator): Promise<void> {
    const menu = card.locator('details');
    const isOpen = await menu.evaluate(
        element => (element as HTMLDetailsElement).open
    );

    if (!isOpen) {
        await card.getByLabel('Discount actions').click();
    }

    await expect(menu).toHaveAttribute('open', '');
}

const existingDiscount: Discount = {
    discountId: 'e2e-discount-1',
    percentageOff: 15,
    description: 'Winter promotion',
    startDate: '2027-01-10',
    endDate: '2027-01-31',
    active: true,
    serviceIds: [serviceId]
};

test('owner creates a discount with an eligible service', async ({ page }) => {
    await mockDiscountApi(page);
    await openDiscountPage(page);

    await checkMobileLayout(page);

    await page.getByRole('button', {
        name: '+ Create Discount'
    }).click();

    const dialog = page.getByRole('dialog', {
        name: 'Create a discount'
    });

    await expect(dialog).toBeVisible();

    // Submitting an empty form should display validation feedback.
    await dialog.getByRole('button', {
        name: 'Create discount'
    }).click();

    await expect(dialog.getByRole('alert')).toContainText(
        'Please complete all required fields correctly.'
    );

    const description = `E2E promotion ${randomUUID()}`;

    await dialog.locator('#percentage').fill('20');
    await dialog.getByLabel('Description').fill(description);
    await dialog.getByLabel('Start date').fill('2027-02-01');
    await dialog.getByLabel('End date').fill('2027-02-28');

    await dialog.getByRole('checkbox', {
        name: 'Exterior Wash'
    }).check();

    const createRequest = page.waitForResponse(response =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/services/discounts'
    );

    await dialog.getByRole('button', {
        name: 'Create discount'
    }).click();

    const response = await createRequest;
    expect(response.status()).toBe(201);

    await expect(dialog).toBeHidden();

    const card = page.locator('.discount-card').filter({
        has: page.getByRole('heading', {
            name: description,
            exact: true
        })
    });

    await expect(card).toBeVisible();
    await expect(card).toContainText('20%');
    await expect(card).toContainText('Active');
    await expect(page.getByRole('status')).toContainText(
        'Discount created successfully.'
    );

    await checkMobileLayout(page);
});

test('owner updates a discount and changes its active status', async ({ page }) => {
    await mockDiscountApi(page, [existingDiscount]);
    await openDiscountPage(page);

    // Only one discount exists, and its description changes during this test,
    // so the card must not be located by its description.
    const card = page.locator('.discount-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Winter promotion');

    await expect(card).toBeVisible();

    await openActionsMenu(card);

    await card.getByRole('button', {
        name: 'Update'
    }).click();

    const dialog = page.getByRole('dialog', {
        name: 'Edit discount'
    });

    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Description')).toHaveValue(
        'Winter promotion'
    );

    await dialog.locator('#percentage').fill('25');
    await dialog.getByLabel('Description').fill('Updated winter promotion');
    await dialog.getByLabel('End date').fill('2027-02-15');

    const updateRequest = page.waitForResponse(response =>
        response.request().method() === 'PUT' &&
        response.url().includes('/api/services/discounts/e2e-discount-1')
    );

    await dialog.getByRole('button', {
        name: 'Save changes'
    }).click();

    const updateResponse = await updateRequest;
    expect(updateResponse.status()).toBe(200);

    await expect(dialog).toBeHidden();

    await expect(card).toContainText('Updated winter promotion');
    await expect(card).toContainText('25%');

    // Deactivate the discount.
    await card.getByRole('button', {
        name: 'Deactivate'
    }).click();

    await expect(card.getByRole('button', {
        name: 'Reactivate'
    })).toBeVisible();

    await expect(card).toContainText('Inactive');

    // Reactivate it.
    await card.getByRole('button', {
        name: 'Reactivate'
    }).click();

    await expect(card.getByRole('button', {
        name: 'Deactivate'
    })).toBeVisible();

    await expect(card).toContainText('Active');

    await checkMobileLayout(page);
});

test('owner views discount details and deletes the discount', async ({ page }) => {
    await mockDiscountApi(page, [existingDiscount]);
    await openDiscountPage(page);

    const card = page.locator('.discount-card').filter({
        has: page.getByRole('heading', {
            name: 'Winter promotion',
            exact: true
        })
    });

    await expect(card).toBeVisible();

    // Open the actions menu and view the discount details.
    await openActionsMenu(card);

    await card.getByRole('button', {
        name: 'View details'
    }).click();

    const details = page.locator('dialog.details-dialog');

    await expect(details).toBeVisible();
    await expect(details).toContainText('Winter promotion');
    await expect(details).toContainText('15%');
    await expect(details).toContainText('Exterior Wash');

    // Close the details dialog.
    await details.getByRole('button').click();
    await expect(details).toBeHidden();

    // Open the menu again and delete the discount.
    await openActionsMenu(card);

    page.once('dialog', confirmation => {
        expect(confirmation.type()).toBe('confirm');
        confirmation.accept();
    });

    const deleteRequest = page.waitForResponse(response =>
        response.request().method() === 'DELETE' &&
        response.url().includes('/api/services/discounts/e2e-discount-1')
    );

    await card.getByRole('button', {
        name: 'Delete'
    }).click();

    const deleteResponse = await deleteRequest;
    expect(deleteResponse.status()).toBe(204);

    await expect(card).toHaveCount(0);

    await expect(page.getByRole('status')).toContainText(
        'Discount deleted successfully.'
    );

    await checkMobileLayout(page);
});
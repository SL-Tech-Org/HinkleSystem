import { expect, test } from '@playwright/test';

test('shows a healthy application connected to the backend',
    async ({ page }, testInfo) => {

        await page.goto('/');

        await expect(
            page.getByRole('heading', { name: 'Hinkle', exact: true })
        ).toBeVisible();

        const expectedHeading = testInfo.project.name === 'customer'
            ? 'Customer application'
            : 'Employee application';

        await expect(
            page.getByRole('heading', { name: expectedHeading })
        ).toBeVisible();

        await expect(
            page.getByRole('status')
        ).toHaveText('Connected');
    });
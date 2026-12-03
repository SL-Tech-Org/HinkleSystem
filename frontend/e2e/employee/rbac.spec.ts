
import { test, expect } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test('Employee RBAC journey', async ({ page }) => {

    // Employee can sign in
    await loginAs(page, 'EMPLOYEE');

    await expect(page).toHaveURL(/\/employee-portal\/?$/);

    // Employee can access work schedule
    await page.goto('/employee-portal/schedule');

    await expect(page).toHaveURL(
        /\/employee-portal\/schedule\/?$/
    );

    // Employee cannot access owner reports
    await page.goto('/owner-portal/reports');

    await expect(page).toHaveURL(/\/access-denied\/?$/);
});

test('Owner RBAC journey', async ({ page }) => {

    // Owner can sign in
    await loginAs(page, 'OWNER');

    await expect(page).toHaveURL(/\/owner-portal\/?$/);

    // Owner can access reports
    await page.goto('/owner-portal/reports');

    await expect(page).toHaveURL(
        /\/owner-portal\/reports\/?$/
    );

    // Owner inherits employee permissions
    await page.goto('/employee-portal/schedule');

    await expect(page).toHaveURL(
        /\/employee-portal\/schedule\/?$/
    );
});

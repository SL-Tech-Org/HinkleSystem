import { test, expect } from '@playwright/test';
import { loginAs } from '../helpers/rbac';

test('Employee RBAC journey', async ({ page, isMobile }) => {
    // Employee can sign in
    await loginAs(page, 'EMPLOYEE');

    await expect(page).toHaveURL(/\/employee-portal\/?$/);
    await expect(page.getByRole('heading', { name: 'Welcome back!', exact: true })).toBeVisible();
    await expect(page.locator('.portal-title')).toHaveCount(0);
    if (isMobile) {
        await page.locator('.portal-header .menu-toggle').click();
    }
    const sidebar = page.getByRole('navigation', { name: 'Portal navigation' });
    await expect(sidebar.getByRole('link')).toHaveCount(2);
    await expect(sidebar.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();

    // Employee can access work schedule
    await sidebar.getByRole('link', { name: 'Work Schedule', exact: true }).click();

    await expect(page).toHaveURL(/\/employee-portal\/schedule\/?$/);
    await expect(page.getByRole('heading', { name: 'Work Schedule', exact: true })).toBeAttached();

    await page.goto('/owner-portal/services');
    await expect(page).toHaveURL(/\/access-denied\/?$/);

    // Employee cannot access owner reports
    await page.goto('/owner-portal/reports');

    await expect(page).toHaveURL(/\/access-denied\/?$/);
});

test('Owner RBAC journey', async ({ page, isMobile }) => {
    // Owner can sign in
    await loginAs(page, 'OWNER');

    await expect(page).toHaveURL(/\/owner-portal\/?$/);
    await expect(page.getByRole('heading', { name: 'Welcome, Kader!', exact: true })).toBeVisible();
    await expect(page.locator('.portal-title')).toHaveCount(0);
    if (isMobile) {
        await page.locator('.portal-header .menu-toggle').click();
    }
    const sidebar = page.getByRole('navigation', { name: 'Portal navigation' });
await expect(sidebar.getByRole('link')).toHaveCount(5);

await expect(sidebar.getByRole('link', { name: 'Services', exact: true })).toBeVisible();
await expect(sidebar.getByRole('link', { name: 'Employees', exact: true })).toBeVisible();
await expect(sidebar.getByRole('link', { name: 'Discounts', exact: true })).toBeVisible();
await expect(sidebar.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible();
await expect(sidebar.getByRole('link', { name: 'Work Schedule', exact: true })).toBeVisible();

    await sidebar.getByRole('link', { name: 'Work Schedule', exact: true }).click();
    await expect(page).toHaveURL(/\/owner-portal\/schedule\/?$/);

    // Owner can access reports
    await page.goto('/owner-portal/reports');

    await expect(page).toHaveURL(/\/owner-portal\/reports\/?$/);

    // Owner inherits employee permissions
    await page.goto('/employee-portal/schedule');

    await expect(page).toHaveURL(/\/employee-portal\/schedule\/?$/);
});

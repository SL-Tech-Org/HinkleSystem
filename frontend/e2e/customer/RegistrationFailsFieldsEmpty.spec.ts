import { test, expect } from '@playwright/test';

test('fields empty for create account registration', async ({ page }) => {
await page.goto('http://localhost:4200/register');

//All these fields empty
await expect(page.getByRole('textbox', { name: 'First name' })).toBeEmpty();
await expect(page.getByRole('textbox', { name: 'Last name' })).toBeEmpty();
await expect(page.getByRole('textbox', { name: 'Email address' })).toBeEmpty();
await expect(page.getByRole('textbox', { name: 'Phone number' })).toBeEmpty();
await page.getByRole('button', { name: 'Create account' }).click();
await expect(page.getByRole('textbox', { name: 'Password', exact: true })).toBeEmpty();
await expect(page.getByRole('textbox', { name: 'Confirm password' })).toBeEmpty();

//click on create account
await page.getByRole('button', { name: 'Create account' }).click();

//Expect them to be visible
await expect(page.getByText('First name is required.')).toBeVisible();
await expect(page.getByText('Last name is required.')).toBeVisible();
await expect(page.getByText('Email is required.')).toBeVisible();
await expect(page.getByText('Phone number is required.')).toBeVisible();
await expect(page.getByText('Password is required.')).toBeVisible();
await expect(page.getByText('Please confirm your password.')).toBeVisible();

});

test('wrong password', async ({ page }) => {

});

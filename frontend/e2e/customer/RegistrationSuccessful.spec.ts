import { test, expect } from '@playwright/test';

test('Create account successful ', async ({ page }) => {
  await page.goto('http://localhost:4200/register');
  await page.getByRole('textbox', { name: 'First name' }).fill('Marwa');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Meskine');
  await page.getByRole('textbox', { name: 'Email address' }).fill('mar19llplo@hotmail.com');
  await page.getByRole('textbox', { name: 'Phone number' }).fill('143879809654');
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill('Allo12345');
  await page.getByRole('textbox', { name: 'Confirm password' }).fill('Allo12345');

  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.goto('http://localhost:4200/'));

});  

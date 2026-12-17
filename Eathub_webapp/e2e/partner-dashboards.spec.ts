import { test, expect } from '@playwright/test';
import { attachErrorListeners, loginViaUi } from './helpers';

test.describe('Partner Dashboards, Menu Reset, & Custom Categories', () => {
  test('Restaurant dashboard: self-filter, empty Add New Dish reset after Edit, and Other custom category', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await loginViaUi(page, 'bharath2.tx@gmail.com');

    // Own restaurant hidden on home page
    await expect(page.getByText("chaveenreddy11's Home Food").first()).toBeVisible();
    await expect(page.getByText('Restaurant1')).toHaveCount(0);

    // Navigate menu & dashboard pages
    await page.goto('/restaurant-dashboard/menu');
    await expect(page.getByText('Menu Management')).toBeVisible();
    await expect(page.getByText('Biryani').first()).toBeVisible();

    // Open Edit on Biryani, then Cancel, then open Add New Dish and confirm empty state
    const biryaniRow = page.locator('tr', { hasText: 'Biryani' }).first();
    await biryaniRow.locator('button').last().click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Dish' })).toBeVisible();
    await expect(page.getByLabel('Dish Name')).toHaveValue('Biryani');
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'Add New Dish' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add a New Dish' });
    await expect(addDialog).toBeVisible();
    await expect(addDialog.getByLabel('Dish Name')).toHaveValue('');
    await expect(addDialog.getByLabel('Price ($)')).toHaveValue('0');
    await expect(addDialog.getByLabel('Description')).toHaveValue('');

    // Test Category dropdown "Other" option & entering custom category
    await addDialog.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Other (Add New Category)' }).click();
    const customCatInput = addDialog.getByPlaceholder('Enter new category name...');
    await expect(customCatInput).toBeVisible();
    await customCatInput.fill('Tandoori Specials');
    await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addDialog.getByRole('combobox', { name: 'Category' })).toContainText('Tandoori Specials');
    await addDialog.getByRole('button', { name: 'Cancel' }).click();

    // Verify other restaurant dashboard routes load cleanly
    for (const route of ['/restaurant-dashboard', '/restaurant-dashboard/orders', '/restaurant-dashboard/analytics', '/restaurant-dashboard/settings', '/restaurant-dashboard/support']) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });

  test('Home Food dashboard: self-filter, menu form reset, and Other custom category', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await loginViaUi(page, 'chaveenreddy11@gmail.com');

    await expect(page.getByText('Restaurant1').first()).toBeVisible();
    await expect(page.getByText("chaveenreddy11's Home Food")).toHaveCount(0);

    await page.goto('/home-food-dashboard/menu');
    await expect(page.getByText('Menu Management')).toBeVisible();

    await page.getByRole('button', { name: 'Add New Dish' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add New Dish' });
    await expect(addDialog).toBeVisible();
    await expect(addDialog.getByLabel('Dish Name')).toHaveValue('');

    await addDialog.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Other (Add New Category)' }).click();
    const customCatInput = addDialog.getByPlaceholder('Enter new category name...');
    await expect(customCatInput).toBeVisible();
    await customCatInput.fill('Regional Thali');
    await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addDialog.getByRole('combobox', { name: 'Category' })).toContainText('Regional Thali');
    await addDialog.getByRole('button', { name: 'Cancel' }).click();

    for (const route of ['/home-food-dashboard', '/home-food-dashboard/orders', '/home-food-dashboard/analytics', '/home-food-dashboard/settings', '/home-food-dashboard/support']) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });

  test('Chef dashboard: self-filter, services form, and Other custom category', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await loginViaUi(page, 'saparesandeep@gmail.com');

    await expect(page.getByText('Restaurant1').first()).toBeVisible();
    await expect(page.getByText('Chef chef 1')).toHaveCount(0);

    await page.goto('/chef-dashboard/services');
    await expect(page.getByRole('heading', { name: 'Services & Menu' })).toBeVisible();

    await page.getByRole('button', { name: 'Add Dish' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add Menu Item' });
    await expect(addDialog).toBeVisible();

    await addDialog.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Other (Add New Category)' }).click();
    const customCatInput = addDialog.getByPlaceholder('Enter new category name...');
    await expect(customCatInput).toBeVisible();
    await customCatInput.fill('Signature Tasting');
    await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addDialog.getByRole('combobox', { name: 'Category' })).toContainText('Signature Tasting');
    await addDialog.getByRole('button', { name: 'Cancel' }).click();

    for (const route of ['/chef-dashboard', '/chef-dashboard/bookings', '/chef-dashboard/analytics', '/chef-dashboard/settings', '/chef-dashboard/support']) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });
});

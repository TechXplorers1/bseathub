import { test, expect } from '@playwright/test';
import { ACCOUNTS, PASSWORDS, attachErrorListeners, clearSession, loginRoleViaUi } from './tdd-helpers';

test.describe('Restaurant Partner Role (RESTAURANT: bharath2.tx@gmail.com) (BRD FR-01, FR-05, FR-09)', () => {
  test('[PASS] TC-R01 (BRD-FR-09.1 / FR-09.2): Logs in as RESTAURANT with 12345@Tx, hides Restaurant1 on /, supports empty dish reset, custom category, and all subpages', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);
    await loginRoleViaUi(page, ACCOUNTS.RESTAURANT, PASSWORDS.ALL_USERS);

    expect(await page.evaluate(() => localStorage.getItem('userRole'))).toBe('RESTAURANT');

    // Self-filter on homepage
    await expect(page.getByText("chaveenreddy11's Home Food").first()).toBeVisible();
    await expect(page.getByText('Restaurant1')).toHaveCount(0);

    // Menu form reset & Other custom category check
    await page.goto('/restaurant-dashboard/menu');
    await expect(page.getByText('Menu Management')).toBeVisible();
    await expect(page.getByText('Biryani').first()).toBeVisible();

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

    await addDialog.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Other (Add New Category)' }).click();
    const customInput = addDialog.getByPlaceholder('Enter new category name...');
    await expect(customInput).toBeVisible();
    await customInput.fill('Chef Special Curries');
    await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addDialog.getByRole('combobox', { name: 'Category' })).toContainText('Chef Special Curries');
    await addDialog.getByRole('button', { name: 'Cancel' }).click();

    for (const route of [
      '/restaurant-dashboard',
      '/restaurant-dashboard/orders',
      '/restaurant-dashboard/offers',
      '/restaurant-dashboard/analytics',
      '/restaurant-dashboard/feedback',
      '/restaurant-dashboard/support',
      '/restaurant-dashboard/settings',
    ]) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });

  test('[FAIL TDD] TC-R02 (BRD-FR-09.1 Major): Restaurant Orders "New" tab includes Pending Approval / Provider Confirmed statuses', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.RESTAURANT, PASSWORDS.ALL_USERS);

    await page.route('**/api/v1/orders/restaurant/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'mock-new-order-1',
            customerId: 'c-1',
            customerName: 'Pending Customer',
            sourceType: 'Restaurant',
            sourceId: 'dc0bbb5e-1987-455b-8266-f9033e5035ae',
            sourceName: 'Restaurant1',
            currentStatusId: 'Pending Approval',
            totalAmount: 199,
            paymentStatus: 'Paid',
            orderPlacedAt: new Date().toISOString(),
            items: [{ id: 'i-1', itemName: 'Biryani', quantity: 1, unitPrice: 199, totalPrice: 199 }],
          },
        ]),
      });
    });

    await page.goto('/restaurant-dashboard/orders');
    await page.getByRole('tab', { name: /New/i }).click();
    await expect(
      page.getByText('Pending Customer'),
      'BRD-FR-09.1 Major defect: Restaurant Orders "New" tab filters strictly for Confirmed and hides Pending Approval orders'
    ).toBeVisible({ timeout: 2_500 });
  });

  test('[FAIL TDD] TC-R03 (BRD-FR-09.1 Major): Restaurant Overview totalRevenue excludes Cancelled orders', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.RESTAURANT, PASSWORDS.ALL_USERS);

    await page.route('**/api/v1/orders/restaurant/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'mock-ord-ok',
            customerName: 'Cust A',
            currentStatusId: 'Delivered',
            totalAmount: 100,
            orderPlacedAt: new Date().toISOString(),
            items: [],
          },
          {
            id: 'mock-ord-cancel',
            customerName: 'Cust B',
            currentStatusId: 'Cancelled',
            totalAmount: 500,
            orderPlacedAt: new Date().toISOString(),
            items: [],
          },
        ]),
      });
    });

    await page.goto('/restaurant-dashboard');
    await expect(
      page.getByText('$100.00').first(),
      'BRD-FR-09.1 Major defect: Restaurant Overview totalRevenue summed Cancelled order ($600 instead of $100)'
    ).toBeVisible({ timeout: 2_500 });
  });
});

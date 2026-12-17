import { test, expect } from '@playwright/test';
import { ACCOUNTS, PASSWORDS, attachErrorListeners, clearSession, loginRoleViaUi } from './tdd-helpers';

test.describe('Chef Partner Role (CHEF: saparesandeep@gmail.com) (BRD FR-06, FR-09)', () => {
  test('[PASS] TC-CH01 (BRD-FR-09.2 / NFR-05): Logs in as CHEF with 12345@Tx, hides Chef 1 on /, supports Add Dish & Other category, and all subpages load cleanly', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);
    await loginRoleViaUi(page, ACCOUNTS.CHEF, PASSWORDS.ALL_USERS);

    expect(await page.evaluate(() => localStorage.getItem('userRole'))).toBe('CHEF');

    await expect(page.getByText('Restaurant1').first()).toBeVisible();
    await expect(page.getByText(/chef 1/i)).toHaveCount(0);

    await page.goto('/chef-dashboard/services');
    await expect(page.getByRole('heading', { name: 'Services & Menu' })).toBeVisible();

    await page.getByRole('button', { name: 'Add Dish' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add Menu Item' });
    await expect(addDialog).toBeVisible();

    await addDialog.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Other (Add New Category)' }).click();
    const customInput = addDialog.getByPlaceholder('Enter new category name...');
    await expect(customInput).toBeVisible();
    await customInput.fill('Royal Degustation');
    await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addDialog.getByRole('combobox', { name: 'Category' })).toContainText('Royal Degustation');
    await addDialog.getByRole('button', { name: 'Cancel' }).click();

    for (const route of [
      '/chef-dashboard/bookings',
      '/chef-dashboard/earnings',
      '/chef-dashboard/analytics',
      '/chef-dashboard/reviews',
      '/chef-dashboard/support',
      '/chef-dashboard/settings',
    ]) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });

  test('[FAIL TDD] TC-CH02 (BRD-FR-09.1 Critical): Chef Dashboard Overview loads live bookings/earnings rather than reading missing "user-id" key', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.CHEF, PASSWORDS.ALL_USERS);

    // Ensure non-empty live bookings/earnings/reviews from API
    await page.route('**/api/v1/chef-bookings/owner/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 'b-1', customerName: 'Test Event', eventDate: new Date(Date.now() + 86400000).toISOString(), status: 'Accepted', totalAmount: 900 },
        ]),
      });
    });
    await page.route('**/api/v1/chef-bookings/owner/*/earnings', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ earnings: 900 }) });
    });

    await page.goto('/chef-dashboard');
    await expect(page.getByText('Welcome back').first()).toBeVisible();
    await expect(
      page.getByText('Test Event').first(),
      'BRD-FR-09.1 Critical defect: chef-dashboard/page.tsx reads localStorage.getItem("user-id") instead of "userId", rendering all Overview KPIs/Recent Bookings empty'
    ).toBeVisible({ timeout: 2_500 });
  });

  test('[FAIL TDD] TC-CH03 (BRD-FR-01.6 Major): Chef Dashboard sidebar Logout button signs user out and clears token', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.CHEF, PASSWORDS.ALL_USERS);
    await page.goto('/chef-dashboard');

    await page.getByText('Logout').first().click();
    await page.waitForTimeout(1000);

    const tokenAfter = await page.evaluate(() => localStorage.getItem('token'));
    expect(tokenAfter,
      'BRD-FR-01.6 Major defect: chef-dashboard/layout.tsx Logout is a dead href="#" link that never clears auth session'
    ).toBeNull();
  });

  test('[FAIL TDD] TC-CH04 (BRD-FR-09.1 Major): Chef Earnings chart XAxis dataKey matches trendData keys', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.CHEF, PASSWORDS.ALL_USERS);
    await page.goto('/chef-dashboard/earnings');

    const chartXAxisLabels = await page.locator('.recharts-xAxis .recharts-cartesian-axis-tick-value').count();
    expect(chartXAxisLabels,
      'BRD-FR-09.1 Major defect: ChefChart.tsx expects dataKey="name" while earnings/page.tsx supplies { month, earnings }'
    ).toBeGreaterThan(0);
  });
});

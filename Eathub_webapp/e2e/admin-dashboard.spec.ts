import { test, expect } from '@playwright/test';
import { attachErrorListeners, clearSession } from './helpers';

test.describe('Admin Dashboard', () => {
  test('All admin dashboard tabs load platform data without errors', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);

    await page.goto('/admin/dashboard?tab=overview');
    await expect(page.getByText('Total Orders').first()).toBeVisible();
    await expect(page.getByText('Active Partners').first()).toBeVisible();

    for (const tab of ['registrations', 'orders', 'bookings', 'settings']) {
      await page.goto(`/admin/dashboard?tab=${tab}`);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });
});

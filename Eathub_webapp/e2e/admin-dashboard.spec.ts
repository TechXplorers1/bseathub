import { test, expect } from '@playwright/test';
import { attachErrorListeners, clearSession } from './helpers';

test.use({
  baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:9004',
});

function createFakeJwt(payload: Record<string, unknown>) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

test.describe('Admin Dashboard Access Control', () => {
  test('never renders admin pages when unauthenticated and redirects to login', async ({ page }) => {
    await page.goto('/');
    await clearSession(page);

    await page.goto('/admin/dashboard?tab=overview');
    await page.waitForURL(/\/login/);
    await expect(page.getByText('Admin Panel')).toHaveCount(0);
    await expect(page.getByText('Total Orders')).toHaveCount(0);
  });

  test('never renders admin pages for non-admin users or forged localStorage admin sessions', async ({ page }) => {
    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/auth/admin/verify')) {
        await route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Admin access required.' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    const forgedJwt = createFakeJwt({
      sub: 'admin@gmail.com',
      role: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    await page.addInitScript((token) => {
      localStorage.setItem('token', token);
      localStorage.setItem('userRole', 'ADMIN');
      localStorage.setItem('userEmail', 'admin@gmail.com');
    }, forgedJwt);

    await page.goto('/admin/dashboard?tab=overview');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Admin Panel')).toHaveCount(0);
  });

  test('allows verified admin@gmail.com login to view all admin dashboard tabs', async ({ page }) => {
    const errors = attachErrorListeners(page);
    const adminJwt = createFakeJwt({
      sub: 'admin@gmail.com',
      role: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/auth/login')) {
        const body = route.request().postDataJSON();
        if (body?.email === 'admin@gmail.com' && body?.password === '12345@Tx') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              token: adminJwt,
              email: 'admin@gmail.com',
              role: 'ADMIN',
              providerId: null,
              name: 'EatHub Admin',
              avatarUrl: null,
              userId: 'admin-1',
            }),
          });
          return;
        }
        await route.fulfill({ status: 401, body: 'Invalid admin email or password' });
        return;
      }
      if (url.includes('/auth/admin/verify')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ authorized: true, email: 'admin@gmail.com', role: 'ADMIN' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    await page.goto('/login');
    await page.getByPlaceholder('email@eathub.com').fill('admin@gmail.com');
    await page.getByPlaceholder('••••••••').fill('12345@Tx');
    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await page.waitForURL(/\/admin\/dashboard/);
    await expect(page.getByText('Total Orders').first()).toBeVisible();
    await expect(page.getByText('Active Partners').first()).toBeVisible();

    for (const tab of ['registrations', 'orders', 'bookings', 'settings']) {
      await page.goto(`/admin/dashboard?tab=${tab}`);
      await expect(page.locator('main').first()).toBeVisible();
    }

    await page.goto('/admin/dashboard?tab=bookings');
    await expect(page.getByRole('tab', { name: /Restaurants/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Home Foods/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Chefs/i })).toBeVisible();

    errors.assertClean();
  });
});

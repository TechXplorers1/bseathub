import { test, expect } from '@playwright/test';
import { attachErrorListeners, clearSession, loginViaUi } from './helpers';

test.describe('Authentication, Favorites, and Profile Flows', () => {
  test('Customer login issues >24h JWT, supports toggling favorites, /favorites, /profile save, and /dashboard', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await loginViaUi(page, 'bharath@techxplorers.in');

    // Verify token expiry is > 24h (7-day configuration)
    const tokenExpMs = await page.evaluate(() => {
      const token = localStorage.getItem('token') || '';
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload.exp * 1000;
    });
    expect(tokenExpMs).toBeGreaterThan(Date.now() + 25 * 60 * 60 * 1000);

    // Toggle favorite on Restaurant1 card on home page
    const restaurantLink = page.locator('a[href*="/restaurant/bharath2-tx-s-kitchen-6d8f5"]').first();
    await expect(restaurantLink).toBeVisible();
    await restaurantLink.locator('button').first().click();
    await expect(page.getByText('Added to Favorites').first()).toBeVisible();

    // Verify item renders on /favorites and toggle back off cleanly
    await page.goto('/favorites');
    await expect(page.getByRole('heading', { name: 'Your Favourites' })).toBeVisible();
    const favRestaurantCard = page.locator('a[href*="/restaurant/bharath2-tx-s-kitchen-6d8f5"]').first();
    await expect(favRestaurantCard).toBeVisible();
    await favRestaurantCard.locator('button').first().click();
    await expect(page.getByText('Removed from Favorites').first()).toBeVisible();

    // Verify /profile loads & saves without 401 token error
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'Your Profile' })).toBeVisible();
    await expect(page.locator('input[disabled]').first()).toHaveValue('bharath@techxplorers.in');
    await page.getByRole('button', { name: 'Save All Changes' }).click();
    await expect(page.getByText('Profile Updated').first()).toBeVisible();

    // Verify customer dashboard & track-order
    await page.goto('/dashboard');
    await expect(page.locator('main').first()).toBeVisible();

    await page.goto('/track-order');
    await expect(page.locator('main').first()).toBeVisible();

    errors.assertClean();
  });

  test('Expired JWT in localStorage is automatically cleared and redirects to /login on /profile and /favorites', async ({ page }) => {
    await page.goto('/');
    await clearSession(page);

    // Inject an already-expired JWT payload (exp = 1000)
    await page.evaluate(() => {
      const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = btoa(JSON.stringify({ sub: 'bharath@techxplorers.in', role: 'USER', exp: 1000 }));
      localStorage.setItem('token', `${header}.${payload}.invalidsig`);
      localStorage.setItem('userEmail', 'bharath@techxplorers.in');
      localStorage.setItem('eathubLoggedIn', 'true');
    });

    await page.goto('/profile');
    await page.waitForURL(/\/login/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

    // Re-inject expired JWT and verify /favorites also redirects cleanly
    await page.evaluate(() => {
      const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = btoa(JSON.stringify({ sub: 'bharath@techxplorers.in', role: 'USER', exp: 1000 }));
      localStorage.setItem('token', `${header}.${payload}.invalidsig`);
    });

    await page.goto('/favorites');
    await page.waitForURL(/\/login/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });
});

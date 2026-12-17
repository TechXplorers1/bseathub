import { test, expect } from '@playwright/test';
import { ACCOUNTS, PASSWORDS, attachErrorListeners, clearSession, loginRoleViaUi } from './tdd-helpers';

test.describe('Customer Role (USER: bharath@techxplorers.in) (BRD FR-01, FR-04, FR-07, FR-08)', () => {
  test('[PASS] TC-C01 (BRD-FR-01.1 / FR-07.2): Customer logs in with 12345@Tx, loads /profile & international PhoneInput, /dashboard & /reviews cleanly', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);
    await loginRoleViaUi(page, ACCOUNTS.CUSTOMER, PASSWORDS.ALL_USERS);

    expect(await page.evaluate(() => localStorage.getItem('userRole'))).toBe('USER');

    const tokenExpMs = await page.evaluate(() => {
      const token = localStorage.getItem('token') || '';
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload.exp * 1000;
    });
    expect(tokenExpMs).toBeGreaterThan(Date.now() + 25 * 60 * 60 * 1000);

    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'Your Profile' })).toBeVisible();
    await expect(page.locator('input[disabled]').first()).toHaveValue(ACCOUNTS.CUSTOMER);
    await page.getByRole('button', { name: 'Save All Changes' }).click();
    await expect(page.getByText('Profile Updated').first()).toBeVisible();

    await page.goto('/dashboard');
    await expect(page.locator('main').first()).toBeVisible();

    await page.goto('/reviews');
    await expect(page.locator('main').first()).toBeVisible();

    errors.assertClean();
  });

  test('[PASS] TC-C02 (BRD-FR-07.1): Customer toggles favorite Restaurant1 on & off cleanly via /favorites', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await loginRoleViaUi(page, ACCOUNTS.CUSTOMER, PASSWORDS.ALL_USERS);

    const restaurantLink = page.locator('a[href*="/restaurant/bharath2-tx-s-kitchen-6d8f5"]').first();
    await expect(restaurantLink).toBeVisible();
    await restaurantLink.locator('button').first().click();
    await expect(page.getByText('Added to Favorites').first()).toBeVisible();

    await page.goto('/favorites');
    await expect(page.getByRole('heading', { name: 'Your Favourites' })).toBeVisible();
    const favCard = page.locator('a[href*="/restaurant/bharath2-tx-s-kitchen-6d8f5"]').first();
    await expect(favCard).toBeVisible();
    await favCard.locator('button').first().click();
    await expect(page.getByText('Removed from Favorites').first()).toBeVisible();

    errors.assertClean();
  });

  test('[FAIL TDD] TC-C03 (BRD-FR-01.1 Critical): Login with wrong password MUST be rejected', async ({ page }) => {
    await page.goto('/login');
    await clearSession(page);
    await page.getByPlaceholder('email@eathub.com').fill(ACCOUNTS.CUSTOMER);
    await page.getByPlaceholder('••••••••').fill('INVALID_PASSWORD_999');
    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await page.waitForTimeout(1500);
    await expect(
      page,
      'BRD-FR-01.1 Critical defect: Login with wrong password succeeded and redirected away from /login'
    ).toHaveURL(/\/login/, { timeout: 2_000 });
  });

  test('[FAIL TDD] TC-C04 (BRD-FR-07.1 Medium): Unfavoriting on /favorites immediately removes card from current tab', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.CUSTOMER, PASSWORDS.ALL_USERS);

    const restaurantLink = page.locator('a[href*="/restaurant/bharath2-tx-s-kitchen-6d8f5"]').first();
    await restaurantLink.locator('button').first().click();
    await expect(page.getByText('Added to Favorites').first()).toBeVisible();

    await page.goto('/favorites');
    const favCard = page.locator('a[href*="/restaurant/bharath2-tx-s-kitchen-6d8f5"]').first();
    await expect(favCard).toBeVisible();
    await favCard.locator('button').first().click();
    await expect(page.getByText('Removed from Favorites').first()).toBeVisible();

    await expect(
      favCard,
      'BRD-FR-07.1 Medium defect: Unfavorited card stayed visible on /favorites until tab switch'
    ).toHaveCount(0, { timeout: 2_000 });
  });

  test('[FAIL TDD] TC-C05 (BRD-FR-04.1 Critical): Adding items from two different providers must isolate carts instead of mixing vendors into one order', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.CUSTOMER, PASSWORDS.ALL_USERS);

    await page.goto('/restaurant/bharath2-tx-s-kitchen-6d8f5');
    await page.getByText('Dish1').first().click();
    await page.getByRole('button', { name: 'Add To Cart' }).click();
    await expect(page.getByText('Added to cart').first()).toBeVisible();

    await page.goto('/home-food/chaveenreddy11-s-home-food-da426');
    await page.getByText('Homefood-Dish1').first().click();
    await page.getByRole('button', { name: 'Add To Cart' }).click();
    await expect(page.getByText('Added to cart').first()).toBeVisible();

    const distinctProviders = await page.evaluate(() => {
      const cart = JSON.parse(localStorage.getItem('cart') || '[]');
      return new Set(cart.map((c: any) => c.providerId)).size;
    });
    expect(
      distinctProviders,
      'BRD-FR-04.1 Critical defect: Cart allowed mixing multiple providers into a single OrderRequest'
    ).toBeLessThanOrEqual(1);
  });

  test('[FAIL TDD] TC-C06 (BRD-FR-01.3 Major): Standalone /register page must post to /api/v1/auth/register (not 404 /api/auth/register)', async ({ page }) => {
    await page.goto('/register');
    const urlHits: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/auth/register')) urlHits.push(req.url());
    });
    await page.getByPlaceholder('Name').fill('Temp Test');
    await page.getByPlaceholder('Email').fill('temp_no_submit@example.com');
    await page.getByPlaceholder('Password').fill('Test@1234');
    await page.getByRole('button', { name: /Register/i }).first().click();
    await page.waitForTimeout(1000);
    expect(
      urlHits.some((u) => u.includes('/api/v1/auth/register')),
      `BRD-FR-01.3 defect: /register posted to ${urlHits.join(', ')} instead of /api/v1/auth/register`
    ).toBe(true);
  });
});

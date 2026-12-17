import { test, expect } from '@playwright/test';
import { attachErrorListeners, clearSession } from './helpers';

test.describe('Public Discovery & Customer Browsing', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearSession(page);
  });

  test('Home page displays Home Food, Restaurants, and Private Chefs cleanly', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /^Home Food/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Restaurants/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Book a Private Chef' })).toBeVisible();

    await expect(page.getByText("chaveenreddy11's Home Food").first()).toBeVisible();
    await expect(page.getByText('Restaurant1').first()).toBeVisible();
    await expect(page.getByText(/chef 1/i).first()).toBeVisible();

    errors.assertClean();
  });

  test('Category listing pages (/home-food, /restaurants, /chefs) load providers', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/home-food');
    await expect(page.getByText("chaveenreddy11's Home Food").first()).toBeVisible();

    await page.goto('/restaurants');
    await expect(page.getByText('Restaurant1').first()).toBeVisible();

    await page.goto('/chefs');
    await expect(page.getByRole('heading', { name: 'Book a Private Chef' })).toBeVisible();
    await expect(page.getByText(/chef 1/i).first()).toBeVisible();

    errors.assertClean();
  });

  test('Provider detail pages load menus/services and guest Add To Cart opens login prompt', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/restaurant/bharath2-tx-s-kitchen-6d8f5');
    await expect(page.getByRole('heading', { name: 'Restaurant1' }).first()).toBeVisible();
    await expect(page.getByText('Dish1').first()).toBeVisible();

    await page.getByText('Dish1').first().click();
    await page.getByRole('button', { name: 'Add To Cart' }).click();
    await expect(page.getByRole('heading', { name: 'Join the Flavor Club!' })).toBeVisible();

    await page.goto('/home-food/chaveenreddy11-s-home-food-da426');
    await expect(page.getByRole('heading', { name: "chaveenreddy11's Home Food" }).first()).toBeVisible();
    await expect(page.getByText('Homefood-Dish1').first()).toBeVisible();

    await page.goto('/restaurant/saparesandeep-a82a5?chef=chef%201');
    await expect(page.getByText(/chef 1/i).first()).toBeVisible();

    errors.assertClean();
  });

  test('Offers subpage, category filter, search, and nearby map pages load', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/offers/free');
    await expect(page.getByText(/Free Delivery/i).first()).toBeVisible();
    await expect(page.getByText('Homefood-Dish1').first()).toBeVisible();

    await page.goto('/category/Indian');
    await expect(page.locator('main').first()).toBeVisible();

    await page.goto('/search?q=Restaurant1');
    await expect(page.getByText('Restaurant1').first()).toBeVisible();

    await page.goto('/nearby');
    await expect(page.getByRole('heading', { name: 'Discover Nearby' })).toBeVisible();

    errors.assertClean();
  });
});

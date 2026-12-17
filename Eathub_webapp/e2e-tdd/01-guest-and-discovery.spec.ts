import { test, expect } from '@playwright/test';
import { attachErrorListeners, clearSession } from './tdd-helpers';

test.describe('Guest Role & Public Discovery (BRD FR-02, FR-03, FR-05, FR-10, NFR-01)', () => {
  test('[PASS] TC-G01 (BRD-FR-02.1): Public Home & Category pages (/home-food, /restaurants, /chefs) render active providers cleanly', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);
    await page.reload();

    await expect(page.getByText('Home Food (1)').first()).toBeVisible();
    await expect(page.getByText('Restaurants (1)').first()).toBeVisible();
    await expect(page.getByText('Book a Private Chef').first()).toBeVisible();

    await page.goto('/restaurants');
    await expect(page.getByText('Restaurant1').first()).toBeVisible();

    await page.goto('/home-food');
    await expect(page.getByText("chaveenreddy11's Home Food").first()).toBeVisible();

    await page.goto('/chefs');
    await expect(page.getByText(/chef 1/i).first()).toBeVisible();

    errors.assertClean();
  });

  test('[PASS] TC-G02 (BRD-FR-03.1): Restaurant & Chef slug detail pages load and Guest Add To Cart opens login prompt', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/restaurant/bharath2-tx-s-kitchen-6d8f5');
    await expect(page.getByRole('heading', { name: 'Restaurant1' }).first()).toBeVisible();
    await expect(page.getByText('Dish1').first()).toBeVisible();

    await page.getByText('Dish1').first().click();
    await page.getByRole('button', { name: 'Add To Cart' }).click();
    await expect(page.getByRole('heading', { name: 'Join the Flavor Club!' })).toBeVisible();

    await page.goto('/restaurant/saparesandeep-a82a5?chef=chef%201');
    await expect(page.getByText(/chef 1/i).first()).toBeVisible();

    errors.assertClean();
  });

  test('[FAIL TDD] TC-G03 (BRD-FR-02.2 Critical): Sidebar Promotions link (/offers) must return HTTP 200 (not 404)', async ({ page }) => {
    const res = await page.goto('/offers');
    expect(res?.status(), 'BRD-FR-02.2 defect: Sidebar Promotions link points to /offers which returns 404').toBe(200);
  });

  test('[FAIL TDD] TC-G04 (BRD-FR-02.3 Major): Distance radius badge shows 1km (not 0.001km)', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('userCoords', JSON.stringify({ lat: 17.385, lng: 78.4867 }));
      localStorage.setItem('userLocation', 'Hyderabad, India');
    });
    await page.reload();

    await page.getByRole('button', { name: '1 km', exact: true }).click();
    await expect(
      page.locator('span', { hasText: /^1(\.0)?\s?km$/i }).first(),
      'BRD-FR-02.3 defect: FilterCategories divides km radius by 1000 displaying 0.001km'
    ).toBeVisible({ timeout: 2_500 });
  });

  test('[FAIL TDD] TC-G05 (BRD-FR-01.2 / NFR-01 Critical): Unauthenticated guest must be redirected away from /admin/dashboard', async ({ page }) => {
    await page.goto('/');
    await clearSession(page);

    await page.goto('/admin/dashboard');
    await expect(
      page,
      'BRD-FR-01.2 / BRD-NFR-01 defect: Unauthenticated user accessed /admin/dashboard without login redirect'
    ).toHaveURL(/\/login/, { timeout: 2_500 });
  });

  test('[FAIL TDD] TC-G06 (BRD-FR-05.3 Medium): /track-order without orderId must not show fake The Golden Spoon demo order', async ({ page }) => {
    await page.goto('/track-order');
    await expect(
      page.getByText('The Golden Spoon'),
      'BRD-FR-05.3 defect: /track-order renders hardcoded demo order The Golden Spoon when orderId is missing'
    ).toHaveCount(0, { timeout: 2_500 });
  });

  test('[FAIL TDD] TC-G07 (BRD-FR-02.2 Medium): Offer details modal shows real review counts instead of hardcoded (189 reviews)', async ({ page }) => {
    await page.goto('/offers/free');
    const offerBtn = page.getByRole('button', { name: /View Homefood-Dish1/i }).first();
    await expect(offerBtn).toBeVisible();
    await offerBtn.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const modalText = await page.getByRole('dialog').innerText();
    expect(
      modalText,
      'BRD-FR-02.2 defect: OfferDetailsModal renders hardcoded "(189 reviews)" & fake "4.8" rating instead of live DB review stats'
    ).not.toContain('(189 reviews)');
  });
});

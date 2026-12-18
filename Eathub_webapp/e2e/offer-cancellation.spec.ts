import { test, expect } from '@playwright/test';

test.use({
  baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:9004',
});

test.describe('Restaurant Offer Cancellation Announcement Dialog', () => {
  test('opens dialogue box on Cancel Offer, previews announcement, and submits cancellation payload', async ({ page }) => {
    const mockedItems = [
      {
        id: 'item-offer-1',
        name: 'Butter Chicken Combo',
        price: 18.5,
        category: 'Mains',
        status: 'Available',
        isSpecial: true,
        imageId: '/placeholder-dish.jpg',
        providerId: 'rest-1',
        providerName: 'The Golden Spoon',
        providerType: 'restaurant',
        providerSlug: 'the-golden-spoon',
        isOnOffer: true,
        offerType: 'Percentage Discount',
        offerValue: 25,
        offerDescription: '25% OFF Dinner Special',
        offerStartDate: '2026-12-01',
        offerEndDate: '2026-12-31',
        offerStartTime: '18:00',
        offerEndTime: '22:00',
      },
    ];

    let capturedPayload: any = null;
    let offerCancelled = false;

    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/menu/restaurants/rest-1')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            offerCancelled
              ? [{ ...mockedItems[0], isOnOffer: false }]
              : mockedItems
          ),
        });
        return;
      }
      if (url.includes('/menu/item-offer-1/offer/cancel')) {
        capturedPayload = route.request().postDataJSON();
        offerCancelled = true;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            item: { ...mockedItems[0], isOnOffer: false },
            notifiedCount: 42,
            announcementTitle: capturedPayload.announcementTitle,
            announcementMessage: capturedPayload.announcementMessage,
          }),
        });
        return;
      }
      if (url.includes('/restaurants/id/rest-1')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'rest-1', name: 'The Golden Spoon', slug: 'the-golden-spoon' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('restaurantId', 'rest-1');
      localStorage.setItem('userRole', 'RESTAURANT');
      localStorage.setItem('userName', 'The Golden Spoon');
    });

    await page.goto('/restaurant-dashboard/offers');

    await expect(page.getByText('Butter Chicken Combo')).toBeVisible();
    await page.getByRole('button', { name: /Cancel Offer/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Cancel Offer & Announce' })).toBeVisible();

    // Select preset reason and verify live preview updates
    await dialog.getByRole('button', { name: 'Stock exhausted' }).click();
    await expect(dialog.locator('#offer-cancel-reason')).toHaveValue('Stock exhausted');
    await expect(dialog.getByText(/Customer Notification Preview/i)).toBeVisible();

    // Confirm cancellation & announcement
    await dialog.getByRole('button', { name: 'Cancel Offer & Announce' }).click();

    await expect(dialog).toBeHidden();
    expect(capturedPayload).toMatchObject({
      reason: 'Stock exhausted',
      notifyUsers: true,
      audience: 'ALL_CUSTOMERS',
    });
    expect(capturedPayload.announcementTitle).toContain('Butter Chicken Combo');
    expect(capturedPayload.announcementMessage).toContain('Stock exhausted');

    await expect(page.getByText('No Active Offers Found')).toBeVisible();
  });

  test('opens offer cancellation announcement dialog from restaurant menu actions dropdown', async ({ page }) => {
    const mockedItems = [
      {
        id: 'item-menu-1',
        name: 'Tandoori Platter',
        price: 22.0,
        category: 'Starters',
        status: 'Available',
        isSpecial: false,
        imageId: '/placeholder-dish.jpg',
        providerId: 'rest-1',
        providerName: 'The Golden Spoon',
        providerType: 'restaurant',
        providerSlug: 'the-golden-spoon',
        isOnOffer: true,
        offerType: 'Flash Deals',
        offerValue: 5,
      },
    ];

    let capturedPayload: any = null;

    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/menu/restaurants/rest-1')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockedItems),
        });
        return;
      }
      if (url.includes('/menu/item-menu-1/offer/cancel')) {
        capturedPayload = route.request().postDataJSON();
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            item: { ...mockedItems[0], isOnOffer: false },
            notifiedCount: 12,
            announcementTitle: capturedPayload.announcementTitle,
            announcementMessage: capturedPayload.announcementMessage,
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('restaurantId', 'rest-1');
      localStorage.setItem('userRole', 'RESTAURANT');
      localStorage.setItem('userName', 'The Golden Spoon');
    });

    await page.goto('/restaurant-dashboard/menu');
    await expect(page.getByText('Tandoori Platter')).toBeVisible();

    const row = page.locator('tr', { hasText: 'Tandoori Platter' }).first();
    await row.locator('button').last().click();
    await page.getByRole('menuitem', { name: /Cancel Offer & Announce/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Cancel Offer & Announce' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Limited-time promo ended' }).click();
    await dialog.getByRole('button', { name: /Past Customers & Followers/i }).click();
    await dialog.getByRole('button', { name: 'Cancel Offer & Announce' }).click();

    await expect(dialog).toBeHidden();
    expect(capturedPayload).toMatchObject({
      reason: 'Limited-time promo ended',
      notifyUsers: true,
      audience: 'TARGETED',
    });
  });
});

import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { attachErrorListeners, clearSession } from './tdd-helpers';

test.describe('Admin Portal Role (/admin/dashboard) & NFRs (BRD FR-10, NFR-05, NFR-06)', () => {
  test('[PASS] TC-A01 (BRD-FR-10.2): Direct access to /admin/dashboard renders Overview KPIs, Registrations, Orders, Bookings, and Settings with live API data', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);

    await page.goto('/admin/dashboard?tab=overview');
    await expect(page.getByText('Total Orders').first()).toBeVisible();
    await expect(page.getByText('Active Partners').first()).toBeVisible();
    await expect(page.getByText('Completed Bookings').first()).toBeVisible();

    for (const tab of ['registrations', 'orders', 'bookings', 'settings']) {
      await page.goto(`/admin/dashboard?tab=${tab}`);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });

  test('[FAIL TDD] TC-A02 (BRD-FR-10.2 Major): Admin Registrations shows actual pending requests rather than active providers without persisted actions', async ({ page }) => {
    await page.goto('/admin/dashboard?tab=registrations');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    const firstRowText = await page.locator('tbody tr').first().innerText();
    expect(
      firstRowText,
      'BRD-FR-10.2 defect: Pending Registrations displays already-Active partners instead of persisted pending queue'
    ).not.toContain('Active');
  });

  test('[FAIL TDD] TC-A03 (BRD-FR-10.2 Major): Admin Settings buttons (Save Organization Details) execute real API actions', async ({ page }) => {
    await page.goto('/admin/dashboard?tab=settings');

    let apiCalled = false;
    page.on('request', (req) => {
      if (['POST', 'PUT', 'PATCH'].includes(req.method()) && req.url().includes('/api/v1')) {
        apiCalled = true;
      }
    });

    await page.getByLabel('Legal Name').fill('EatHub Corp');
    await page.getByRole('button', { name: 'Save Organization Details' }).click();
    await page.waitForTimeout(800);
    expect(apiCalled, 'BRD-FR-10.2 defect: Admin Settings "Save Organization Details" button has no click/API handler').toBe(true);
  });

  test('[FAIL TDD] TC-A04 (BRD-NFR-06 Medium): Admin Settings 7-tab bar fits cleanly within 375px mobile viewport without overflowing container', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/admin/dashboard?tab=settings');
    await page.waitForTimeout(500);

    const overflowMetrics = await page.evaluate(() => {
      const list = document.querySelector('[role="tablist"]') as HTMLElement | null;
      const lastTab = list ? list.lastElementChild?.getBoundingClientRect() : null;
      return {
        docOverflow: document.documentElement.scrollWidth > window.innerWidth + 2,
        lastTabRight: lastTab ? Math.round(lastTab.right) : 0,
      };
    });
    expect(
      overflowMetrics.docOverflow || overflowMetrics.lastTabRight > 375,
      `BRD-NFR-06 defect: Admin Settings 7-tab bar overflows 375px viewport (lastTab.right=${overflowMetrics.lastTabRight}, docOverflow=${overflowMetrics.docOverflow})`
    ).toBe(false);
  });

  test('[FAIL TDD] TC-NFR-05 (BRD-NFR-05 Major): next.config.ts must not suppress TypeScript/ESLint build errors', async () => {
    const configPath = path.resolve(process.cwd(), 'next.config.ts');
    const content = fs.readFileSync(configPath, 'utf8');
    expect(content, 'BRD-NFR-05 defect: next.config.ts sets ignoreBuildErrors: true').not.toContain('ignoreBuildErrors: true');
    expect(content, 'BRD-NFR-05 defect: next.config.ts sets ignoreDuringBuilds: true').not.toContain('ignoreDuringBuilds: true');
  });
});

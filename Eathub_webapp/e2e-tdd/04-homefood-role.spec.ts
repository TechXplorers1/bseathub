import { test, expect } from '@playwright/test';
import { ACCOUNTS, PASSWORDS, attachErrorListeners, clearSession, loginRoleViaUi } from './tdd-helpers';

test.describe('Home Food Partner Role (HOMEFOOD: chaveenreddy11@gmail.com) (BRD FR-01, FR-09)', () => {
  test('[PASS] TC-HF01 (BRD-FR-09.1 / FR-09.2): Logs in as HOMEFOOD with 12345@Tx, hides own kitchen on /, supports empty form reset & custom category, and all subpages load cleanly', async ({ page }) => {
    const errors = attachErrorListeners(page);

    await page.goto('/');
    await clearSession(page);
    await loginRoleViaUi(page, ACCOUNTS.HOMEFOOD, PASSWORDS.ALL_USERS);

    expect(await page.evaluate(() => localStorage.getItem('userRole'))).toBe('HOMEFOOD');

    await expect(page.getByText('Restaurant1').first()).toBeVisible();
    await expect(page.getByText("chaveenreddy11's Home Food")).toHaveCount(0);

    await page.goto('/home-food-dashboard/menu');
    await expect(page.getByText('Menu Management')).toBeVisible();

    await page.getByRole('button', { name: 'Add New Dish' }).click();
    const addDialog = page.getByRole('dialog', { name: 'Add New Dish' });
    await expect(addDialog).toBeVisible();
    await expect(addDialog.getByLabel('Dish Name')).toHaveValue('');

    await addDialog.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Other (Add New Category)' }).click();
    const customInput = addDialog.getByPlaceholder('Enter new category name...');
    await expect(customInput).toBeVisible();
    await customInput.fill('Regional Thali');
    await addDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addDialog.getByRole('combobox', { name: 'Category' })).toContainText('Regional Thali');
    await addDialog.getByRole('button', { name: 'Cancel' }).click();

    for (const route of [
      '/home-food-dashboard',
      '/home-food-dashboard/orders',
      '/home-food-dashboard/offers',
      '/home-food-dashboard/analytics',
      '/home-food-dashboard/feedback',
      '/home-food-dashboard/support',
      '/home-food-dashboard/settings',
    ]) {
      await page.goto(route);
      await expect(page.locator('main').first()).toBeVisible();
    }

    errors.assertClean();
  });

  test('[FAIL TDD] TC-HF02 (BRD-FR-01.6 Minor): Home Food logout preserves saved userLocation and dispatches auth-change', async ({ page }) => {
    await loginRoleViaUi(page, ACCOUNTS.HOMEFOOD, PASSWORDS.ALL_USERS);
    await page.evaluate(() => {
      localStorage.setItem('userLocation', 'Hyderabad, India');
    });

    await page.goto('/home-food-dashboard');
    page.once('dialog', (d) => d.accept());
    const authChangeFired = page.evaluate(() =>
      new Promise<boolean>((resolve) => {
        window.addEventListener('auth-change', () => resolve(true), { once: true });
        setTimeout(() => resolve(false), 1500);
      })
    );
    await page.getByText('Logout').first().click();

    const [fired, locAfterLogout] = await Promise.all([
      authChangeFired,
      page.evaluate(() => localStorage.getItem('userLocation')),
    ]);
    expect(fired, 'BRD-FR-01.6 defect: Home Food handleLogout cleared localStorage without dispatching auth-change').toBe(true);
    expect(locAfterLogout, 'BRD-FR-01.6 defect: Home Food handleLogout called localStorage.clear() erasing userLocation').toBe('Hyderabad, India');
  });
});

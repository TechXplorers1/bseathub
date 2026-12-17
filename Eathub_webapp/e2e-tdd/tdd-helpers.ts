import { Page, expect } from '@playwright/test';

export const PASSWORDS = {
  ALL_USERS: '12345@Tx',
} as const;

export const ACCOUNTS = {
  CUSTOMER: 'bharath@techxplorers.in',
  RESTAURANT: 'bharath2.tx@gmail.com',
  HOMEFOOD: 'chaveenreddy11@gmail.com',
  CHEF: 'saparesandeep@gmail.com',
} as const;

export interface ErrorCollector {
  failedApiResponses: string[];
  pageErrors: string[];
  consoleErrors: string[];
  assertClean: () => void;
}

export function attachErrorListeners(page: Page): ErrorCollector {
  const failedApiResponses: string[] = [];
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('response', (res) => {
    const url = res.url();
    if (res.status() >= 400 && !url.includes('favicon.ico')) {
      failedApiResponses.push(`${res.status()} ${url}`);
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  return {
    failedApiResponses,
    pageErrors,
    consoleErrors,
    assertClean: () => {
      expect(failedApiResponses, `Failed HTTP responses: ${failedApiResponses.join('\n')}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
      expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
    },
  };
}

export async function clearSession(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.dispatchEvent(new Event('auth-change'));
  });
}

export async function loginRoleViaUi(
  page: Page,
  email: string,
  password: string = PASSWORDS.ALL_USERS
) {
  await page.goto('/login');
  await page.getByText('Welcome Back').waitFor({ state: 'visible' });
  await page.getByPlaceholder('email@eathub.com').fill(email);
  await page.getByPlaceholder('••••••••').fill(password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
}

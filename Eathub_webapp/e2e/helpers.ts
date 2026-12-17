import { expect, type Page } from '@playwright/test';

export interface ErrorCollector {
  consoleErrors: string[];
  pageErrors: string[];
  failedApiResponses: string[];
  assertClean: () => void;
}

export function attachErrorListeners(page: Page): ErrorCollector {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedApiResponses: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('response', (res) => {
    const url = res.url();
    if (res.status() >= 400) {
      failedApiResponses.push(`${res.status()} ${url}`);
    }
  });

  return {
    consoleErrors,
    pageErrors,
    failedApiResponses,
    assertClean: () => {
      expect(failedApiResponses, `Failed HTTP responses: ${failedApiResponses.join('\n')}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
      expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
    },
  };
}

export async function loginViaUi(page: Page, email: string, password = 'Test@1234') {
  await page.goto('/login');
  await page.getByText('Welcome Back').waitFor({ state: 'visible' });
  await page.getByPlaceholder('email@eathub.com').fill(email);
  await page.getByPlaceholder('••••••••').fill(password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

export async function clearSession(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
    window.dispatchEvent(new Event('auth-change'));
  });
}

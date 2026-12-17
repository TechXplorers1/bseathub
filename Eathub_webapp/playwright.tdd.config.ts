import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-tdd',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'tdd-results.json' }],
    ['html', { open: 'never', outputFolder: 'playwright-report-tdd' }],
  ],
  use: {
    baseURL: 'http://localhost:9004',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});

import { test, expect } from '@playwright/test';

test.use({
  baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:9004',
});

test.describe('OTP Session Timeout and Resend OTP', () => {
  test('shows Resend OTP after OTP session timeout in Home Food registration and resets session on resend', async ({ page }) => {
    await page.clock.install();

    let sendOtpCalls = 0;
    let verifyOtpCalls = 0;

    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/auth/send-otp')) {
        sendOtpCalls += 1;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'OTP sent successfully' }),
        });
        return;
      }
      if (url.includes('/auth/verify-otp')) {
        verifyOtpCalls += 1;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'OTP verified successfully' }),
        });
        return;
      }
      if (url.includes('/auth/partner/register')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            token: 'mock-token',
            email: 'sandeep@techxplorers.in',
            role: 'HOMEFOOD',
            providerId: 'hf-1',
            name: 'sandeep',
            userId: 'u-1',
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

    await page.goto('/partner');

    // Open Home Food Registration (1st card: Home Food, Restaurant, Chef)
    const registerButtons = page.getByRole('button', { name: 'Register Now' });
    await registerButtons.nth(0).click();

    const regDialog = page.getByRole('dialog', { name: 'Home Food Registration' });
    await expect(regDialog).toBeVisible();

    await regDialog.getByPlaceholder('owner@example.com').fill('sandeep@techxplorers.in');
    const passwordInputs = regDialog.getByPlaceholder('••••••••');
    await passwordInputs.nth(0).fill('StrongPass@1');
    await passwordInputs.nth(1).fill('StrongPass@1');
    await regDialog.getByRole('button', { name: 'Send OTP & Register' }).click();

    const otpDialog = page.getByRole('dialog', { name: 'Verify Your Email' });
    await expect(otpDialog).toBeVisible();
    expect(sendOtpCalls).toBe(1);
    await expect(otpDialog.getByText(/OTP session expires in/i)).toBeVisible();
    await expect(otpDialog.getByRole('button', { name: 'Resend OTP' })).toHaveCount(0);

    // Fast-forward past 5-minute OTP session timeout
    await page.clock.runFor(301_000);

    await expect(otpDialog.getByText(/OTP session timed out/i)).toBeVisible();
    const resendBtn = otpDialog.getByRole('button', { name: 'Resend OTP' });
    await expect(resendBtn).toBeVisible();
    await expect(otpDialog.getByRole('button', { name: 'Verify & Register' })).toBeDisabled();

    // Resend OTP and verify countdown + button re-enabled
    await resendBtn.click();
    expect(sendOtpCalls).toBe(2);
    await expect(otpDialog.getByText(/OTP session expires in/i)).toBeVisible();
    await expect(otpDialog.getByRole('button', { name: 'Verify & Register' })).toBeEnabled();

    await otpDialog.getByPlaceholder('000000').fill('123456');
    await otpDialog.getByRole('button', { name: 'Verify & Register' }).click();
    await expect.poll(() => verifyOtpCalls).toBe(1);
  });
});

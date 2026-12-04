const { test, expect } = require('@playwright/test');

test('landing renders', async ({ page }) => {
  const res = await page.goto('/');
  expect(res.status()).toBe(200);
  await expect(page.locator('h1')).toContainText('Your identity');
});

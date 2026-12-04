const { test, expect } = require('./fixtures');

test('landing renders', async ({ page }) => {
  const res = await page.goto('/');
  expect(res.status()).toBe(200);
  await expect(page.locator('h1')).toContainText('business card people actually keep');
});

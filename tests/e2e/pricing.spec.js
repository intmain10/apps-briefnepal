const { test, expect } = require('./fixtures');

test('upgrade page sends signed-out visitors to sign in first', async ({ page }) => {
  await page.goto('/upgrade');
  await expect(page).toHaveURL(/\/login\?next=%2Fupgrade/);
});

const { test, expect } = require('./fixtures');

test('upgrade page sends signed-out visitors to sign in first', async ({ page }) => {
  await page.goto('/upgrade');
  await expect(page).toHaveURL(/\/login\?next=%2Fupgrade/);
});

test('landing shows NPR pricing and drops the old free-forever claims', async ({ page }) => {
  await page.goto('/');
  const pricing = page.locator('#pricing');
  await expect(pricing).toContainText('Rs 299');
  await expect(pricing).toContainText('Rs 2,499');
  const text = await page.locator('body').innerText();
  expect(text).not.toContain('Free forever ·');
  expect(text).not.toContain('Free forever. Here’s the deal.');
  expect(text).not.toContain("Free forever. Here's the deal.");
});

const { test, expect } = require('./fixtures');

for (const path of ['/new', '/login', '/signup', '/contacts']) {
  test(`title on ${path} is Cardly-only`, async ({ page }) => {
    await page.goto(path);
    const title = await page.title();
    expect(title).toMatch(/ · Cardly$/);
    expect(title).not.toMatch(/Toolzy|2\.0/);
  });
}

test('landing counts only the 12 current templates', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#templates h2')).toContainText('12 designs');
  await expect(page.locator('#templates .lp-tpl')).toHaveCount(12);
});

test('verified badge says what it means', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/render-card.html');
  await page.evaluate(() => window.renderAll(['Audit Test']));
  const label = await page.locator('[data-case="glass|dark|Audit Test"] .cd-badge').getAttribute('aria-label');
  expect(label).toBe('Email verified');
});

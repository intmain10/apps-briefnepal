const { test, expect } = require('./fixtures');

const FIXTURE = '/tests/e2e/fixtures/render-card.html';

test('upgrade sheet explains the locked template and closes on Escape', async ({ page }) => {
  await page.goto(FIXTURE);
  await page.evaluate(() => window.CardlyUpsell.open('template'));
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('This template is part of Pro.');
  await expect(dialog).toContainText('Rs 299 for a month · Rs 2,499 for a year');
  await expect(dialog.getByRole('link', { name: 'See Pro' })).toHaveAttribute('href', /\/upgrade\?f=template$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('lock badge is labelled Pro for screen readers', async ({ page }) => {
  await page.goto(FIXTURE);
  const html = await page.evaluate(() => window.CardlyUpsell.lockBadge());
  expect(html).toContain('aria-label="Pro"');
});

const FREE = { plan: 'free', formats: ['png'], dimensions: ['mobile_9_16'], templates: ['glass'], hideBranding: false };
const CARD = { name: 'Asha Rai', template: 'glass', contact: {}, socials: {} };

test('free plan: PDF export opens the upgrade sheet instead of switching format', async ({ page }) => {
  await page.goto(FIXTURE);
  await page.evaluate(([card, ent]) => window.CardlyExport.openModal(card, {}, { entitlements: ent, cardUrl: 'https://cardly.briefnepal.com/asha' }), [CARD, FREE]);
  const pdf = page.locator('[data-pick-fmt="pdf"]');
  await expect(pdf).toHaveClass(/is-locked/);
  await pdf.click();
  await expect(page.getByRole('dialog', { name: /Print PDF, SVG and other sizes are part of Pro/ })).toBeVisible();
  await expect(page.locator('[data-pick-fmt="pdf"]')).not.toHaveClass(/is-active/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#cardlyExportModal')).toBeVisible();
});

test('no entitlements: every export option is unlocked', async ({ page }) => {
  await page.goto(FIXTURE);
  await page.evaluate((card) => window.CardlyExport.openModal(card, {}, { cardUrl: 'https://cardly.briefnepal.com/asha' }), CARD);
  await expect(page.locator('#cardlyExportModal .is-locked')).toHaveCount(0);
});

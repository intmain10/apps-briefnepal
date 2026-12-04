const { test, expect } = require('./fixtures');

const FIXTURE = '/tests/e2e/fixtures/render-card.html';

async function openDual(page, extra) {
  await page.goto(FIXTURE);
  await page.evaluate((x) => window.renderDual(x), extra || {});
  return page.locator('.cd-3d-scene');
}

const isFlipped = (scene) => scene.evaluate((el) => el.classList.contains('is-flipped'));

test.describe('dual card on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('card is portrait so both sides have room', async ({ page }) => {
    await openDual(page);
    const box = await page.locator('.cd-frame--dual_16_10').boundingBox();
    expect(box.height).toBeGreaterThan(box.width);
  });

  test('back side shows the full Save Contact button and name', async ({ page }) => {
    const scene = await openDual(page);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(scene).toHaveClass(/is-flipped/);
    const card = await page.locator('[data-face="back"] .cd-card').boundingBox();
    const save = await page.locator('[data-face="back"] [data-cd-save]').boundingBox();
    expect(save.x + save.width).toBeLessThanOrEqual(card.x + card.width + 1);
    const name = page.locator('[data-face="back"] .cd-dual-back-name');
    const lines = await name.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || '20')));
    expect(lines).toBeLessThanOrEqual(2);
  });
});

test.describe('dual card interactions', () => {
  test.use({ viewport: { width: 1100, height: 900 } });

  test('Front / Back switch shows which side is up', async ({ page }) => {
    const scene = await openDual(page);
    const front = page.getByRole('button', { name: 'Front', exact: true });
    const back = page.getByRole('button', { name: 'Back', exact: true });
    await expect(front).toHaveAttribute('aria-pressed', 'true');
    await back.click();
    await expect(back).toHaveAttribute('aria-pressed', 'true');
    await expect(front).toHaveAttribute('aria-pressed', 'false');
    expect(await isFlipped(scene)).toBe(true);
    await expect(page.locator('[data-face="back"]')).not.toHaveAttribute('inert', '');
    await front.click();
    expect(await isFlipped(scene)).toBe(false);
  });

  test('dragging the card sideways flips it', async ({ page }) => {
    const scene = await openDual(page);
    const b = await scene.boundingBox();
    const y = b.y + b.height * 0.55;
    await page.mouse.move(b.x + b.width * 0.7, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + b.width * (0.7 - 0.045 * i), y);
    await page.mouse.up();
    await expect(scene).toHaveClass(/is-flipped/);
    expect(await page.evaluate(() => window.flips)).toEqual([true]);
  });

  test('a short drag springs back without flipping', async ({ page }) => {
    const scene = await openDual(page);
    const b = await scene.boundingBox();
    const y = b.y + b.height * 0.55;
    await page.mouse.move(b.x + b.width * 0.6, y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(b.x + b.width * 0.6 - i * 4, y, { steps: 1 });
    await page.waitForTimeout(250);
    await page.mouse.up();
    expect(await isFlipped(scene)).toBe(false);
    const drag = await scene.evaluate((el) => el.style.getPropertyValue('--cd-drag-deg'));
    expect(drag === '' || drag === '0deg').toBe(true);
  });

  test('tapping an empty part of the card flips it', async ({ page }) => {
    const scene = await openDual(page);
    const top = await page.locator('[data-face="front"] .cd-dual-front-top').boundingBox();
    await page.mouse.click(top.x + top.width * 0.5, top.y + top.height / 2);
    await expect(scene).toHaveClass(/is-flipped/);
  });

  test('moving the mouse over the card tilts it', async ({ page }) => {
    const scene = await openDual(page);
    const b = await scene.boundingBox();
    await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.1);
    await page.mouse.move(b.x + b.width * 0.95, b.y + b.height * 0.05);
    const tilt = await scene.evaluate((el) => el.style.getPropertyValue('--cd-tilt-y'));
    expect(parseFloat(tilt)).not.toBe(0);
  });

  test('first visit plays a short peek that hints the card flips', async ({ page }) => {
    const scene = await openDual(page, { peekHint: true });
    await expect(scene).toHaveClass(/is-peek/, { timeout: 3000 });
  });

  test('no tilt or peek when the visitor prefers reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const scene = await openDual(page, { peekHint: true });
    const b = await scene.boundingBox();
    await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.1);
    await page.mouse.move(b.x + b.width * 0.95, b.y + b.height * 0.05);
    await page.waitForTimeout(1800);
    await expect(scene).not.toHaveClass(/is-peek/);
    expect(await scene.evaluate((el) => el.style.getPropertyValue('--cd-tilt-y'))).toBe('');
  });
});

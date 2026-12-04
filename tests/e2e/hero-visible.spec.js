const { test, expect } = require('./fixtures');

// A backgrounded tab, a slow phone or a paused animation must never leave the
// landing headline invisible: freeze every animation at its first frame.
test('landing headline and CTA are visible with animations frozen at frame 0', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const result = await page.evaluate(() => {
    document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; });
    const h1 = document.querySelector('.cardly-hero h1');
    const opacities = [];
    for (let el = h1; el && el !== document.body; el = el.parentElement) opacities.push(Number(getComputedStyle(el).opacity));
    const cta = [...document.querySelectorAll('.cardly-hero a.btn--primary')][0];
    return { h1: opacities.reduce((a, b) => a * b, 1), cta: Number(getComputedStyle(cta).opacity) };
  });
  expect(result.h1).toBe(1);
  expect(result.cta).toBe(1);
});

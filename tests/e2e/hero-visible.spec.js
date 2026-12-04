const { test, expect } = require('./fixtures');

// A backgrounded tab, a slow phone or a paused animation must never leave the
// landing headline invisible: freeze every animation at its first frame.
test('landing headline and CTA are visible with animations frozen at frame 0', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const result = await page.evaluate(() => {
    // Scroll-linked animations run on scroll progress, not time, so they can't be set to time 0.
    document.getAnimations().forEach((a) => { if (a.timeline instanceof ScrollTimeline || a.timeline instanceof ViewTimeline) return; a.pause(); a.currentTime = 0; });
    const h1 = document.querySelector('.cardly-hero h1');
    const opacities = [];
    for (let el = h1; el && el !== document.body; el = el.parentElement) opacities.push(Number(getComputedStyle(el).opacity));
    const cta = [...document.querySelectorAll('.cardly-hero a.btn--primary')][0];
    return { h1: opacities.reduce((a, b) => a * b, 1), cta: Number(getComputedStyle(cta).opacity) };
  });
  expect(result.h1).toBe(1);
  expect(result.cta).toBe(1);
});

// The scan-to-save demo must end on "saved", and show that state outright when
// motion is reduced. Every design preview is a real image that loads.
test('hero demo ends saved, and every design preview loads', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const sheet = page.locator('.lp-phone__sheet');
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  const imgs = page.locator('#templates .lp-tpl img');
  await expect(imgs).toHaveCount(12);
  for (const img of await imgs.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  }
});

// If the animation library can't load (offline, blocked CDN), nothing may stay
// hidden: the bootstrap gives up after 2.5 s and shows the static page.
test('landing content is visible when the motion library fails to load', async ({ page }) => {
  await page.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  await page.goto('/');
  await page.waitForTimeout(3000);
  const hidden = await page.evaluate(() => [...document.querySelectorAll(
    '.lp-stage__card, .lp-phone, .lp-phone__saved, .lp-head, .lp-tpl, .lp-steps li, .lp-features > div, .lp-plan, .lp-close__inner, .lp-stats > div, .lp-people li, .lp-quote'
  )].filter((el) => Number(getComputedStyle(el).opacity) < 0.99).length);
  expect(hidden).toBe(0);
});

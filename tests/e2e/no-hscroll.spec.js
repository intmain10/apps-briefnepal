const { test, expect } = require('./fixtures');

const WIDTHS = [320, 375, 414, 768, 800, 1024];

async function createCardAndGetEditUrl(page) {
  await page.goto('/new');
  await page.getByPlaceholder('e.g. Shushant Singh').fill('Scroll Test ' + Date.now().toString(36));
  await page.getByRole('button', { name: /Create my card/ }).click();
  await page.waitForURL(/\/edit/);
  return page.url();
}

async function overflow(page) {
  return page.evaluate(() => {
    const docW = document.documentElement.scrollWidth;
    const vw = window.innerWidth;
    const wide = [...document.querySelectorAll('body *')]
      .filter((e) => e.getBoundingClientRect().right > vw + 1 && getComputedStyle(e).position !== 'fixed')
      .slice(0, 3).map((e) => e.tagName + '.' + String(e.className).split(' ')[0]);
    return { docW, vw, wide };
  });
}

let editUrl;
test.beforeAll(async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.context().route(/^https?:\/\/cardly\.briefnepal\.com/, async (route) => {
    const url = route.request().url().replace(/^https?:\/\/cardly\.briefnepal\.com/, 'http://127.0.0.1:8099');
    await route.fulfill({ response: await route.fetch({ url, maxRedirects: 0 }) });
  });
  editUrl = (await createCardAndGetEditUrl(page)).replace(/^https?:\/\/cardly\.briefnepal\.com/, '');
  await page.close();
});

for (const width of WIDTHS) {
  for (const path of ['/', '/new', '/discover', 'EDITOR']) {
    test(`no sideways scroll at ${width}px on ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path === 'EDITOR' ? editUrl : path);
      await page.waitForLoadState('networkidle');
      if (path === 'EDITOR') await expect(page.locator('.c2-tab').first()).toBeVisible();
      const o = await overflow(page);
      expect(o.docW, `wider than viewport; widest: ${o.wide.join(', ')}`).toBeLessThanOrEqual(o.vw);
    });
  }
}

test('on phones the links live behind a menu button', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/tests/e2e/fixtures/navbar-signed-in.php');
  const burger = page.locator('.navbar--cardly .navbar__burger');
  await expect(burger).toBeVisible();
  await burger.click();
  const menu = page.locator('#mobileMenu');
  await expect(menu).toBeVisible();
  for (const label of ['My cards', 'Contacts', 'Blog', 'About', 'Sign out']) {
    await expect(menu.getByRole('link', { name: new RegExp(label) })).toBeVisible();
  }
});

test('on desktop the links show inline and no menu button', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto('/tests/e2e/fixtures/navbar-signed-in.php');
  await expect(page.locator('.navbar--cardly .navbar__burger')).toBeHidden();
  await expect(page.locator('.navbar--cardly .navbar__actions').getByRole('link', { name: 'My cards' })).toBeVisible();
});

// Worst-case top bar: signed in (My cards, Contacts + badge, Sign out, Blog, About).
for (const width of [320, 375, 414, 600, 768, 800, 1024]) {
  test(`signed-in top bar fits at ${width}px without overlap`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/tests/e2e/fixtures/navbar-signed-in.php');
    const r = await page.evaluate(() => {
      const vis = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      const brand = document.querySelector('.navbar--cardly .brand');
      const items = [...document.querySelectorAll('.navbar--cardly .navbar__actions > *')].filter(vis);
      const b = brand.getBoundingClientRect();
      const first = items[0].getBoundingClientRect();
      const cta = [...items].find((e) => /Create card/.test(e.textContent)).getBoundingClientRect();
      return { docW: document.documentElement.scrollWidth, vw: innerWidth, brandRight: b.right, firstLeft: first.left, ctaRight: cta.right };
    });
    expect(r.docW, 'page wider than viewport').toBeLessThanOrEqual(r.vw);
    expect(r.ctaRight, 'Create card clipped').toBeLessThanOrEqual(r.vw);
    expect(r.brandRight, 'logo overlaps first link').toBeLessThanOrEqual(r.firstLeft);
  });
}

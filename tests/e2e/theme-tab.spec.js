// CDY-006 / spec §6.6 — no blank white block over the "Theme & Style" form.
const { test, expect } = require('./fixtures');
const path = require('path');

async function openStyleTab(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/new');
  await page.getByPlaceholder('e.g. Shushant Singh').fill('Theme Tab ' + Date.now().toString(36));
  await page.getByRole('button', { name: /Create my card/ }).click();
  await page.waitForURL(/\/edit/);
  await page.waitForLoadState('networkidle');
  await page.getByRole('tab', { name: '2. Theme & Style' }).click();
  await expect(page.locator('#cTabPane select[data-gstyle="surfaceMode"]')).toBeVisible();
  // Scroll the form 600px (the form column scrolls with the page).
  await page.mouse.move(300, 600);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
}

// Every visible control in the form column, with what sits on top of it.
// A "blocker" is an element that is not the control (or inside it) yet is the
// top-most thing at a sample point of the control, OR any element in the page
// with an opaque white background, no text, that overlaps a visible control
// and is painted above it.
async function findBlockers(page) {
  return page.evaluate(() => {
    const form = document.querySelector('.cardly-form');
    const vw = innerWidth, vh = innerHeight;
    const isWhite = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return false;
      const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
      return r >= 245 && g >= 245 && b >= 245 && a >= 0.9;
    };
    const controls = [...form.querySelectorAll('input, button, select')].filter((el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' &&
        r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
    });
    const inStickyChrome = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const p = getComputedStyle(n).position;
        if ((p === 'fixed' || p === 'sticky') && !n.contains(form)) return true;
      }
      return false;
    };
    const describe = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
      (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    const hits = [];
    for (const c of controls) {
      const r = c.getBoundingClientRect();
      // Centre and two points 25% in from the edges (clear of rounded corners).
      const pts = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + r.width * 0.25, r.top + r.height * 0.25],
        [r.left + r.width * 0.75, r.top + r.height * 0.75],
      ];
      for (const [x, y] of pts) {
        if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
        const top = document.elementFromPoint(x, y);
        if (!top) continue;
        if (top === c || c.contains(top)) continue;
        // A <label> that wraps the control is fine.
        if (top.tagName === 'LABEL' && top.contains(c)) continue;
        // Controls that scrolled under the sticky/fixed top bars are expected.
        if (inStickyChrome(top)) continue;
        hits.push({ control: describe(c), on_top: describe(top), x: Math.round(x), y: Math.round(y) });
      }
    }
    // The plan's rule: opaque white, text-less box overlapping a control.
    const white = [];
    for (const el of document.querySelectorAll('body *')) {
      if (controls.includes(el) || el.closest('.cardly-previewcol') || inStickyChrome(el)) continue;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.5) continue;
      if (!isWhite(s.backgroundColor)) continue;
      if ((el.textContent || '').trim() !== '') continue;
      if (el.querySelector('input, button, select, img, svg, canvas')) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 8 || b.height < 8) continue;
      for (const c of controls) {
        const r = c.getBoundingClientRect();
        const overlap = !(b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom);
        if (!overlap) continue;
        const cx = Math.max(b.left, r.left) + 1, cy = Math.max(b.top, r.top) + 1;
        const top = document.elementFromPoint(cx, cy);
        if (top && (top === el || el.contains(top))) {
          white.push({ el: describe(el), control: describe(c) });
          break;
        }
      }
    }
    return { controls: controls.length, hits, white };
  });
}

test('Theme & Style form: no blank white block over the controls (1440×900, scrolled 600px)', async ({ page }) => {
  await openStyleTab(page);
  await page.screenshot({ path: path.join(__dirname, '..', 'test-results', 'theme-tab.png') });
  const r = await findBlockers(page);
  expect(r.controls, 'no visible form controls after scrolling').toBeGreaterThan(3);
  expect(r.white, 'opaque white, text-less element over a form control').toEqual([]);
  expect(r.hits, 'form controls covered by another element').toEqual([]);
});

test('Theme & Style form: no blank white block before scrolling', async ({ page }) => {
  await openStyleTab(page);
  await page.mouse.wheel(0, -2000);
  await page.waitForTimeout(300);
  const r = await findBlockers(page);
  expect(r.white).toEqual([]);
  expect(r.hits).toEqual([]);
});

// Root cause found for §6.6: the generic `.row > * { flex: 1; min-width: 140px }`
// rule stretched the 52px colour swatches to the full field width. With the
// default text colour (#f8fafc) the "Custom Text Color" swatch became a wide,
// text-less near-white block in the middle of the form.
test('Theme & Style form: colour pickers stay swatch-sized, not wide white blocks', async ({ page }) => {
  await openStyleTab(page);
  const swatches = await page.locator('#cTabPane input[type="color"]').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { key: el.dataset.gstyle, value: el.value, width: Math.round(r.width), height: Math.round(r.height) };
    }));
  expect(swatches.length, 'expected the accent and text colour pickers').toBeGreaterThanOrEqual(2);
  for (const s of swatches) {
    expect(s.width, `${s.key} (${s.value}) is ${s.width}px wide`).toBeLessThanOrEqual(64);
  }
});

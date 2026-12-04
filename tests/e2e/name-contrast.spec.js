const { test, expect } = require('@playwright/test');

const NAMES = ['Madonna', 'Audit Test', 'Ram Bahadur Thapa Magar'];

// Every part of the card name that is NOT the gradient accent must be
// readable against the card's own background (large text: >= 3:1).
test('full name is readable on every template and surface', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/render-card.html');
  const count = await page.evaluate((n) => window.renderAll(n), NAMES);
  expect(count).toBe(12 * 2 * NAMES.length);

  const failures = await page.evaluate(() => {
    // Parse any CSS colour (hex / rgb / named) via a canvas, then WCAG contrast.
    const ctx = document.createElement('canvas').getContext('2d');
    const rgb = (c) => { ctx.fillStyle = '#000'; ctx.fillStyle = c; const h = ctx.fillStyle;
      if (h[0] === '#') return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      return h.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number); };
    const lum = (c) => { const [r, g, b] = rgb(c).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const CD = { contrastRatio: (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); } };
    const bad = [];
    document.querySelectorAll('[data-case]').forEach((wrap) => {
      const name = wrap.querySelector('.cd-name');
      const card = name && name.closest('.cd-card');
      if (!name || !card) { bad.push(wrap.dataset.case + ': no name/card rendered'); return; }
      const bg = getComputedStyle(card).getPropertyValue('--cd-bg').trim();
      const fg = getComputedStyle(name).color;
      const ratio = CD.contrastRatio(fg, bg);
      if (!(ratio >= 3)) bad.push(`${wrap.dataset.case}: name ${fg} on ${bg} = ${ratio && ratio.toFixed(2)}`);
    });
    return bad;
  });
  expect(failures).toEqual([]);
});

test('regression: "Audit" is light on the dark Glass card', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/render-card.html');
  await page.evaluate(() => window.renderAll(['Audit Test']));
  const lum = await page.evaluate(() => {
    const name = document.querySelector('[data-case="glass|dark|Audit Test"] .cd-name');
    const [r, g, b] = getComputedStyle(name).color.match(/\d+(\.\d+)?/g).map(Number).map((v) => v / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  expect(lum).toBeGreaterThan(0.5);
});

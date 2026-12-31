// Exports must be the card people see: each template keeps its own design,
// every size comes out at its exact pixel size, and the QR code still scans.
const { test, expect } = require('@playwright/test');

const CARD = {
  name: 'Aarati Gurung', designation: 'Product Designer', company: 'Studio Kathmandu',
  about: 'I design calm, simple apps for banks and startups across Nepal.',
  photo: '/assets/images/cardly-icon.png',
  contact: { phone: '+977 9800000000', email: 'aarati@example.com', website: 'https://example.com' },
  socials: { linkedin: 'https://linkedin.com/in/x', github: 'https://github.com/x' },
  skills: ['UX research', 'Figma'],
  cardUrl: 'https://cardly.briefnepal.com/aarati-gurung',
};

const SIZES = {
  mobile_9_16: [1080, 1920], portrait_4_5: [1080, 1350], square_1_1: [1080, 1080],
  landscape_16_9: [1920, 1080], print_85_55: [1004, 650], classic_16_10: [1600, 1000], dual_16_10: [1600, 1000],
};

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/render-card.html');
});

test('every size exports from the live design at its exact size', async ({ page }) => {
  const warnings = [];
  page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
  const sizes = await page.evaluate(async ({ CARD, dims }) => {
    const out = {};
    for (const dim of dims) {
      for (const face of dim === 'dual_16_10' ? ['front', 'back'] : ['front']) {
        const c = await window.CardlyExport.renderCanvas(Object.assign({}, CARD, { template: 'corporate' }), { themePreset: 'corporate' }, dim, face);
        out[dim + ':' + face] = [c.width, c.height];
      }
    }
    return out;
  }, { CARD, dims: Object.keys(SIZES) });
  for (const [key, size] of Object.entries(sizes)) {
    expect(size, key).toEqual(SIZES[key.split(':')[0]]);
  }
  expect(warnings.filter((w) => w.includes('basic renderer'))).toEqual([]);
});

test('templates keep their own look in the exported file', async ({ page }) => {
  // Minimal is a light card and Developer a dark one: their exports must
  // differ the way the cards do, not just in accent colour.
  const lum = await page.evaluate(async (CARD) => {
    const avg = (c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4 * 97) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      return s / (d.length / (4 * 97));
    };
    const r = {};
    for (const t of ['minimal', 'developer']) {
      r[t] = avg(await window.CardlyExport.renderCanvas(Object.assign({}, CARD, { template: t }), { themePreset: t }, 'square_1_1', 'front'));
    }
    return r;
  }, CARD);
  expect(lum.minimal).toBeGreaterThan(180);
  expect(lum.developer).toBeLessThan(90);
});

test('the QR code in an export scans to the card link', async ({ page }) => {
  const codes = await page.evaluate(async (CARD) => {
    if (!('BarcodeDetector' in window)) return null;
    const det = new window.BarcodeDetector({ formats: ['qr_code'] });
    const out = [];
    for (const dim of ['mobile_9_16', 'print_85_55']) {
      const c = await window.CardlyExport.renderCanvas(Object.assign({}, CARD, { template: 'luxury' }), { themePreset: 'luxury' }, dim, 'front');
      out.push(...(await det.detect(c)).map((x) => x.rawValue));
    }
    return out;
  }, CARD);
  test.skip(codes === null, 'this browser has no QR reader');
  expect(codes).toEqual(Array(2).fill('https://cardly.briefnepal.com/aarati-gurung?src=qr'));
});

test('cards with a photo gallery export without hanging, gallery included', async ({ page }) => {
  // Gallery photos are lazy-loaded; in the hidden export stage they are never
  // in view, which once made the export wait forever.
  const result = await page.evaluate(async (CARD) => {
    const card = Object.assign({}, CARD, {
      template: 'developer',
      gallery: ['/assets/images/cardly-hero-1.jpg', '/assets/images/cardly-hero-2.jpg', '/assets/images/cardly-hero-3.jpg'],
    });
    const warnings = [];
    const ow = console.warn;
    console.warn = (...a) => { warnings.push(String(a[0])); ow(...a); };
    const t0 = performance.now();
    const c = await window.CardlyExport.renderCanvas(card, { themePreset: 'developer' }, 'mobile_9_16', 'front');
    console.warn = ow;
    return { size: [c.width, c.height], ms: performance.now() - t0, warnings };
  }, CARD);
  expect(result.size).toEqual([1080, 1920]);
  expect(result.ms).toBeLessThan(8000);
  expect(result.warnings.filter((w) => w.includes('basic renderer'))).toEqual([]);
});

test('custom sizes still export with the basic renderer', async ({ page }) => {
  const size = await page.evaluate(async (CARD) => {
    const c = await window.CardlyExport.renderCanvas(CARD, {}, 'custom', 'front', { customWidth: 1200, customHeight: 800 });
    return [c.width, c.height];
  }, CARD);
  expect(size).toEqual([1200, 800]);
});

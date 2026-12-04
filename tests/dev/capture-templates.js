// DEV ONLY — renders each of the 12 Cardly templates with Cardly's own card
// renderer and saves a screenshot for the landing page's template gallery:
//   assets/images/cardly-templates/tpl-<key>.webp
// Run from tests/:  node dev/capture-templates.js   (needs cwebp on PATH)
// It starts its own local dev server; it never touches production.
const { chromium } = require('@playwright/test');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'assets', 'images', 'cardly-templates');
const PORT = 8098;

// Sample people (made up) so every preview looks like a real, filled-in card.
const PEOPLE = {
  executive:  { name: 'Rajan Shrestha', designation: 'Managing Director', company: 'Himal Hydro', about: 'Building run-of-river hydropower across Province 1.' },
  minimal:    { name: 'Aarati Gurung', designation: 'Product Designer', company: 'Freelance', about: 'I design calm, simple apps.' },
  luxury:     { name: 'Sanjana Rana', designation: 'Jewellery Designer', company: 'Rana Atelier', about: 'Handmade gold and silver, made in Patan.' },
  glass:      { name: 'Bikash Thapa', designation: 'Software Engineer', company: 'Leapfrog', about: 'Backend, cloud and coffee.' },
  creator:    { name: 'Pooja Magar', designation: 'Content Creator', company: 'Travel & food', about: 'Stories from the trails of Nepal.' },
  developer:  { name: 'Sujan Karki', designation: 'Full-stack Developer', company: 'Open to work', about: 'TypeScript, Go and Postgres.' },
  corporate:  { name: 'Nisha Adhikari', designation: 'Relationship Manager', company: 'Everest Bank', about: 'Business banking and SME loans.' },
  classic:    { name: 'Dr. Anil Joshi', designation: 'Dental Surgeon', company: 'Smile Dental, Lalitpur', about: 'Family and cosmetic dentistry.' },
  bento:      { name: 'Prakash Lama', designation: 'Startup Founder', company: 'Doko Delivery', about: 'Same-day delivery in the valley.' },
  gradient:   { name: 'Riya Basnet', designation: 'Event Host & MC', company: 'Bookings open', about: 'Weddings, launches and concerts.' },
  monochrome: { name: 'Kiran Maharjan', designation: 'Architect', company: 'Maharjan Studio', about: 'Brick, timber and light.' },
  editorial:  { name: 'Sita Poudel', designation: 'Journalist', company: 'Kathmandu Weekly', about: 'Politics, economy and long reads.' },
};

async function waitForServer(url, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch (_) { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('dev server did not start');
}

(async () => {
  const server = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', '.', 'tests/dev/router.php'], { cwd: ROOT, stdio: 'ignore' });
  try {
    await waitForServer(`http://127.0.0.1:${PORT}/tests/e2e/fixtures/render-card.html`);
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 900, height: 800 }, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${PORT}/tests/e2e/fixtures/render-card.html`);
    await page.addStyleTag({ content: '#out > div { width: 560px !important; margin: 0 !important; display:block !important; }' });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cardly-tpl-'));
    for (const [tpl, p] of Object.entries(PEOPLE)) {
      await page.evaluate(({ tpl, p }) => {
        const out = document.getElementById('out');
        out.innerHTML = '<div id="shot"></div>';
        const slug = p.name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
        window.CardlyDimensions.render(document.getElementById('shot'), {
          name: p.name, template: tpl, designation: p.designation, company: p.company, about: p.about,
          contact: { email: 'hello@example.com', website: 'https://cardly.briefnepal.com/' + slug },
          socials: { linkedin: 'https://linkedin.com/in/example', instagram: 'https://instagram.com/example' },
          verified: true,
        }, { themePreset: tpl }, { dimension: 'classic_16_10', cardUrl: 'https://cardly.briefnepal.com/' + slug });
      }, { tpl, p });
      await page.waitForTimeout(400); // fonts and QR
      const el = page.locator('#shot .cd-card, #shot > *').first();
      const png = path.join(tmp, tpl + '.png');
      await el.screenshot({ path: png });
      execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '840', '0', png, '-o', path.join(OUT, 'tpl-' + tpl + '.webp')]);
      console.log('saved tpl-' + tpl + '.webp');
    }
    await browser.close();
  } finally {
    server.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });

# Cardly Phase 0 — Critical Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the 10 live bugs from the 2026-12-04 audit that hurt current Cardly users, with a local test harness so each fix is proven before it ships.

**Architecture:** No product restructuring. Small, targeted CSS/JS/PHP fixes in the existing files. A new dev-only `tests/` folder (Playwright + a `php -S` router that emulates the Cardly-domain `.htaccess` rules in file-fallback mode, no MySQL) is excluded from deploy.

**Tech Stack:** PHP 8 (Homebrew, dev only), vanilla JS/CSS, Playwright (`@playwright/test`, dev only, Chromium).

**Spec:** `docs/superpowers/specs/2026-12-04-cardly-market-ready-design.md` §6 (Phase 0).

## Global Constraints

- Work on branch `cardly/phase0-fixes`. **Never push to `main` without the owner's explicit OK** — a push to `main` deploys to production.
- Do not touch `server-dir: ./apps/` or the guard step in `.github/workflows/deploy.yml`. Only the `exclude:` list may change.
- No new runtime dependencies; nothing under `tests/` or `node_modules/` may be deployed.
- Existing card URLs, `?k=` edit tokens, VCF, OG images, and QR targets must keep working unchanged.
- On the Cardly domain, page titles end with `· Cardly` only — never `Toolzy` or `Cardly 2.0`.
- All card text must meet WCAG AA contrast (name is large text: ≥ 3:1; body ≥ 4.5:1).

## Review Focus

1. **Single-word names** ("Madonna") and **3+ word names** ("Ram Bahadur Thapa Magar") on every template — the name must stay visible, not just the two-word case. → Task 2 test covers 1, 2 and 4-word names.
2. **Light-surface templates** (Minimal, Classic, Editorial, Corporate) must not regress while fixing dark ones. → Task 2 iterates all templates × light/dark.
3. **User who edits the link first, then the name** — the link must not be overwritten. → Task 3 test.
4. **Very narrow phones (320px)** — no horizontal scroll on landing, `/new`, editor, discover. → Task 6 widths include 320.
5. **Reduced motion / backgrounded tabs** — hero must be visible with animations not running. → Task 7 test pauses animations.

---

### Task 1: Local test harness

**Files:**
- Create: `tests/package.json`, `tests/playwright.config.js`, `tests/dev/router.php`, `tests/php/run.php`, `tests/e2e/smoke.spec.js`
- Modify: `.github/workflows/deploy.yml` (exclude list only), `.gitignore`

**Interfaces:**
- Produces: dev server at `http://127.0.0.1:8099` started by Playwright `webServer` with `php -S 127.0.0.1:8099 -t . tests/dev/router.php` from repo root, env `CARDLY_DOMAIN=cardly.briefnepal.com`; router sets `$_SERVER['HTTP_HOST'] = 'cardly.briefnepal.com'` before dispatch.
- Produces: `php tests/php/run.php` — runs every `tests/php/*_test.php`; each file returns an array of `name => callable`; a callable throws on failure. Exit code 1 on any failure.
- Produces: npm scripts in `tests/package.json`: `test:e2e` (`playwright test`), `test:php` (`php php/run.php`).

- [ ] **Step 1:** `brew install php` (dev machine only). Verify: `php -v` prints 8.x.
- [ ] **Step 2:** Write `tests/dev/router.php` mapping (mirror `.htaccess` lines 29–67): existing static file → `return false`; `/` → `cardly.php`; `/about` → `cardly-about.php`; `/new` → `cardly-edit.php`; `/(login|signup|logout|dashboard|verify|forgot|reset|resend|google)` → `cardly-account.php?do=$1`; `/contacts` → `cardly-contacts.php`; `/<slug>/edit` → `cardly-edit.php?slug=`; `/discover` → `cardly-discover.php`; `/api/*.php` → that file; `/<slug>` (`[a-z0-9-]{1,40}`) → `cardly-view.php?slug=`. Set `$_GET` from the match, then `require`.
- [ ] **Step 3:** Write `tests/e2e/smoke.spec.js`: `test('landing renders')` — `GET /` status 200 and `h1` contains "Your identity".
- [ ] **Step 4:** `cd tests && npm i -D @playwright/test && npx playwright install chromium && npm run test:e2e`. Expected: 1 passed.
- [ ] **Step 5:** Add to deploy `exclude:` → `tests/**` and `**/node_modules/**`; add `tests/node_modules/`, `tests/test-results/`, `tests/playwright-report/` to `.gitignore`. Verify guard still passes: `grep -qE '^[[:space:]]*server-dir:[[:space:]]*\./apps/[[:space:]]*$' .github/workflows/deploy.yml && echo OK` → `OK`.
- [ ] **Step 6:** Commit: `git checkout -b cardly/phase0-fixes && git add tests .github/workflows/deploy.yml .gitignore && git commit -m "test: local Cardly harness (php -S router + Playwright), excluded from deploy"`

### Task 2: First name invisible on dark cards (spec §6.1)

**Files:**
- Create: `tests/e2e/fixtures/render-card.html`, `tests/e2e/name-contrast.spec.js`
- Modify: `assets/css/cardly-dimensions.css` (around `.cd-name` line ~767 and the template/surface token blocks ~186–240, ~546–560) and/or `assets/js/cardly-dimensions.js` `renderNameHtml` (line ~461) — wherever root cause lands.

**Interfaces:**
- Consumes: `window.CardlyDimensions.render(container, card, layout, {dimension})`, `.TEMPLATES`, `.contrastRatio(a, b)` (existing).
- Produces: fixture page exposing `window.renderAll(names: string[])` that renders, for each template key in `TEMPLATES` (skip `legacy`) × surface `light|dark` × each name, one card into `#out`, each wrapped in `[data-case="<tpl>|<surface>|<name>"]`.

- [ ] **Step 1: Write the failing test** `name-contrast.spec.js`:
  - Loads `/tests/e2e/fixtures/render-card.html` (served by router as a static file), calls `renderAll(['Madonna', 'Audit Test', 'Ram Bahadur Thapa Magar'])`.
  - For every `[data-case] .cd-name`, for the name element **and every text node's parent inside it that is not `.cd-name-accent`**: compute `CardlyDimensions.contrastRatio(getComputedStyle(el).color, effectiveBg)` where `effectiveBg` = `getComputedStyle(card).getPropertyValue('--cd-bg')` on the closest `.cd-card`. Assert `>= 3`.
  - Explicit regression: case `glass|dark|Audit Test` — the text "Audit" must have relative luminance > 0.5.
- [ ] **Step 2:** Run `npx playwright test name-contrast`. Expected: FAIL on `glass|dark` (and any others).
- [ ] **Step 3:** Use superpowers:systematic-debugging to find why `.cd-name` resolves `--cd-text` to the light-surface value (`#0f172a`-ish) on a dark card while sibling text is light. Fix at the token source (surface → `--cd-text` mapping), not with a per-template override on `.cd-name`.
- [ ] **Step 4:** Run the test. Expected: all cases PASS.
- [ ] **Step 5:** Commit: `fix(cardly): keep full name readable on every template and surface`

### Task 3: Link field doubles text on create (spec §6.2)

**Files:**
- Modify: `assets/js/cardly.js:84-87`
- Create: `tests/e2e/create-link.spec.js`

- [ ] **Step 1: Write failing tests** (on `/new`, file-fallback mode allows guest create):
  - `typing a link after the name replaces the suggestion`: fill name "Audit Test" → click link field → type "audit-test" → expect link value `audit-test`.
  - `editing the link then the name keeps the link`: type link "mybrand" → then type name "Someone Else" → expect link `mybrand`.
- [ ] **Step 2:** Run. Expected: first FAILS with `audit-testaudit-test`.
- [ ] **Step 3:** In the `/new` boot block: on link field `focus`, if `!linkTouched`, call `user.select()` so typing replaces the suggestion. Keep existing `linkTouched` logic.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `fix(cardly): link suggestion is replaced, not appended to, when typing`

### Task 4: Dashboard shows the real public link (spec §6.3)

**Files:**
- Modify: `includes/functions.php` (after `cardly_link`, line ~113), `cardly-account.php:271`
- Create: `tests/php/cardly_links_test.php`

**Interfaces:**
- Produces: `cardly_display_link(string $slug): string` — `cardly_link($slug)` without the `https://` scheme, e.g. `cardly.briefnepal.com/audit-test-cf9x`.

- [ ] **Step 1:** Test `display link has no scheme and uses the Cardly domain`: with `CARDLY_DOMAIN` = `cardly.briefnepal.com`, `cardly_display_link('abc-1234') === 'cardly.briefnepal.com/abc-1234'`.
- [ ] **Step 2:** `npm run test:php` → FAIL (undefined function).
- [ ] **Step 3:** Implement; replace `/cardly/<?= e($c['slug']) ?>` with `<?= e(cardly_display_link($c['slug'])) ?>`.
- [ ] **Step 4:** `npm run test:php` → PASS.
- [ ] **Step 5:** Commit: `fix(cardly): dashboard lists each card's real public link`

### Task 5: Titles, badge wording, template count (spec §6.8–6.10)

**Files:**
- Modify: `includes/functions.php`, `cardly-account.php:53,143`, `cardly-edit.php:76`, `cardly-contacts.php:16,48`, `assets/js/cardly-dimensions.js:260`, `cardly.php:79`
- Create: `tests/php/cardly_title_test.php`, `tests/e2e/titles.spec.js`

**Interfaces:**
- Produces: `cardly_title(string $label): string` → `"$label · Cardly"`.

- [ ] **Step 1:** PHP test: `cardly_title('Sign in') === 'Sign in · Cardly'`. E2E test: titles of `/new`, `/login`, `/signup` match `/ · Cardly$/` and do not contain `Toolzy` or `2.0`; landing text matches `/One card, 12 themes/`.
- [ ] **Step 2:** Run both → FAIL.
- [ ] **Step 3:** Implement `cardly_title`; use it at all five title sites with labels: `Accounts`, `ucfirst($do)` mapped `login→Sign in`, `signup→Create account`, `dashboard→My cards` (others `ucfirst`), `Edit your card` / `Create your card`, `Contacts`. Badge label in `verifiedSeal`: `'Email verified'` (was `'Verified Cardly identity'`), keep `'Cardly member'`. Landing count: count only templates without `legacy`.
- [ ] **Step 4:** Run both → PASS.
- [ ] **Step 5:** Commit: `fix(cardly): Cardly-only page titles, honest badge label, correct template count`

### Task 6: No horizontal scroll — navbar and editor (spec §6.4, §6.5)

**Files:**
- Modify: `assets/css/cardly.css` (Cardly navbar rules ~584–590, ~705), `assets/css/style.css` only if the shared `@media (max-width: 760px)` navbar rule must be overridden for `body.is-cardly`; editor overflow source in `assets/css/cardly.css` / `assets/css/cardly-dimensions.css` as found.
- Create: `tests/e2e/no-hscroll.spec.js`

- [ ] **Step 1:** Test: for widths `[320, 375, 414, 768, 800, 1024]` and paths `/`, `/new`, `/discover`, the editor (create a card via `/new` in the test, follow redirect to `/<slug>/edit?k=…`), assert `document.documentElement.scrollWidth <= window.innerWidth`, and the navbar's "Create card" button's bounding box is fully within the viewport or the burger is visible.
- [ ] **Step 2:** Run → FAIL (375: 437px landing; editor 621px).
- [ ] **Step 3:** Cardly navbar: switch to the burger at `max-width: 900px` for `body.is-cardly`, and stop the logo/link overlap (`flex-shrink: 0` on brand, `min-width: 0` on links). Editor: find the widest element at 375px (`[...document.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth)`) and constrain it (likely the dimension tile grid / preview stage needing `min-width: 0` / `max-width: 100%`).
- [ ] **Step 4:** Run → PASS. Also manual check signed-in navbar at 800px on production after deploy (needs DB; not testable locally).
- [ ] **Step 5:** Commit: `fix(cardly): no horizontal scroll on phones; navbar collapses before it overflows`

### Task 7: Hero visible without animation (spec §6.7)

**Files:**
- Modify: `assets/css/cardly.css:709-717`
- Create: `tests/e2e/hero-visible.spec.js`

- [ ] **Step 1:** Test: load `/` at 375×812, immediately run `document.getAnimations().forEach(a => { a.pause(); a.currentTime = 0; })`, assert `getComputedStyle(h1).opacity === '1'` and the primary CTA is visible.
- [ ] **Step 2:** Run → FAIL (opacity `0`).
- [ ] **Step 3:** Change `@keyframes cardly-rise` to animate `transform` only (`translateY(10px)` → `none`), no opacity, so content is visible at every frame.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `fix(cardly): landing content visible even when animations don't run`

### Task 8: Theme tab blank white block (spec §6.6)

**Files:**
- Modify: as found (likely `assets/css/cardly.css` or `assets/css/cardly-dimensions.css` editor panel rules)
- Create: `tests/e2e/theme-tab.spec.js`

- [ ] **Step 1:** Test: create a card via `/new`, open editor at 1440×900, click tab "2. Theme & Style", scroll the form column by 600px; assert no element inside the editor form column has an opaque white background AND a bounding box that overlaps a visible form control (`input, button, select` inside the same column) while having no text content. Also save a screenshot to `tests/test-results/theme-tab.png`.
- [ ] **Step 2:** Run → FAIL, or if it passes, inspect the screenshot; if the block is visible, tighten the assertion to the element found and re-run until it fails for the right reason.
- [ ] **Step 3:** Use superpowers:systematic-debugging to find the element (audit saw it overlapping the form's lower-left after the archetype grid). Fix at its source.
- [ ] **Step 4:** Run → PASS; screenshot shows no block.
- [ ] **Step 5:** Commit: `fix(cardly): remove stray white panel over the Theme & Style form`

### Task 9: Full verification and hand-off

- [ ] **Step 1:** `cd tests && npm run test:php && npm run test:e2e` → all pass.
- [ ] **Step 2:** `git diff main --stat` — only files named in this plan changed; `server-dir` line untouched.
- [ ] **Step 3:** Push branch `cardly/phase0-fixes` and open a PR to `main` (do **not** merge). Ask the owner to approve the merge, which deploys.
- [ ] **Step 4:** After the owner merges and deploy finishes: re-check on `https://cardly.briefnepal.com` at 375px and 800px signed in — demo card name fully visible, no sideways scroll, titles `· Cardly`.

# Cardly Monetization on PHP (Phase 1A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Cardly earn money before the January 2027 TypeScript rebuild: Free and Pro plans with real limits, upgrade prompts, NPR pricing, manual pay-and-confirm with an admin queue, renewal reminders, and activation tracking.

**Architecture:** One new module `includes/cardly_billing.php` holds the plan table, prices, a pure entitlement function and a thin storage layer over three new MySQL tables. Every gate (create, save, branding, editor locks, export locks, dashboard) asks `cardly_entitlements()`. The server is the source of truth for create/save/branding; exports render in the browser, so their lock is client-side only. Payments are manual (Stage A): the customer pays by wallet or bank, submits the transaction ID and an optional screenshot, and the owner approves in `admin/cardly.php`, which creates a prepaid subscription.

**Tech Stack:** PHP 8 (`strict_types`), PDO MySQL (SQLite in tests), vanilla JS, existing Playwright + PHP test harness in `tests/`.

**Spec:** `docs/superpowers/specs/2026-12-04-cardly-market-ready-design.md` — §7.5 (pricing and copy only), §7.6, §7.7 Stage A, §7.8, §7.9, §7.10, §9, §10. The redesign (§7.1–7.4) is deferred to the TypeScript rebuild (owner decision, 2026-12-04).

## Global Constraints

- Stays PHP 8 + vanilla JS, no build step; deploy only via the existing workflow into `./apps/`. Never change `server-dir`.
- Prices: Pro **Rs 299 for 1 month**, **Rs 2,499 for 12 months**. Amounts stored in paisa (`29900`, `249900`), currency `NPR`.
- Free: **1 card**, **6 core templates**, **PNG export of the Mobile format** + QR, Cardly branding shown. Pro: **5 cards**, all 12 templates, all formats, branding can be hidden.
- Grandfathering: a card created before `CARDLY_PLANS_LAUNCH` keeps every template, format and the branding switch, whatever the owner's plan. No existing card is ever taken offline or loses a feature it has today.
- On expiry, cards stay live. Pro-only features stop applying; a free account's non-legacy cards beyond its oldest one become read-only (still live).
- Buying while Pro is active stacks time (new period starts at the current `expires_at`).
- Payment instructions (QR images, account details) are set by the owner in admin, never hard-coded.
- File-fallback mode (no MySQL): everything behaves as Free with grandfathering; `/upgrade` explains that accounts are unavailable.
- Copy: replace "Free forever" claims on Cardly pages with "Free forever plan. Pro when you're ready." Do not touch OmniTools pages (`page.php`, tool pages).
- No fabricated numbers, testimonials or scarcity. No new third-party trackers.
- All schema changes additive: `CREATE TABLE IF NOT EXISTS` in `cardly_db()` and in `database/migrations/003_cardly_billing.sql` with `003_cardly_billing_rollback.sql`.

## Deferred (not in this plan)

Pro features from spec §7.6 that need their own builds — lead capture, 90-day analytics with sources, custom short links, advanced styling, CSV/VCF contact export — wait for the TypeScript rebuild unless the owner pulls one forward. Online Khalti/eSewa checkout (Stage B) waits for merchant accounts.

**Ruling:** Pro is sold as 1 month (Rs 299) and 12 months (Rs 2,499), the owner's own wording, instead of the spec's 3/6/12-month packs. Cost if wrong: two constants in `cardly_prices()`.

**Ruling:** Free's 6 core templates are fixed by the builder (production usage data is not available locally); admin Numbers shows template usage so the owner can adjust `cardly_free_templates()`.

## Review Focus

1. A user double-submits the upgrade form or an admin double-clicks Approve — exactly one subscription period must be added (Task 2 test `approving twice adds one period`).
2. A free user crafts a `save` request choosing a Pro template or `hideBranding: true` — the server must refuse/strip it, while a legacy card keeps both (Task 3 tests).
3. An uploaded "screenshot" that is a PHP file or an oversized/HTML file — must be rejected and never be web-reachable (Task 5 test `proof upload rejects non-images` and `proofs dir denies web access`).
4. Pro expires at exactly `now` — entitlement must already be Free (boundary), and a renewal bought after expiry starts from now, not from the old date (Task 1 and Task 2 tests).
5. The cron runs twice the same day — each reminder email is sent once per subscription per milestone (Task 7 test `reminders are not sent twice`).

---

## File Structure

- Create `includes/cardly_billing.php` — plans, prices, `cardly_entitlements()`, legacy check, store functions (subscriptions, payment requests, settings), approve/reject, reminders query.
- Create `cardly-upgrade.php` — the `/upgrade` page (plans, instructions, request form, pending state).
- Create `api/cardly-billing.php` — `request` action (POST, signed-in, CSRF).
- Create `admin/cardly.php` — requests queue, users & plans, payment settings, numbers.
- Create `admin/cardly-proof.php` — streams a proof image to a signed-in admin only.
- Create `cardly-cron.php` — CLI-only daily reminders.
- Create `assets/js/cardly-upsell.js` — lock badges + upsell sheet shared by editor and dashboard.
- Create `database/migrations/003_cardly_billing.sql`, `003_cardly_billing_rollback.sql`.
- Modify `includes/cardly.php` (DDL in `cardly_db()`, reserved slugs, `firstPublishedAt`), `api/cardly.php` (gates), `includes/cardly_dimensions.php` (layout branding gate), `cardly-edit.php` (boot entitlements), `assets/js/cardly.js` + `assets/js/cardly-export.js` (locks), `cardly-account.php` (dashboard plan box, `next` allows `/upgrade`), `cardly.php` + `includes/footer.php` + `cardly-about.php` (pricing + copy), `.htaccess` + `tests/dev/router.php` (route), `admin/includes/layout.php` (nav), `config.php` (`CARDLY_PLANS_LAUNCH`).
- Tests: `tests/php/support/billing_db.php`, `tests/php/cardly_billing_test.php`, `tests/php/cardly_gates_test.php`, `tests/php/cardly_cron_test.php`, `tests/e2e/pricing.spec.js`.

---

### Task 1: Plans, prices and the entitlement function

**Files:**
- Create: `includes/cardly_billing.php`
- Modify: `config.php` (add constant next to `CARDLY_VERSION`)
- Test: `tests/php/cardly_billing_test.php`

**Interfaces:**
- Produces:
  - `const CARDLY_PLANS_LAUNCH` (in `config.php`, ISO-8601 string). Set to `'2026-12-04T00:00:00+00:00'` now; Task 9 resets it to the deploy moment.
  - `cardly_free_templates(): array` → `['minimal','corporate','glass','classic','executive','creator']`
  - `cardly_prices(): array` → `[1 => ['months'=>1,'paisa'=>29900,'label'=>'1 month'], 12 => ['months'=>12,'paisa'=>249900,'label'=>'12 months']]`
  - `cardly_card_is_legacy(array $card): bool` — true when `createdAt` is missing/unparseable or earlier than `CARDLY_PLANS_LAUNCH`.
  - `cardly_entitlements(?array $sub, string $nowUtc): array` — `$sub` is an active-or-latest subscription row (`plan`, `status`, `expires_at` as `'Y-m-d H:i:s'` UTC) or null. Returns `['plan'=>'free'|'pro','maxCards'=>1|5,'templates'=>string[] (all 12 flagship keys for pro),'formats'=>['png'] | ['png','jpeg','pdf','svg'],'dimensions'=>['mobile_9_16'] | 'all','hideBranding'=>bool,'expiresAt'=>?string,'daysLeft'=>?int]`. Pro only when `status==='active'` and `expires_at > $nowUtc` (strictly).
  - `cardly_card_entitlements(array $ent, array $card): array` — same shape; for a legacy card, `templates` = all template keys including legacy, `formats` all, `dimensions` 'all', `hideBranding` true.

- [ ] **Step 1: Write the failing tests** in `tests/php/cardly_billing_test.php` (require `includes/cardly.php` and `includes/cardly_billing.php` like `cardly_og_test.php` does):

```php
'free when there is no subscription' => fn() => assert_same(['free', 1, ['png'], false],
    (fn($e) => [$e['plan'], $e['maxCards'], $e['formats'], $e['hideBranding']])(cardly_entitlements(null, '2027-01-01 00:00:00'))),
'pro while active' => fn() => assert_same(['pro', 5, true], (fn($e) => [$e['plan'], $e['maxCards'], $e['hideBranding']])(
    cardly_entitlements(['plan'=>'pro','status'=>'active','expires_at'=>'2027-02-01 00:00:00'], '2027-01-01 00:00:00'))),
'pro ends exactly at expiry' => fn() => assert_same('free',
    cardly_entitlements(['plan'=>'pro','status'=>'active','expires_at'=>'2027-01-01 00:00:00'], '2027-01-01 00:00:00')['plan']),
'days left rounds up' => fn() => assert_same(2,
    cardly_entitlements(['plan'=>'pro','status'=>'active','expires_at'=>'2027-01-02 12:00:00'], '2027-01-01 00:00:00')['daysLeft']),
'free gets six core templates' => fn() => assert_same(cardly_free_templates(), cardly_entitlements(null, '2027-01-01 00:00:00')['templates']),
'card without createdAt is legacy' => fn() => assert_same(true, cardly_card_is_legacy([])),
'card created after launch is not legacy' => fn() => assert_same(false, cardly_card_is_legacy(['createdAt' => '2030-01-01T00:00:00+00:00'])),
'legacy card keeps every format and the branding switch on free' => fn() => assert_same([['png','jpeg','pdf','svg'], true, 'all'],
    (fn($e) => [$e['formats'], $e['hideBranding'], $e['dimensions']])(cardly_card_entitlements(cardly_entitlements(null, '2027-01-01 00:00:00'), ['createdAt' => '2020-01-01T00:00:00+00:00']))),
'prices are Rs 299 and Rs 2,499' => fn() => assert_same([29900, 249900], [cardly_prices()[1]['paisa'], cardly_prices()[12]['paisa']]),
```

- [ ] **Step 2: Run** `php tests/php/run.php` — Expected: these tests FAIL (`Call to undefined function cardly_entitlements()`).
- [ ] **Step 3: Implement** the functions above in `includes/cardly_billing.php` (`declare(strict_types=1)`, `require_once __DIR__ . '/cardly.php'`). Flagship keys = `cardly_templates()` entries without `legacy`. `daysLeft` = `(int) ceil((strtotime($exp) - strtotime($now)) / 86400)`, computed as UTC.
- [ ] **Step 4: Run** `php tests/php/run.php` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(cardly): plans, prices and entitlements`.

### Task 2: Billing tables and store (subscriptions, requests, settings)

**Files:**
- Modify: `includes/cardly_billing.php`, `includes/cardly.php` (`cardly_db()` runs the new DDL; add `'upgrade','billing','pro'` to `cardly_reserved()`)
- Create: `database/migrations/003_cardly_billing.sql`, `003_cardly_billing_rollback.sql`, `tests/php/support/billing_db.php`
- Test: `tests/php/cardly_billing_test.php`

**Interfaces:**
- Consumes: `cardly_prices()` (Task 1).
- Produces (all use `cardly_billing_pdo(): ?PDO`, which returns `$GLOBALS['CARDLY_BILLING_TEST_PDO'] ?? cardly_db()?->pdo()`; SQL must stay portable to SQLite — no `NOW()`, `ON DUPLICATE KEY`, or MySQL-only functions; timestamps are PHP-computed UTC `'Y-m-d H:i:s'`):
  - Tables (MySQL DDL in constants `CARDLY_SUBSCRIPTIONS_SQL`, `CARDLY_PAYMENT_REQUESTS_SQL`, `CARDLY_SETTINGS_SQL`):
    - `cardly_subscriptions(id PK AI, user_id INT, plan VARCHAR(16), status VARCHAR(16) 'active'|'cancelled', starts_at DATETIME, expires_at DATETIME, source VARCHAR(16) 'manual', note VARCHAR(255) NULL, request_id INT NULL, reminders VARCHAR(32) NOT NULL DEFAULT '', created_at DATETIME, KEY(user_id), KEY(expires_at))`
    - `cardly_payment_requests(id PK AI, user_id INT, plan VARCHAR(16), period_months TINYINT, amount_paisa INT, method VARCHAR(16) 'esewa'|'khalti'|'bank', txn_ref VARCHAR(80), phone VARCHAR(40), proof_path VARCHAR(190) NULL, status VARCHAR(16) 'pending'|'approved'|'rejected', admin_note VARCHAR(255) NULL, duplicate_of INT NULL, created_at DATETIME, reviewed_at DATETIME NULL, KEY(user_id,status), KEY(txn_ref))`
    - `cardly_settings(k VARCHAR(64) PK, v TEXT)`
  - `cardly_active_subscription(int $userId, string $nowUtc): ?array` — the row with the latest `expires_at` where `status='active'` (may already be expired; `cardly_entitlements` decides).
  - `cardly_user_entitlements(?array $user): array` — `cardly_entitlements(cardly_active_subscription(...), gmdate('Y-m-d H:i:s'))`; null user or no PDO → free.
  - `cardly_grant(int $userId, int $months, string $note, ?int $requestId, string $nowUtc): array` — inserts a subscription; `starts_at = max($nowUtc, latest active expires_at)`; returns the row.
  - `cardly_create_request(int $userId, int $months, string $method, string $txnRef, string $phone, ?string $proofPath, string $nowUtc): array` — returns `['ok'=>bool,'error'=>?string,'id'=>?int]`; errors: `'pending_exists'`, `'bad_period'`, `'bad_method'`, `'missing_ref'`. Sets `duplicate_of` to the id of any earlier request with the same `txn_ref`.
  - `cardly_pending_request(int $userId): ?array`
  - `cardly_approve_request(int $id, string $nowUtc): ?array` — in one transaction: only a `pending` row moves to `approved` (guard `WHERE id=? AND status='pending'`, check affected rows); then `cardly_grant`. Returns the subscription, or null if the row was not pending.
  - `cardly_reject_request(int $id, string $reason, string $nowUtc): bool`
  - `cardly_setting_get(string $k, string $default = ''): string`, `cardly_setting_set(string $k, string $v): void` (portable upsert: UPDATE, then INSERT when 0 rows).
- `tests/php/support/billing_db.php` creates an in-memory SQLite PDO with the same three tables (SQLite types) and sets `$GLOBALS['CARDLY_BILLING_TEST_PDO']`; each test calls `billing_test_db()` to get a fresh one.

- [ ] **Step 1: Write the failing tests** (add to `cardly_billing_test.php`):

```php
'approving a request grants the paid period' => function () { billing_test_db();
    $r = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
    $s = cardly_approve_request($r['id'], '2027-01-01 00:00:00');
    assert_same('2027-02-01 00:00:00', $s['expires_at']); },
'approving twice adds one period' => function () { billing_test_db();
    $r = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
    cardly_approve_request($r['id'], '2027-01-01 00:00:00');
    assert_same(null, cardly_approve_request($r['id'], '2027-01-01 00:00:00')); },
'buying while active stacks time' => function () { billing_test_db();
    cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
    assert_same('2028-02-01 00:00:00', cardly_grant(7, 12, 'b', null, '2027-01-10 00:00:00')['expires_at']); },
'renewal after expiry starts from now' => function () { billing_test_db();
    cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
    assert_same('2027-04-01 00:00:00', cardly_grant(7, 1, 'b', null, '2027-03-01 00:00:00')['expires_at']); },
'only one pending request per user' => function () { billing_test_db();
    cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
    assert_same('pending_exists', cardly_create_request(7, 12, 'bank', 'TX2', '98', null, '2027-01-01 00:00:00')['error']); },
'a reused transaction id is flagged' => function () { billing_test_db();
    $a = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
    cardly_reject_request($a['id'], 'unclear', '2027-01-01 00:00:00');
    $b = cardly_create_request(8, 1, 'esewa', 'TX1', '98', null, '2027-01-02 00:00:00');
    assert_same($a['id'], (int) cardly_pending_request(8)['duplicate_of']); },
'settings round-trip' => function () { billing_test_db();
    cardly_setting_set('pay_note', 'Bank: NIC Asia'); cardly_setting_set('pay_note', 'Bank: Global IME');
    assert_same('Bank: Global IME', cardly_setting_get('pay_note')); },
'upgrade is a reserved card link' => fn() => assert_same(true, in_array('upgrade', cardly_reserved(), true)),
```

- [ ] **Step 2: Run** `php tests/php/run.php` — Expected: new tests FAIL (undefined functions).
- [ ] **Step 3: Implement** the store, DDL constants (run in `cardly_db()` after `CARDLY_ANALYTICS_SQL`), reserved slugs, and the migration + rollback (`DROP TABLE IF EXISTS` for the three tables).
- [ ] **Step 4: Run** `php tests/php/run.php` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(cardly): billing tables, manual grants and payment requests`.

### Task 3: Server-side gates on create, save and branding

**Files:**
- Modify: `api/cardly.php` (`create`, `save`, `save_layout` handlers), `includes/cardly_dimensions.php` (the `hideBranding` read at ~line 401), `includes/cardly_billing.php`
- Test: `tests/php/cardly_gates_test.php`

**Interfaces:**
- Consumes: `cardly_user_entitlements()`, `cardly_card_entitlements()`, `cardly_card_is_legacy()`.
- Produces (pure, in `cardly_billing.php`):
  - `cardly_can_create_card(array $ent, int $ownedCount): bool` — `$ownedCount < $ent['maxCards']`; legacy cards count too.
  - `cardly_apply_card_gates(array $ent, array $before, array $after): array` → `['card'=>array,'blocked'=>?string]`. Rules: if the card is legacy, return `$after` unchanged. If `$after['template']` is not in `cardly_card_entitlements($ent,$before)['templates']` and differs from `$before['template']`, keep `$before['template']` and set `blocked='template'`. If `hideBranding` is not allowed, force `$after['hideBranding']=false`.
  - `cardly_card_editable(array $ent, array $card, array $ownedCardsOldestFirst): bool` — true for pro, for legacy cards, or when the card is the oldest non-legacy card the user owns.
- API behaviour: `create` over the limit → `json_error` with HTTP **402** and body `{error, upgrade:'card_limit'}` (extend the call; check `json_error`'s signature in `includes/functions.php` and add an optional `array $extra = []` merged into the body if missing). `save` on a non-editable card → 402 `upgrade:'card_limit'`; template block → still saves everything else and returns `ok:true, blocked:'template'`. `save_layout` and `cardly_save_layout` strip `globalStyle.hideBranding` when not allowed.
- Signed-out guest saves (edit token, no account) use free entitlements with the card's own legacy status.

- [ ] **Step 1: Write the failing tests** in `tests/php/cardly_gates_test.php`:

```php
'free user cannot create a second card' => fn() => assert_same(false, cardly_can_create_card(cardly_entitlements(null, '2027-01-01 00:00:00'), 1)),
'pro user can create a fifth card' => fn() => assert_same(true, cardly_can_create_card(['maxCards' => 5] + cardly_entitlements(null, '2027-01-01 00:00:00'), 4)),
'free user cannot switch a new card to a pro template' => function () {
    $new = ['createdAt' => '2030-01-01T00:00:00+00:00', 'template' => 'minimal'];
    $r = cardly_apply_card_gates(cardly_entitlements(null, '2030-02-01 00:00:00'), $new, ['template' => 'luxury', 'hideBranding' => true] + $new);
    assert_same(['minimal', false, 'template'], [$r['card']['template'], $r['card']['hideBranding'], $r['blocked']]); },
'legacy card keeps its pro template and hidden branding on free' => function () {
    $old = ['createdAt' => '2020-01-01T00:00:00+00:00', 'template' => 'luxury'];
    $r = cardly_apply_card_gates(cardly_entitlements(null, '2030-02-01 00:00:00'), $old, ['template' => 'bento', 'hideBranding' => true] + $old);
    assert_same(['bento', true, null], [$r['card']['template'], $r['card']['hideBranding'], $r['blocked']]); },
'expired pro: extra new cards become read-only' => function () {
    $ent = cardly_entitlements(['plan'=>'pro','status'=>'active','expires_at'=>'2030-01-01 00:00:00'], '2030-02-01 00:00:00');
    $a = ['slug'=>'a','createdAt'=>'2029-01-01T00:00:00+00:00']; $b = ['slug'=>'b','createdAt'=>'2029-06-01T00:00:00+00:00'];
    assert_same([true, false], [cardly_card_editable($ent, $a, [$a, $b]), cardly_card_editable($ent, $b, [$a, $b])]); },
```

- [ ] **Step 2: Run** `php tests/php/run.php` — Expected: FAIL (undefined functions).
- [ ] **Step 3: Implement** the three functions, then wire them into `api/cardly.php` and the layout save. Owned cards list: `cardly_cards_for_user()` (add `created_at` to its SELECT if absent; use the card JSON `createdAt` for legacy checks — load each owned card with `cardly_load` only when the user is free and owns more than one).
- [ ] **Step 4: Run** `php tests/php/run.php` and `cd tests && npm run test:e2e` — Expected: all PASS (existing create-link e2e runs in file-fallback mode = no accounts, so it is unaffected).
- [ ] **Step 5: Commit** `feat(cardly): enforce plan limits on create, save and branding`.

### Task 4: Locks and upsell in the editor and export dialog

**Files:**
- Create: `assets/js/cardly-upsell.js`, styles appended to `assets/css/cardly.css`
- Modify: `cardly-edit.php` (boot `entitlements` = `cardly_card_entitlements(cardly_user_entitlements($user), $card)` plus `plan`, and load `cardly-upsell.js`), `assets/js/cardly.js` (template chips ~line 581/718, branding control, `save` response `blocked`, create 402), `assets/js/cardly-export.js` (formats ~line 1463 and dimension choice)
- Test: `tests/e2e/upsell.spec.js`

**Interfaces:**
- Produces: `window.CardlyUpsell.open(feature: 'template'|'branding'|'export'|'card_limit')` — bottom sheet (dialog, focus-trapped, Esc closes) with a one-line reason per feature, the two prices, and a primary link to `/upgrade?f=<feature>`; fires the existing beacon `api/track.php?p=/upgrade&e=upsell:<feature>` when opened. `window.CardlyUpsell.lockBadge(): string` returns a small lock SVG span with `aria-label="Pro"`.
- Sheet copy (fixed): template → "This template is part of Pro."; branding → "Hiding “Powered by Cardly” is part of Pro."; export → "Print PDF, SVG and other sizes are part of Pro."; card_limit → "Free includes 1 card. Pro gives you up to 5."; price line "Rs 299 for a month · Rs 2,499 for a year"; button "See Pro"; dismiss "Not now".
- Locked template chips stay clickable: clicking previews nothing and opens the sheet. Locked export formats/dimensions show the lock and open the sheet.

- [ ] **Step 1: Write the failing e2e test** `tests/e2e/upsell.spec.js` using the render fixture page (no DB): load `/assets/js/cardly-upsell.js` into `render-card.html` (add the script tag), call `CardlyUpsell.open('template')`, and assert:

```js
await expect(page.getByRole('dialog')).toContainText('This template is part of Pro.');
await expect(page.getByRole('link', { name: 'See Pro' })).toHaveAttribute('href', /\/upgrade\?f=template$/);
await page.keyboard.press('Escape');
await expect(page.getByRole('dialog')).toBeHidden();
```

- [ ] **Step 2: Run** `cd tests && npx playwright test e2e/upsell.spec.js` — Expected: FAIL (`CardlyUpsell` undefined).
- [ ] **Step 3: Implement** `cardly-upsell.js`, then the editor/export locks driven by the boot `entitlements` (no entitlements in boot → treat everything as unlocked, so old cached pages keep working).
- [ ] **Step 4: Run** `cd tests && npm test` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(cardly): Pro locks and upgrade sheet in the editor and export`.

### Task 5: The `/upgrade` page and payment request API

**Files:**
- Create: `cardly-upgrade.php`, `api/cardly-billing.php`
- Modify: `.htaccess` (Cardly-domain rule `^upgrade/?$ → cardly-upgrade.php`, placed before the slug catch-all, plus main-host 301 `cardly/upgrade`), `tests/dev/router.php` (same route), `cardly-account.php` line ~18 (`$next` regex accepts `upgrade`), `includes/cardly_billing.php`
- Test: `tests/php/cardly_billing_test.php`, `tests/e2e/pricing.spec.js`

**Interfaces:**
- Consumes: `cardly_prices()`, `cardly_create_request()`, `cardly_pending_request()`, `cardly_user_entitlements()`, `cardly_setting_get()` (keys `pay_note`, `pay_qr_1..3` = stored file names, `pay_qr_1_label..3`).
- Produces:
  - `cardly_store_proof(array $file): ?string` — accepts `UPLOAD_ERR_OK` files ≤ 5 MB whose `getimagesize()` type is JPEG/PNG/WebP; saves as `uploads/cardly/proofs/<32 hex>.<ext>`; ensures `uploads/cardly/proofs/.htaccess` = `Require all denied` and an empty `index.html`; returns the file name or null.
  - `POST api/cardly-billing.php?action=request` (signed-in, `csrf_verify`, `rate_limit('cardly_pay', 5, 3600)`) fields `months`, `method`, `txn_ref`, `phone`, optional `proof` → JSON `{ok:true}` or `{error}` (400/401/409/429). Logs `analytics_log(host,'/upgrade','request:<months>')`. After a successful request, emails the owner at `cardly_setting_get('notify_email')` (set in admin Payment settings; skipped when empty) with the user's email, amount and a link to `admin/cardly.php`.
- Page states: signed out → redirect to `/login?next=/upgrade`; no MySQL → "Pro needs an account; accounts are being set up"; pending request → "Pending confirmation — usually within a few hours" with the submitted details; active Pro → plan + expiry + "Extend Pro" form; otherwise the form. Shows the two prices, a Free vs Pro list matching Global Constraints, the owner's instructions and QR images (served from `uploads/cardly/paymedia/` — public, separate from proofs), then the form. Title via `cardly_title('Go Pro')`. Logs `upgrade_view` (and `f` from the query) via `analytics_log`.

- [ ] **Step 1: Write the failing tests.** PHP: `'proof upload rejects non-images'` (a temp file containing `<?php echo 1;` with `UPLOAD_ERR_OK` → `cardly_store_proof` returns null) and `'proofs dir denies web access'` (after storing a 1×1 PNG made with GD, `uploads/cardly/proofs/.htaccess` contains `Require all denied`; delete the stored file after). E2E `tests/e2e/pricing.spec.js`: `GET /upgrade` signed out ends on a URL matching `/login\?next=%2Fupgrade/`.
- [ ] **Step 2: Run** `php tests/php/run.php` and `cd tests && npx playwright test e2e/pricing.spec.js` — Expected: FAIL.
- [ ] **Step 3: Implement** the page, API, proof storage and routes.
- [ ] **Step 4: Run** `cd tests && npm test` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(cardly): upgrade page and manual payment requests`.

### Task 6: Admin — requests queue, plans, payment settings, numbers

**Files:**
- Create: `admin/cardly.php`, `admin/cardly-proof.php`
- Modify: `admin/includes/layout.php` (`$nav` gains `'cardly.php' => ['Cardly', <an existing icon key>]`), `includes/cardly_billing.php`
- Test: `tests/php/cardly_billing_test.php`

**Interfaces:**
- Consumes: approve/reject/grant/settings functions (Task 2), `cardly_mail()`, `cardly_user_by_email()`, `cardly_user_by_id()`.
- Produces:
  - `cardly_billing_numbers(string $nowUtc): array` → `['activePro'=>int,'pendingRequests'=>int,'revenueByMonth'=>['YYYY-MM'=>paisa,...] (approved requests, last 6 months),'templateUsage'=>[key=>count]]`; signups and published cards come from `cardly_users` / `cardly_cards` counts in the page itself.
  - `cardly_mail_plan_approved(array $user, array $sub): bool` and `cardly_mail_request_rejected(array $user, string $reason): bool` — HTML via `cardly_mail()`; approved mail states plan end date and links to `/dashboard`; rejected mail gives the reason and links to `/upgrade`.
- Page (all POSTs `require_admin()` + `csrf_field()`/`csrf_verify`): tab **Requests** (pending first: user, amount in Rs, method, txn_ref, duplicate warning, proof thumbnail via `cardly-proof.php?id=`; Approve; Reject with required reason), tab **Plans** (search by email; grant N months with a note; show current expiry), tab **Payment settings** (instructions textarea → `pay_note`; owner alert email → `notify_email`; up to 3 QR image uploads + labels, saved to `uploads/cardly/paymedia/` as random names), tab **Numbers**. `cardly-proof.php` sends the image with `Content-Type` from `getimagesize`, `X-Content-Type-Options: nosniff`, only for a logged-in admin, path built only from the DB row (never from a query string path).

- [ ] **Step 1: Write the failing test** `'numbers count active pro and revenue'`: with `billing_test_db()`, approve one 1-month and one 12-month request in `2027-01`, then `cardly_billing_numbers('2027-01-15 00:00:00')` gives `activePro === 2` and `revenueByMonth['2027-01'] === 279800`.
- [ ] **Step 2: Run** `php tests/php/run.php` — Expected: FAIL.
- [ ] **Step 3: Implement** the numbers function, mails and both admin files.
- [ ] **Step 4: Run** `php tests/php/run.php` and `php -l admin/cardly.php admin/cardly-proof.php` — Expected: PASS, no syntax errors.
- [ ] **Step 5: Commit** `feat(cardly): admin queue, plan grants and payment settings`.

### Task 7: Dashboard plan box and renewal reminders

**Files:**
- Create: `cardly-cron.php`
- Modify: `cardly-account.php` (dashboard), `includes/cardly_billing.php`
- Test: `tests/php/cardly_cron_test.php`

**Interfaces:**
- Produces:
  - `cardly_due_reminders(string $nowUtc): array` → list of `['sub'=>row,'milestone'=>'7d'|'1d'|'0d']` for active subscriptions whose `expires_at` date (UTC) is 7, 1 or 0 days after `$nowUtc`'s date and whose `reminders` column does not already contain the milestone.
  - `cardly_mark_reminded(int $subId, string $milestone): void` — appends `milestone,` to `reminders`.
  - `cardly-cron.php`: exits with 403 text unless `PHP_SAPI === 'cli'`; for each due reminder sends `cardly_mail` (subject "Your Cardly Pro ends in 7 days" / "…ends tomorrow" / "…ends today", one "Renew Pro" button → `/upgrade`), then marks it. Owner adds the hPanel cron `php /home/…/public_html/apps/cardly-cron.php` daily (documented in the file header).
- Dashboard: a plan box above the card list — Free: "Free plan · 1 card" + "Go Pro" button; Pro: "Pro until <d M Y>"; pending request: "Payment pending confirmation"; within 7 days of expiry: a banner "Pro ends in N days" + "Renew". "Create a card" at the limit opens `CardlyUpsell.open('card_limit')` instead of navigating. Non-editable cards show "Read-only on Free" next to Edit.

- [ ] **Step 1: Write the failing tests** in `tests/php/cardly_cron_test.php`: `'7-day reminder is due'` (grant 1 month on `2027-01-01 00:00:00`; `cardly_due_reminders('2027-01-25 08:00:00')` has one item with milestone `'7d'`) and `'reminders are not sent twice'` (after `cardly_mark_reminded`, the same call returns `[]`).
- [ ] **Step 2: Run** `php tests/php/run.php` — Expected: FAIL.
- [ ] **Step 3: Implement** the functions, the cron script and the dashboard box.
- [ ] **Step 4: Run** `php tests/php/run.php`, `php cardly-cron.php` (Expected: runs, prints `0 reminders` locally — no DB), `cd tests && npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(cardly): dashboard plan box and renewal reminders`.

### Task 8: Pricing on the landing page, copy, and activation tracking

**Files:**
- Modify: `cardly.php` (pricing section + copy at lines ~56 and ~120, JSON-LD `offers` at ~37), `includes/footer.php` (~33), `cardly-about.php`, `api/cardly.php` (`save`: set `firstPublishedAt` once), `includes/cardly_billing.php`
- Test: `tests/e2e/pricing.spec.js`, `tests/php/cardly_billing_test.php`

**Interfaces:**
- Produces: `cardly_is_activated(array $card, array $eventDates): bool` — true when `firstPublishedAt` exists and any date in `$eventDates` (`'Y-m-d'` of `share` or `save_confirmed`/`vcf_download` events) is within 7 days after it. Admin Numbers (Task 6 page) adds "Activated (last 30 days): X of Y published" using `cardly_analytics_events`.
- Landing: a section `id="pricing"` titled "Simple pricing" with two plan cards — Free "Rs 0" (1 card · 6 templates · PNG download · QR code · "Powered by Cardly" shown) and Pro "Rs 299 / month" with the line "or Rs 2,499 for a year" (5 cards · all 12 templates · print PDF, SVG and all sizes · hide Cardly branding). Buttons: "Create your free card" → `/new`; "Go Pro" → `/upgrade`. Replace the "Free forever" lines with "Free forever plan. Pro when you're ready." JSON-LD `offers` becomes two `Offer`s in `NPR` (0 and 299).

- [ ] **Step 1: Write the failing tests.** E2E: `GET /` shows `#pricing` containing `Rs 299` and `Rs 2,499`, and the page text no longer contains `Free forever ·` nor `Free forever. Here's the deal.`. PHP: `'activated when shared within 7 days'` (`firstPublishedAt` `2027-01-01T10:00:00+00:00`, events `['2027-01-06']` → true; `['2027-01-09']` → false).
- [ ] **Step 2: Run** `cd tests && npx playwright test e2e/pricing.spec.js` and `php tests/php/run.php` — Expected: FAIL.
- [ ] **Step 3: Implement** the section (reuse existing landing section classes), copy changes, `firstPublishedAt`, and `cardly_is_activated`.
- [ ] **Step 4: Run** `cd tests && npm test` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat(cardly): NPR pricing on the landing page and activation tracking`.

### Task 9: Launch

**Files:**
- Modify: `config.php` (`CARDLY_PLANS_LAUNCH` = current UTC time, `OMNITOOLS_VERSION`/`CARDLY_VERSION` → `2.2.0`)

- [ ] **Step 1:** Set the constants; run `cd tests && npm test` — Expected: all PASS.
- [ ] **Step 2:** Check the deploy guard (`server-dir: ./apps/` unchanged), merge to `main`, push as intmain10, watch "Deploy to Hostinger" to success.
- [ ] **Step 3:** On production, with the owner's test account: `/upgrade` loads; owner fills Payment settings in `admin/cardly.php`; a test request appears in the queue; approving it turns the dashboard to "Pro until …"; an existing card still shows its template and branding choice. Report anything that differs.
- [ ] **Step 4:** Tell the owner to add the daily hPanel cron for `cardly-cron.php`.

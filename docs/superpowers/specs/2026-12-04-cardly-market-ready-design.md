# Cardly: Market-Ready Redesign & Monetization — Design

**Date:** 2026-12-04
**Status:** Draft for approval
**Scope:** `cardly.briefnepal.com` only (Cardly pages, includes, APIs, assets in this repo). Nothing here touches the main `briefnepal.com` site; deploy rules in `CLAUDE.md` are unchanged.

---

## 1. Intent — why this exists

Cardly is technically strong (12 templates, 7 export formats, smart contact save, contacts CRM, analytics) but earns nothing and is not shaped to be paid for. It currently promises "Always free… no subscription. Ever." in four places.

The goal is to turn Cardly into a product that **generates revenue in Nepal first**, from two audiences:

1. **Freelancers & creators** — pay to look professional and win clients (**Cardly Pro**, per person).
2. **Companies & teams** — pay for consistent branding, control over staff cards, and leads (**Cardly Teams**, per seat).

The live audit (2026-12-04, desktop + 375px mobile, signed-in and signed-out) showed the core problem is not missing features — it is that the product **shows off its engine instead of guiding a busy person through the job**. A Nepali freelancer on a phone must scroll ~2,035px past seven resolution tiles before typing their name.

## 2. Goals, non-goals, anti-goals

**Goals**
- A first-time visitor on a phone can create and publish a good-looking card in under 2 minutes, without fighting the UI.
- The card a recipient opens is fast, clean, and obviously "save my contact / reach me".
- Owners have a dashboard worth returning to (views, saves, share, QR, plan).
- Paid plans exist, are purchasable in NPR via Khalti/eSewa, and gate real value.
- Clear path to Teams on the same plan/payment foundation.

**Non-goals (this project)**
- Rewriting the stack (stays PHP 8 + vanilla JS, no build step, Hostinger shared hosting).
- International payments (Stripe/Paddle) — later.
- Physical NFC cards — noted as a future revenue line, not built now.
- Nepali-language UI — later (design must not block it: no text baked into images).
- Native mobile apps.

**Anti-goals (would be a failure even if it "works")**
- Breaking any existing card URL, guest edit link (`?k=`), or exported QR code. Printed QR codes are in the wild.
- Paywalling what free users already rely on today (retroactively removing features from existing cards). Existing users keep what they have; new limits apply going forward (see §7.4).
- A paywall before value: no payment or sign-up wall before someone has seen their card.
- Dark patterns (fake scarcity, fake "verified" badges, fabricated social proof).
- Touching the main briefnepal.com site or changing deploy `server-dir`.

## 3. Constraints

- **Stack:** PHP 8 (`strict_types`), PDO MySQL with file fallback (`uploads/cardly/`), vanilla ES6 JS loaded with `defer`, CSS custom properties. No npm runtime, no build step.
- **Hosting:** Hostinger shared; deploy via GitHub Actions FTP into `public_html/apps` only. Cron is available via hPanel (needed for renewal reminders).
- **Payments in Nepal:** Khalti ePayment (KPG v2) and eSewa ePay v2 are one-shot payments; neither offers reliable auto-recurring billing. Plans are therefore **prepaid periods**, not subscriptions.
- **Companies in Nepal** typically need a quotation and a VAT/PAN bill and pay by bank transfer — Teams sales start assisted/manual.
- **Mobile-first:** most traffic and card opens are on phones; sharing happens over WhatsApp/Viber/Messenger.
- **Backward compatibility:** all v1/v2 card data, layouts, tokens, and file-fallback storage keep working.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | **Polish in place** — fix bugs, reorder editor, rewrite copy, add pricing + Khalti, gate features | Fastest, lowest risk; but clutter remains, product feels the same as the free one |
| **B** | **Redesign the experience, keep the engine** — new guided editor, recipient card, dashboard, landing; plans + payments; then Teams | Several weeks, shipped in phases; fixes the real problem the audit found; reuses ~all hard engineering |
| C | **Rebuild on a modern stack** (e.g. Next.js + new DB) | Easier long-term Teams; throws away ~13.5k working lines, needs new hosting, delays revenue by months, doesn't address the actual (product) problems |

**Chosen: B.** Decided by the owner on 2026-12-04.

## 5. Phasing

Each phase ships to production on its own.

- **Phase 0 — Critical fixes (ship immediately).** Bugs that hurt current users today. Small, independent.
- **Phase 1 — Redesign + Pro.** New design language, guided editor, recipient card, dashboard, landing + pricing, plans/entitlements, Khalti + eSewa checkout, renewals.
- **Phase 2 — Teams.** Organizations, seats, admin console, locked brand template, lead export. Separate design pass before building (this doc fixes only its shape).

---

## 6. Phase 0 — Critical fixes

Found in the live audit:

1. **First name invisible on dark cards.** In the name block (`.cd-name`), the first-name text renders `rgb(11,18,32)` on dark surfaces (Glass default, Developer); only `.cd-name-accent` (last name) is visible. Fix so the non-accent part of the name inherits the card's foreground text colour on every template × surface. Verify across all 12 templates, light and dark.
2. **Slug doubling on create.** On `/new`, typing the name auto-fills the link field; typing in the link field then appends (`audit-testaudit-test-cf9x`). Once the user focuses/edits the link field, stop auto-filling from the name and don't concatenate.
3. **Wrong path shown in dashboard.** Card rows show `/cardly/<slug>`; show the real public link `cardly.briefnepal.com/<slug>`.
4. **Navbar overflow.** On the Cardly domain the top bar overflows at ≤800px (signed in) and at 375px (signed out: page 437px wide; "Create card" clipped, logo overlaps "Blog"). Collapse to the burger menu earlier and ensure no horizontal scroll at 320–1024px.
5. **Editor horizontal scroll on mobile** (page 621px wide at 375px).
6. **Theme tab blank white block** overlaying part of the form.
7. **Landing hero invisible on mobile** — `h1` at `opacity: 0` after 3s at 375px. May be an artefact of the test browser's backgrounded pane; verify on a real phone and, regardless, make the entrance animation fail-safe (content visible without the animation running).
8. **Brand consistency in titles:** tab titles read "Login, Cardly | Toolzy", "Create your card · Cardly 2.0 | Toolzy". On the Cardly domain use "… · Cardly" only.
9. **"Verified" badge meaning.** The badge appears for any account with `email_verified = 1` (all Google sign-ins). Keep it, but it must mean only "email verified" in tooltip/ARIA text — not "Verified Cardly identity". (A stronger verified mark may become a Pro/Teams feature later.)
10. **Copy inconsistency:** "12 templates" vs "24 themes" on the landing page.

---

## 7. Phase 1 — Redesign + Pro

### 7.1 Design language

One coherent visual system across landing, auth, editor, dashboard, contacts and recipient card, replacing today's mix.

- **Principles:** calm, confident, mobile-first; one primary action per screen; plain words over technical terms; the user's card is the hero, not Cardly's chrome.
- **Tokens:** a single token set (colour, type scale, spacing, radius, shadow, motion) in a new `assets/css/cardly-ui.css` used by all owner/marketing pages. Card templates keep their own rendering tokens in `cardly-dimensions.css`.
- **Brand:** "Cardly" only on the Cardly domain. Footer credit "by BriefNepal" is fine; no "Toolzy" in titles or nav.
- **Vocabulary changes (examples):** "Dimension" → "Format"; "Archetype" → removed (merged into Template); "Desktop Stage / Mobile Frame" → "Preview"; "Surface Contrast" → "Light / Dark".
- **Visual direction — "Aurora Glass" (chosen by owner 2026-12-04 from 7 mockups):**
  - Soft pastel mesh-gradient backgrounds (lavender `#efe9ff`, peach `#ffeede`, mint `#e3fbf1`) behind frosted white panels (`rgba(255,255,255,.6–.85)` + backdrop blur, 1px white border).
  - Ink `#1c1a2e`, muted text `#5d5a72`, accent violet `#7c5cff`; primary buttons use a violet→pink gradient (`#7c5cff → #ff7ab6`).
  - Typeface: Manrope (800 for headings, 500–700 for body/UI), self-hosted.
  - Generous radius (panels ~22px, controls ~14px), soft coloured shadows.
  - Reference mockup: `.superpowers/brainstorm/*/content/visual-direction-2.html` (option D), local only.
  - **Designer's calls (check):** (a) all text on glass must still pass WCAG AA — where blur is unsupported or contrast fails, panels fall back to solid white; respect `prefers-reduced-transparency`. (b) The Teams/"For companies" pages and admin use a calmer variant: same tokens, gradient limited to accents, so the look stays credible with company buyers. (c) The aurora gradient is the Cardly app look; customers' card templates keep their own styles, and the default template for new cards gets an Aurora-matching variant.

### 7.2 Recipient card (public `/<slug>`)

The page a recipient opens. Optimise for: *who is this → save contact → reach them*.

- **Above the fold on a phone:** photo, full name, role · company, one primary "Save contact" button, a row of quick actions (Call, WhatsApp, Viber, Email) using the existing base64 anti-scrape decoding.
- **Below:** about, links, skills, gallery, location (map shown as a static preview with "Open in Maps", not an interactive embed), and a **"Show QR"** action reachable from the top area (sheet/modal), not only at the bottom.
- **Remove from visitor view:** the 7-format switcher tabs, "Export Card", terminal-window chrome, the floating bottom nav. Formats and exports move to the owner side (editor "Share & export").
- **Owner viewing own card:** a slim owner bar ("Edit · Share · Stats").
- **"Exchange / send my details back"** (lead capture) appears here when the owner has Pro (see §7.6).
- **Branding footer:** "Made with Cardly — create yours" on Free; hidden on Pro (`hideBranding` already exists in data + renderer).
- Templates still apply (colours, type, layout character) — the simplification is of chrome and controls, not of template identity.
- SEO/OG/JSON-LD, privacy 404s, and anti-scrape behaviour stay exactly as today.

### 7.3 Create + editor

**Create flow (`/new`)**
- **No sign-up wall before value.** Today `/new` redirects to login (`cardly-edit.php` line ~13). New flow: the user builds the card as a guest (draft held in `localStorage`, which the editor already supports), sees it rendered, and is asked to sign in / sign up **at Publish**. On sign-in the draft is created under their account.
- Guided steps, each one screen on a phone, with live preview:
  1. Photo (optional, skippable) + full name
  2. Role & company (+ short bio, optional)
  3. Contact: phone, WhatsApp, email, website (prefilled from account where known)
  4. Socials (top 4 shown, "more" expands)
  5. Pick a look — **visual template thumbnails** rendered with the user's own data, not text pills
  6. Choose link (`cardly.briefnepal.com/<name>-xxxx`) → Publish
- Each step skippable; progress indicator; back/forward.

**Editor (returning users, `/<slug>/edit`)**
- **Layout:** desktop = form left, sticky live preview right. Mobile = form full-width with a floating "Preview" button opening a full-screen preview sheet. First editable field visible without scrolling on a 375×812 screen.
- **Sections (accordion or tabs):** Profile · Contact · Links & socials · Extras (skills, gallery, custom buttons) · Look · Privacy · Share & export.
- **Look:** template picker (visual thumbnails), Light/Dark, accent colour. Everything else (font, border style, density, radius, avatar shape, background image/gradient) behind **"Advanced styling"** — and part of it is Pro (§7.6).
- **"Layout Archetype Override" is removed** as a separate control; the template defines layout. Existing saved overrides keep rendering (read path unchanged); the UI just no longer offers it.
- **Formats** (Mobile, Portrait, Square, Landscape, 85×55 print, Classic, Dual 3D) move to **Share & export**, where the user picks what they want to download/print. Per-format drag/layout tweaking (today's "Dimension Layout" tab) stays available there under "Customise this format" but is not on the main path.
- **Publish model:** keep autosave drafts + explicit "Publish" (existing `save_draft` / `save` APIs). Clear status: "Draft · unpublished changes" vs "Live".
- Analytics move out of the editor into the dashboard.

### 7.4 Dashboard (`/dashboard`)

The owner's home. Single navigation (top bar only — remove the duplicate page tabs and duplicate "My Contacts / Sign out" buttons).

- **Per card:** preview thumbnail, real public link with copy, status (Live/Draft/Private), **views & contact saves (last 30 days)** from existing `cardly_analytics_events`, quick actions: Edit · Share (WhatsApp, Viber, Messenger, copy link, native share) · Show QR · Download.
- **Plan panel:** current plan, expiry date, "Renew" / "Upgrade to Pro" CTA; leads count if Pro.
- **Leads inbox** (Pro): submissions from "send my details back".
- **Empty state** for a new user: one card prompt.
- Contacts stays as is (it's already decent), restyled to the new design language.

### 7.5 Landing & marketing (`/`)

- **Hero:** outcome-led ("Your business card, on every phone in Nepal" — final copy TBD), one primary CTA "Create your free card" (goes straight to the guest create flow), secondary "See an example".
- **Sections:** how it works (3 steps) · what recipients see (phone mock) · templates (visual) · **For teams** · **Pricing (NPR)** · FAQ (payments, privacy, what happens if I stop paying, can I print) · closing CTA.
- **Messaging change:** replace "Free forever… Ever." everywhere (landing ×2, footer, JSON-LD offer, `cardly-about.php`, blog copy) with "Free forever plan. Pro when you're ready." The free plan remains genuinely free.
- Social proof only from real data (existing `cardly_published_cards`); no fabricated numbers or testimonials. Testimonials added only when real ones are collected.
- The Product Hunt card moves out of the closing position.

### 7.6 Plans & entitlements

**Plan definitions (proposed — owner to confirm, see §11)**

| | Free | Pro | Teams (Phase 2) |
|---|---|---|---|
| Price (NPR) | 0 | ~Rs 299/mo-equivalent; sold as 3 mo / 6 mo / 12 mo (12 mo ≈ Rs 2,499) | ~Rs 199/seat/mo, billed yearly, quote |
| Cards | 1 | 5 | 1 per seat |
| Templates | Core set (e.g. 6) | All 12 + future premium | Company-locked template |
| Cardly branding | Shown | Hidden | Hidden |
| Lead capture ("send my details back") | — | ✓ | ✓, routed to company |
| Analytics | 7-day views & saves | 90-day + link clicks + sources | Team-wide |
| Advanced styling | Light/Dark + accent | Full (fonts, bg image, radius…) | Admin-controlled |
| Export | PNG of mobile format + QR | All formats incl. 85×55 print PDF, SVG | All |
| Custom short link (choose link without random suffix) | — | ✓ | ✓ |
| Contacts CRM | ✓ | ✓ + CSV/VCF export | ✓ |

**Grandfathering:** every card that exists before Phase 1 launch keeps its current template, styling, formats and exports (flag `legacy_entitled` on the card). The new Free limits apply to cards created after launch and to *new* changes of template on a free account (e.g. switching to a Pro template).

**Implementation shape**
- New table `cardly_plans` (static definitions can live in PHP config; table optional) and **`cardly_subscriptions`**: `id, user_id, org_id NULL, plan ('pro'|'teams'), status ('active'|'expired'|'cancelled'), starts_at, expires_at, source ('khalti'|'esewa'|'manual'), created_at`.
- **`cardly_payments`**: `id, user_id, plan, period_months, amount_paisa, currency 'NPR', provider, provider_ref (pidx / transaction_uuid), status ('initiated'|'completed'|'failed'|'refunded'), raw_response JSON, created_at, verified_at`.
- A single PHP helper `cardly_entitlements(?array $user): array` returns the effective feature set (from active subscription, else free; plus per-card `legacy_entitled`). **All gating checks go through it** — both server-side (API `save`, `upload`, export endpoints, view rendering of `hideBranding`) and mirrored client-side for UI (lock icons + upsell sheet). Server is the source of truth; client hints only.
- Upgrades **stack time**: buying while active extends `expires_at`.
- **On expiry:** cards stay live and editable; Pro-only features revert (branding shows, extra cards beyond the first become read-only-but-live, Pro templates keep rendering but can't be re-selected). No card is ever taken offline for non-payment.
- File-fallback mode (no MySQL): plans are unavailable; everything behaves as Free. Payments require MySQL.

### 7.7 Payments

**Decided 2026-12-04: no registered business / merchant accounts yet.** Payments launch in two stages:

**Stage A — Manual "pay & confirm" (ships with Phase 1).**
- `/upgrade`: user picks plan period → sees the amount in NPR and payment instructions: QR code(s) and account details for receiving payment (e.g. Khalti/eSewa wallet QR, bank account), configured by the owner in admin (§7.9), never hard-coded.
- User submits a **payment request**: plan, period, method, transaction ID, optional screenshot upload, phone. Stored in `cardly_payment_requests` (`id, user_id, plan, period_months, amount_paisa, method, txn_ref, proof_path, status 'pending'|'approved'|'rejected', admin_note, created_at, reviewed_at`). Proof images stored outside public listing, served only to admin.
- User sees "Pending confirmation — usually within a few hours"; dashboard shows the pending state.
- Owner approves in admin → creates the `cardly_subscriptions` row (`source = 'manual'`) and emails the user. Reject sends a reason.
- Anti-abuse: one pending request per user; rate-limited; duplicate `txn_ref` flagged.

**Stage B — Online checkout (when merchant accounts exist).** Built on the same tables; Stage A stays as a fallback for bank transfers and Teams.

- **Checkout page** `/upgrade`: pick period (3/6/12 months), pick provider (Khalti, eSewa), pay.
- **Khalti (KPG v2):** server calls `epayment/initiate/` with `amount` in paisa, `purchase_order_id` = our payment id, `return_url` = `/upgrade/return/khalti`. On return, **server-side `epayment/lookup/`** with `pidx`; only `status = Completed` and matching amount activates the plan. Return-URL query params are never trusted alone.
- **eSewa ePay v2:** HMAC-SHA256 signed form post (`total_amount,transaction_uuid,product_code`) to eSewa; on success callback decode the base64 response, verify its signature, then confirm with eSewa's **transaction status API** before activating.
- **Idempotency:** a payment row can activate a plan once (`status` transition guarded in a DB transaction keyed on `provider_ref`).
- **Secrets** (`KHALTI_SECRET_KEY`, `ESEWA_PRODUCT_CODE`, `ESEWA_SECRET_KEY`) go in `config.local.php` only. Test/sandbox mode switch via config.
- **Receipts:** on-screen + emailed receipt (via existing `cardly_mail`), with a downloadable PDF/HTML receipt. VAT invoicing details depend on the business's registration — see §11.
- **Refunds:** manual, recorded in the admin panel (no automated refund API in v1).

### 7.8 Renewals & reminders

- Daily cron (hPanel) runs `cardly-cron.php` (CLI-only guard): sends reminder emails at **7 days** and **1 day** before expiry and on expiry day, each with a one-tap "Renew" link to `/upgrade`.
- In-app banner in dashboard/editor from 7 days before expiry.
- WhatsApp/Viber reminders are out of scope for v1 (no business API set up).

### 7.9 Admin

Extend the existing `admin/` area (already password-protected) with a **Cardly** page:
- List users, plans, expiry; search by email.
- Manually grant/extend a plan (for bank-transfer customers, refunds, comps) — writes a `cardly_subscriptions` row with `source = 'manual'` and a note.
- Payments list with status and provider reference.
- **Payment requests queue** (Stage A): view proof, approve (activates plan) or reject with reason.
- **Payment settings:** upload receiving QR codes, account details and instructions shown on `/upgrade`.
- Basic numbers: signups, published cards, active Pro, revenue (NPR) by month.

### 7.10 Measurement

Track with the existing privacy-first analytics (no new third-party trackers):
- Funnel: landing → create started → step reached → publish → signed up.
- Upgrade funnel: upsell shown (which feature) → `/upgrade` → payment initiated → completed.
- Success targets for the first 60 days after Phase 1 (proposed): create→publish ≥ 50% on mobile; ≥ 2% of active accounts on Pro.

---

## 8. Phase 2 — Teams (shape only)

Separate design doc before build. Known shape:
- `cardly_orgs` (name, logo, brand tokens, VAT/PAN, billing contact), `cardly_org_members` (user, role: owner/admin/member, status), seats on a `teams` subscription.
- Admin console: invite by email / CSV / invite link; locked company template (logo, colours, fonts) applied to all member cards; members edit only personal fields; deactivate/reassign a card when someone leaves (card URL stays, shows company fallback).
- Team analytics and lead export (CSV), with CRM sync later.
- Sales: "Request a quote" form → manual activation via admin (§7.9); online seat checkout later.

## 9. Data & compatibility

- All schema changes are additive (`CREATE TABLE IF NOT EXISTS`, nullable columns), added both to runtime `cardly_db()` provisioning and a new migration `database/migrations/003_cardly_plans.sql` with rollback.
- Card JSON gains optional fields only (`legacy_entitled`); readers tolerate their absence.
- Existing URLs, `?k=` guest edit tokens, OG images, VCF endpoint, QR targets unchanged.
- The old editor stays reachable behind a flag (`?classic=1`) for one release as a fallback.

## 10. Testing

- Visual checks of recipient card, editor and dashboard at 320, 375, 414, 768, 1024, 1440 px; no horizontal scroll at any width.
- All 12 templates × light/dark: name and text contrast ≥ WCAG AA.
- Guest create → publish → sign-up path; sign-in mid-draft preserves the draft.
- Entitlement matrix tests: Free / Pro / expired Pro / legacy card — server-side enforcement on save, upload, export, branding.
- Payments against Khalti and eSewa sandboxes: success, user-cancel, tampered return params, duplicate callback, amount mismatch.
- Cron reminders with a fake clock.
- Regression: existing card URLs, guest edit links, VCF, Google Contacts save.

## 11. Open questions (owner)

1. ~~Merchant accounts~~ — **Answered: not yet.** Phase 1 ships with manual pay-and-confirm (§7.7 Stage A); Khalti/eSewa online checkout is Stage B.
2. ~~Prices and Free limits~~ — **Answered: confirmed as in §7.6** (Pro Rs 299/mo-equivalent, Rs 2,499/yr; Free = 1 card, 6 core templates, PNG export, branding shown; existing cards grandfathered).
3. ~~Visual direction~~ — **Answered: Aurora Glass** (§7.1).

No open questions remain.

**Calls made by the designer (check while reading):** guest drafts use the editor's existing `localStorage` draft; receipts are emailed HTML with a printable view; reminders use an hPanel cron hitting a CLI-only script; Free's 6 core templates are the 6 most used by existing published cards; old editor kept behind `?classic=1` for one release.

## 12. Left to the builder

- Component structure and file split inside the new editor JS.
- Exact token values once the visual direction is chosen.
- Choice between accordion vs tabs for editor sections on desktop.
- Exact upsell sheet copy (within the tone rules above).
- Which 6 templates are "core" for Free (choose the 6 most used by existing published cards).

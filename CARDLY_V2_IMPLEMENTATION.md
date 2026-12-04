# Cardly 2.0: Multi-Dimensional Cards & Smart Contact Integration

**Tagline:** *One Identity. Multiple Dimensions. Seamless Connections.*

This document details the architecture, database schema, API specifications, Google People API setup, native bridge contracts, security model, testing methodology, known platform limitations, deployment workflow, rollback procedures, and release notes for **Cardly 2.0** (`https://cardly.briefnepal.com`).

---

## 1. Architectural Overview & Design Decisions

### 1.1 Technology Stack & Zero-Build Philosophy
Cardly 2.0 preserves the existing shared-hosting-native stack of `apps-briefnepal` (Toolzy / Cardly):
- **Backend:** Plain PHP 8 (`strict_types=1`), PDO MySQL/MariaDB with prepared statements, GD image rendering, OpenSSL `AES-256-GCM` token encryption, and automatic file-based fallback (`uploads/cardly/`) when running without MySQL.
- **Frontend:** Modular vanilla ES6+ JavaScript (`defer` loaded, zero npm runtime dependencies, zero build step) and token-driven CSS custom properties (`style.css`, `cardly.css`, `cardly-dimensions.css`, `cardly-contact.css`) with CSS Container Queries (`container-type: inline-size` / `cqw` units) for proportional multi-dimensional scaling.
- **Backward Compatibility:** Every existing v1 card in `cardly_cards` and `uploads/cardly/cards/*.json` continues working at its original URL (`/<slug>`), retaining its hashed guest edit token (`?k=...`), user ownership (`user_id`), privacy switches (`shared`, `discoverable`), anti-scraper base64 contact masking, Open Graph share image (`cardly_og.php`), and JSON-LD `ProfilePage` / `Person` schema. Legacy `tagline` strings (e.g., `"Founder @BriefNepal | Architect"`) automatically hydrate `designation` and `company` on read via `cardly_enrich_profile()`.

### 1.2 Single Source of Truth vs. Separate Layout Storage
To satisfy multi-dimensional rendering without duplicating profiles:
1. **Shared Profile Data (`cardly_cards.data`):** Stores identity data once (`name`, `designation`, `company`, `tagline`, `about`, `photo`, `logo`, `cover`, `portfolio`, `contact` including secondary phone `phone2`, `socials`, `skills`, `links`, `gallery`, `sections`, `shared`, `discoverable`, plus dynamic account `verified` status). Updating any profile field immediately updates all 6 card dimensions, exports, VCF, and Google Contacts payloads.
2. **Separate Layout Configuration (`cardly_card_layouts` + `uploads/cardly/layouts/<slug>.json`):** Stores `default_dim`, `theme_preset` (`glassmorphism`, `minimal`, `corporate`, `luxury`, `modern`), `global_style` (font family, surface contrast, custom solid/gradient/image background, accent/text color overrides, border style, corner radius, spacing scale, avatar shape), per-dimension block ordering, alignments, avatar/logo placement, drag offsets, and unpublished auto-saved editor drafts (`draft_json`).

---

## 2. Cardly Dimensions Specification

Each dimension uses a dedicated structural composition rather than stretching or scaling a single card:

| Dimension ID | Format | Aspect Ratio | Native Export Resolution | Optimized Composition |
|---|---|---|---|---|
| `classic_16_10` | Classic Business Card | `16:10` | `1600 × 1000` | Executive two-column split: identity/contact/socials on the left, framed QR & brand stamp on the right |
| `square_1_1` | Square | `1:1` | `1080 × 1080` | Editorial header + modular 2-column Bento bottom bar pairing socials/contact with QR |
| `portrait_4_5` | Portrait | `4:5` | `1080 × 1350` | Social-feed vertical composition (LinkedIn/Instagram 4:5) with CTA button, skill chips, and QR dock |
| `mobile_9_16` | Full-screen Mobile | `9:16` | `1080 × 1920` | Immersive mobile vertical experience + Story-ready canvas |
| `landscape_16_9` | Landscape | `16:9` | `1920 × 1080` | Widescreen 3-zone Bento layout for presentations, desktop showcases, and video backgrounds |
| `dual_16_10` | Dual-sided 3D Card | `16:10` | `1600 × 1000` (Front & Back) | Interactive 3D card: minimal identity/logo/branding on **Front**, contact/links/socials/QR on **Back** |

### Dual-Sided 3D Accessibility & Motion
- **3D Perspective Flip:** Hardware-accelerated `rotateY(180deg)` with `backface-visibility: hidden`.
- **Multi-Modal Input:** Visible **Flip to Back / Front** button, horizontal touch swipe gesture (`pointerdown`/`pointerup`), and keyboard (`Enter`, `Space`, `ArrowLeft`, `ArrowRight`).
- **Focus Hygiene:** Non-visible face receives `inert` and `aria-hidden="true"` so keyboard `Tab` order and screen readers never focus hidden backface links.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables 3D rotation and switches cleanly between faces with `0s` transition.

---

## 3. Database Schema & Migrations

Cardly 2.0 introduces 6 additive tables (`database/migrations/002_cardly_v2.sql`), also provisioned automatically at runtime by `cardly_db()` when MySQL is connected:

1. `cardly_card_layouts` — Per-card theme, global style tokens, 6 dimension compositions, and `draft_json`.
2. `cardly_contacts` — Authenticated internal contact book referencing live `card_slug` with `UNIQUE (user_id, card_slug)`, `is_favorite`, `private_notes`, and `met_context`.
3. `cardly_contact_groups` — User-defined color-coded contact groups (`UNIQUE (user_id, name)`).
4. `cardly_contact_group_members` — Many-to-many contact-to-group join table.
5. `cardly_exchanges` — Mutual digital business card exchange inbox/outbox (`pending`, `accepted`, `declined`).
6. `cardly_google_tokens` — `AES-256-GCM` encrypted OAuth 2.0 tokens for Google People API (`session_key`, `access_token_enc`, `refresh_token_enc`, `scope`, `expires_at`, `saved_slugs_json`).
7. `cardly_analytics_events` — Aggregated daily non-PII counters (`UNIQUE (card_slug, event_type, event_sub, event_date)`).

---

## 4. Smart Save to Contacts & Google People API Setup

### 4.1 Platform-Aware Routing (`assets/js/cardly-smart-save.js`)
- **Native App Wrappers (`window.CardlyNative`, iOS `WKWebView`, Android `JavascriptInterface`, Capacitor):** Invokes native contact creation (`CNContactStore` / `ContactsContract.Intents.Insert`), handles permission denial gracefully, and records `save_confirmed:native_bridge` only when confirmed by the bridge.
- **iOS Safari:** Serves RFC 2426 vCard 3.0 with `Content-Type: text/vcard; charset=utf-8` and `Content-Disposition: inline`, opening Apple's native Contacts preview sheet in one tap (with `.vcf` download fallback for restricted in-app WebViews).
- **Android Chrome:** Prioritizes **Save to Google Contacts** (which syncs directly to the Android Contacts app with API confirmation) alongside **Save to Phone Contacts** (`Content-Type: text/x-vcard; charset=utf-8`, `inline`).
- **Desktop Browsers:** Displays **Save to Google Contacts**, **Save to Cardly Contacts**, **Exchange Card**, and **Download Contact File (`.vcf`)** (never falsely claiming phone-only capabilities on desktop).

### 4.2 Google People API Configuration Instructions
1. Open [Google Cloud Console](https://console.cloud.google.com/apis/library) and enable the **Google People API**.
2. Navigate to **APIs & Services → OAuth consent screen** and add the scope `https://www.googleapis.com/auth/contacts`.
3. Navigate to **APIs & Services → Credentials** and edit your **Web application** OAuth 2.0 Client (or create a dedicated one):
   - Add Authorized Redirect URI:
     ```
     https://cardly.briefnepal.com/api/google-contacts.php
     ```
4. Add credentials to `/public_html/apps/config.local.php` on the server:
   ```php
   // Reuses GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET automatically if set,
   // or use dedicated People API OAuth client credentials:
   define('GOOGLE_CONTACTS_CLIENT_ID', 'your-client-id.apps.googleusercontent.com');
   define('GOOGLE_CONTACTS_CLIENT_SECRET', 'GOCSPX-your-client-secret');
   ```
   *(Note: Cardly never assumes Google Sign-In grants contact permissions. It requests `https://www.googleapis.com/auth/contacts` with `include_granted_scopes=false` only when a user explicitly clicks "Save to Google Contacts".)*

### 4.3 Optional Native Mobile Bridge Contract
If embedding Cardly inside an iOS or Android native shell:
- **Universal Bridge:** Expose `window.CardlyNative.saveContact(cardObj) -> Promise<{ ok: boolean, confirmed?: boolean, error?: string }>`.
- **iOS WKWebView:** Register `WKScriptMessageHandler` named `cardlyContacts` calling `CNContactStore().requestAccess(for: .contacts)` and `CNSaveRequest` / `CNContactViewController`.
- **Android WebView:** Register `@JavascriptInterface` object `AndroidCardly` with `boolean insertContact(String json)` launching `Intent(ContactsContract.Intents.Insert.ACTION)` with `ContactsContract.Contacts.CONTENT_TYPE`.

---

## 5. API Documentation

All mutating `POST` endpoints require a valid `csrf_token` (returning HTTP `403` on failure) and enforce per-session + per-IP rate limiting.

### `api/cardly.php`
- `GET ?action=vcf&slug=<slug>[&inline=1][&mime=xvcard][&k=<token>]` — Serves RFC 2426 vCard 3.0 (`N`, `FN`, `ORG`, `TITLE`, primary & secondary `TEL`, WhatsApp, `EMAIL`, `URL`, `Portfolio`, `ADR`, `X-SOCIALPROFILE`, base64 `PHOTO`, `NOTE`).
- `POST action=create` — Creates a new card (`name`, `username`, `template`).
- `POST action=save` — Publishes shared profile `card` JSON + optional `layout` JSON; regenerates OG image (or deletes OG image if private).
- `POST action=save_layout` — Updates `cardly_card_layouts` without altering profile data.
- `POST action=save_draft` / `POST action=discard_draft` — Auto-saves or discards unpublished editor drafts.
- `POST action=reset_layout` — Resets a single `dimension` or all dimensions to optimized defaults.
- `POST action=upload` — Uploads & resizes `photo` (640px), `logo` (512px alpha-preserved), `cover` (1600px), or `gallery` (1600px).
- `POST action=card_analytics` — Returns 30-day structured non-PII metrics for card owner.
- `POST action=delete_card` — Deletes card, layouts, analytics, and media folder.

### `api/google-contacts.php`
- `GET ?action=auth&slug=<slug>&mode=popup|redirect` — Starts OAuth 2.0 flow with `https://www.googleapis.com/auth/contacts`.
- `GET ?code=...&state=...` — OAuth 2.0 callback; stores `AES-256-GCM` encrypted token and notifies opener via COOP-safe `BroadcastChannel` + `localStorage` event (or redirects on mobile).
- `POST action=status` — Checks whether Google Contacts is enabled and authorized in the current session.
- `POST action=save` — Checks duplicates via `people:searchContacts`, creates contact via `people:createContact`, uploads photo via `updateContactPhoto`, handles `401`/`403` revocation, and logs `save_confirmed:google_contacts`.
- `POST action=disconnect` — Clears stored OAuth token.

### `api/cardly-contacts.php` (Authenticated)
- `POST action=list` — Batched Contacts Dashboard payload (contacts, groups, duplicate flags, incoming/sent exchanges).
- `POST action=save` — Saves a public Cardly profile (`slug`, `notes`, `metContext`, `groupIds`).
- `POST action=toggle_favorite` / `POST action=update_notes` / `POST action=delete` / `POST action=merge_duplicate`.
- `POST action=create_group` / `POST action=delete_group`.
- `POST action=exchange_send` / `POST action=exchange_respond` (`accepted` | `declined`).
- `GET ?action=export&format=vcf|csv&csrf_token=...` — Exports live public contacts while omitting private/deleted profile data.

### `api/track.php`
- `GET/POST ?p=<path>&cs=<slug>&ct=<event_type>&csub=<sub_type>` — Privacy-first analytics beacon. Rejects client spoofing of `save_confirmed:google_contacts` and `save_confirmed:cardly_contacts`.

---

## 6. Security Review

1. **Authorization & IDOR Prevention:** Every card edit/layout/draft/analytics action verifies account ownership (`cardly_user_owns`) or `hash_equals` edit token (`cardly_verify_token`). Every Contacts/Groups/Exchanges SQL query scopes `WHERE user_id = ?`.
2. **Live Privacy Enforcement:** Private cards return HTTP `404` with `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`, unlink cached OG images, and dynamically mask profile data inside other users' saved Cardly Contacts lists and CSV/VCF exports.
3. **XSS & Input Sanitization:** URL inputs strictly enforce `http`/`https` schemes (blocking `javascript:`, `data:`, `vbscript:`); all HTML rendering escapes via `e()`/`eattr()`/`esc()`.
4. **Anti-Scraping:** Phone numbers, secondary phones, emails, and WhatsApp links remain base64-encoded in SSR HTML and JSON boot payloads (`contactB64` / `data-cx-to`), absent from JSON-LD and page source.
5. **Token Security:** Google OAuth tokens are encrypted at rest with `AES-256-GCM` keyed via `hash_hkdf('sha256', APP_SECRET)` and never sent to client JS.
6. **Service Worker Hardening:** `sw.js` (`toolzy-cardly-v3`) skips private routes (`/dashboard`, `/contacts`, `/*/edit`, `/*/contact`) and responses carrying `Cache-Control: private` or `no-store`.

---

## 7. Known Platform Limitations

1. **Standard Browser Address Book Restrictions:** Web browsers do not permit silent background writes into iOS or Android native device address books without user confirmation. Cardly uses inline vCard preview on iOS Safari, Google People API cloud sync + vCard intent on Android, and `.vcf` file download on desktop, never claiming a `.vcf` download is a confirmed save.
2. **In-App Social WebViews (Instagram / Facebook / LinkedIn):** Embedded in-app browsers sometimes block `Content-Disposition: inline` vCard previews or OAuth popups. Cardly detects mobile/in-app user agents, switches Google OAuth to full-page redirect mode, and provides a direct `.vcf` download link fallback.
3. **Physical Device Testing Distinction:** Automated Playwright tests validate Chromium, WebKit (iOS Safari engine), and Firefox rendering, touch viewports, HTTP MIME headers, and OAuth/API state machines; final OS-level Contacts sheet handoff on physical iPhone/Android hardware is governed by the host OS Contacts app.

---

## 8. Deployment & Rollback Instructions

### Deployment
1. Push to `main` triggers `.github/workflows/deploy.yml`, syncing application files strictly into `./apps/` (`public_html/apps`) on Hostinger while preserving `config.local.php` and `/uploads/**`.
2. Database tables (`cardly_card_layouts`, `cardly_contacts`, `cardly_contact_groups`, `cardly_contact_group_members`, `cardly_exchanges`, `cardly_google_tokens`, `cardly_analytics_events`) are created automatically and idempotently on first request by `cardly_db()`, or can be applied manually via phpMyAdmin using `database/migrations/002_cardly_v2.sql`.
3. Optional: Configure `GOOGLE_CONTACTS_CLIENT_ID` and `GOOGLE_CONTACTS_CLIENT_SECRET` in `public_html/apps/config.local.php` once Google People API is enabled in Google Cloud Console.

### Rollback
1. **Code Rollback:** `git revert <commit-sha>` and push to `main` to redeploy the previous commit cleanly.
2. **Database Rollback (Optional):** All Cardly 2.0 tables are strictly additive; `cardly_cards` and `cardly_users` remain backward-compatible with v1. To drop only v2 tables if needed, run `database/migrations/002_cardly_v2_rollback.sql`.

---

## 9. Release Notes — Cardly 2.0.0

- **New — Cardly Dimensions:** Display any Cardly profile across 6 purpose-built aspect ratios (`Classic 16:10`, `Square 1:1`, `Portrait 4:5`, `Full-screen Mobile 9:16`, `Landscape 16:9`, and `Dual-sided 3D 16:10`) powered by a single shared profile source of truth.
- **New — Dual-Sided 3D Business Card:** Interactive Front & Back business card with smooth 3D flip, touch swipe, keyboard navigation, `inert` backface focus management, and `prefers-reduced-motion` support.
- **New — Multi-Dimensional Studio Editor:** Visual dimension selector, 5 architectural themes (`Glassmorphism`, `Minimal`, `Corporate`, `Luxury`, `Modern Bento`), custom colors/gradients/fonts/borders/spacing, avatar & company logo placement, drag-and-drop + keyboard block positioning, mobile/desktop preview modes, and automatic local + server draft saving.
- **New — Smart Save to Contacts & Google People API:** Platform-aware contact saving supporting Apple Contacts inline vCard, Android vCard, Google Contacts (`people:createContact` with AES-256-GCM encrypted tokens, photo sync & duplicate prevention), Cardly Contacts, and native app bridges.
- **New — Cardly Contacts Dashboard (`/contacts`):** Save Cardly profiles, search & filter, organize with custom groups, write private notes, favorite contacts, merge duplicates, export `.vcf`/`.csv` with live privacy enforcement, and exchange digital business cards.
- **New — Multi-Dimension HD Exports:** Export any dimension in exact-resolution `PNG`, `JPEG`, clickable print-ready `PDF` (including 2-page Front & Back PDF), and standalone vector `SVG` with scannable `?src=qr` QR codes.
- **New — Privacy-First Analytics:** Track impressions, dimension views, QR scans, save attempts vs. confirmed saves, VCF downloads, link clicks, exports, and shares with zero visitor PII stored.


---

## 13. v2.1 Complete Design System, 12-Template & 300-DPI Export Overhaul

### Root Causes Identified & Resolved
1. **Rigid Aspect-Ratio Whitespace & Portrait Export Gaps:** Fixed `justify-content: space-between` voids and `.cd-frame--fluid` rigid `min-height` rules on sparse cards, and replaced top/bottom pinned Canvas blocks in `assets/js/cardly-export.js` with a two-pass adaptive height measurement & cohesive card stack composer.
2. **Box-Sizing & Overflow Clipping:** Added self-contained `box-sizing: border-box` and `justify-content: safe center` across `.cd-card` containers so QR docks and top avatars never clip at narrow or dense sizes, with zero horizontal overflow verified from `320px` to `1920px`.
3. **Three-Layer Centralized Design Tokens (`assets/css/cardly-dimensions.css`):** Structured Primitive (`--cd-prim-*`), Semantic (`--cd-bg`, `--cd-surface`, `--cd-text`, `--cd-border`, WCAG `>= 4.6:1` `--cd-a1-ink`), and Component (`--cd-av-size`, `--cd-qr-size`, `--cd-pad`, `--cd-gap`) tokens supporting Light and Dark modes.
4. **12 Genuinely Distinct Template Archetypes (`includes/cardly.php`, `assets/js/cardly-dimensions.js`):** Introduced `executive`, `minimal`, `luxury`, `glass`, `creator`, `developer`, `corporate`, `classic`, `bento`, `gradient`, `monochrome`, and `editorial` with distinct header chrome, grid geometry, avatar framing, typography pairings, and surfaces while preserving 100% backward compatibility with all legacy template keys and saved user layout overrides.
5. **Print-Ready 300 DPI & Custom-Dimension Export Engine (`assets/js/cardly-export.js`):** Added ISO `85 × 55 mm` (`1004 × 650 px @ 300 DPI`, PDF `MediaBox [0 0 240.96 156.00]`), `Custom W × H px` exports, live high-DPI modal previews, ISO 4-module quiet-zone QR validation, Canvas `Path2D` + SVG vector social/contact icons (including **TikTok**), removal of interactive-looking CTA buttons on static exports, NFC `?src=nfc` attribution readiness, and subtle `Powered by Cardly` (`Your identity. One card. Infinite connections.`) branding with `hideBranding` white-label support.

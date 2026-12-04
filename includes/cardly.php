<?php
/**
 * Cardly — digital business card engine (shared helpers).
 *
 * Storage: MySQL (table `cardly_cards`) is the source of truth when a database
 * is configured; each card is one row with an indexed metadata head + a JSON
 * `data` blob. When no DB is available the engine transparently falls back to
 * one JSON file per card under uploads/cardly/cards/ (protected from direct web
 * access) — so the app never white-screens before MySQL is provisioned, and DB
 * writes are also mirrored to a file as a hot backup. Uploaded media always
 * lives on disk under uploads/cardly/media/<slug>/ (publicly served).
 *
 * No accounts — each card carries a hashed edit token; the raw token is shown
 * to the creator once.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/functions.php';
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/cardly_og.php';
require_once __DIR__ . '/cardly_dimensions.php';

/** DDL for the Cardly cards table (created on demand when a DB is connected). */
const CARDLY_TABLE_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_cards (
  slug       VARCHAR(30)  NOT NULL,
  user_id    INT UNSIGNED NULL,
  token_hash CHAR(64)     NOT NULL,
  published  TINYINT(1)   NOT NULL DEFAULT 0,
  name       VARCHAR(120) NOT NULL DEFAULT '',
  template   VARCHAR(32)  NOT NULL DEFAULT 'default',
  data       LONGTEXT     NOT NULL,
  created_at DATETIME     NOT NULL,
  updated_at DATETIME     NOT NULL,
  PRIMARY KEY (slug),
  KEY idx_published (published),
  KEY idx_updated (updated_at),
  KEY idx_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

/** DDL for the Cardly user accounts table. */
const CARDLY_USERS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  password_hash  VARCHAR(255) NULL,
  google_id      VARCHAR(64)  NULL,
  email_verified TINYINT(1)   NOT NULL DEFAULT 0,
  verify_hash    CHAR(64)     NULL,
  verify_expires DATETIME     NULL,
  reset_hash     CHAR(64)     NULL,
  reset_expires  DATETIME     NULL,
  created_at     DATETIME     NOT NULL,
  last_login     DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_email (email),
  UNIQUE KEY uniq_google (google_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

/** DDL for Cardly 2.0 Contacts, Groups, Exchanges, OAuth Tokens & Analytics. */
const CARDLY_CONTACTS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_contacts (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  card_slug     VARCHAR(30)  NOT NULL,
  is_favorite   TINYINT(1)   NOT NULL DEFAULT 0,
  private_notes TEXT         NULL,
  met_context   VARCHAR(160) NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_user_card (user_id, card_slug),
  KEY idx_user_created (user_id, created_at),
  KEY idx_user_fav (user_id, is_favorite),
  KEY idx_card_slug (card_slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_CONTACT_GROUPS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_contact_groups (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  name       VARCHAR(60)  NOT NULL,
  color      VARCHAR(16)  NOT NULL DEFAULT '#2563eb',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_user_group (user_id, name),
  KEY idx_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_CONTACT_GROUP_MEMBERS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_contact_group_members (
  contact_id INT UNSIGNED NOT NULL,
  group_id   INT UNSIGNED NOT NULL,
  PRIMARY KEY (contact_id, group_id),
  KEY idx_group (group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_EXCHANGES_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_exchanges (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sender_user_id      INT UNSIGNED NOT NULL,
  sender_card_slug    VARCHAR(30)  NOT NULL,
  recipient_user_id   INT UNSIGNED NOT NULL,
  recipient_card_slug VARCHAR(30)  NOT NULL,
  message             VARCHAR(280) NULL,
  status              ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_recipient (recipient_user_id, status, created_at),
  KEY idx_sender (sender_user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_GOOGLE_TOKENS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_google_tokens (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           INT UNSIGNED NULL,
  session_key       CHAR(64)     NOT NULL,
  account_hash      CHAR(64)     NULL,
  access_token_enc  TEXT         NOT NULL,
  refresh_token_enc TEXT         NULL,
  scope             VARCHAR(255) NOT NULL,
  expires_at        DATETIME     NOT NULL,
  saved_slugs_json  TEXT         NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_session (session_key),
  KEY idx_user (user_id),
  KEY idx_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_ANALYTICS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_analytics_events (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  card_slug  VARCHAR(30)     NOT NULL,
  event_type VARCHAR(32)     NOT NULL,
  event_sub  VARCHAR(48)     NOT NULL DEFAULT '',
  event_date DATE            NOT NULL,
  hits       INT UNSIGNED    NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_daily_metric (card_slug, event_type, event_sub, event_date),
  KEY idx_slug_date (card_slug, event_date),
  KEY idx_date_type (event_date, event_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_SUBSCRIPTIONS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_subscriptions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  plan        VARCHAR(16)  NOT NULL,
  status      VARCHAR(16)  NOT NULL,
  starts_at   DATETIME     NOT NULL,
  expires_at  DATETIME     NOT NULL,
  source      VARCHAR(16)  NOT NULL,
  note        VARCHAR(255) NULL,
  request_id  INT UNSIGNED NULL,
  reminders   VARCHAR(32)  NOT NULL DEFAULT '',
  created_at  DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_user (user_id),
  KEY idx_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_PAYMENT_REQUESTS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_payment_requests (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  plan          VARCHAR(16)  NOT NULL,
  period_months TINYINT UNSIGNED NOT NULL,
  amount_paisa  INT UNSIGNED NOT NULL,
  method        VARCHAR(16)  NOT NULL,
  txn_ref       VARCHAR(80)  NOT NULL,
  phone         VARCHAR(40)  NOT NULL DEFAULT '',
  proof_path    VARCHAR(190) NULL,
  status        VARCHAR(16)  NOT NULL,
  admin_note    VARCHAR(255) NULL,
  duplicate_of  INT UNSIGNED NULL,
  created_at    DATETIME     NOT NULL,
  reviewed_at   DATETIME     NULL,
  PRIMARY KEY (id),
  KEY idx_user_status (user_id, status),
  KEY idx_txn (txn_ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

const CARDLY_SETTINGS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_settings (
  k VARCHAR(64) NOT NULL,
  v TEXT        NOT NULL,
  PRIMARY KEY (k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;


/**
 * Curated Cardly Design System Templates.
 * Includes the 12 flagship distinct architectural templates plus legacy aliases
 * so every pre-existing card preserves its exact saved key and palette.
 */
function cardly_templates(): array
{
    return [
        // 12 Flagship Distinct Architectural Templates
        'executive'    => ['name' => 'Executive',    'accent' => ['#1e40af', '#3b82f6'], 'archetype' => 'executive',  'surface' => 'dark',  'desc' => 'Authoritative split spine & structured executive directory'],
        'minimal'      => ['name' => 'Minimal',      'accent' => ['#0f172a', '#475569'], 'archetype' => 'minimal',    'surface' => 'light', 'desc' => 'Clean Swiss typography & generous balanced spacing'],
        'luxury'       => ['name' => 'Luxury',       'accent' => ['#d4af37', '#f3e5ab'], 'archetype' => 'luxury',     'surface' => 'dark',  'desc' => 'Obsidian & champagne gold filigree crest'],
        'glass'        => ['name' => 'Glass',        'accent' => ['#2563eb', '#7c3aed'], 'archetype' => 'glass',      'surface' => 'dark',  'desc' => 'Translucent frosted layers over ambient light'],
        'creator'      => ['name' => 'Creator',      'accent' => ['#f59e0b', '#ef4444'], 'archetype' => 'creator',    'surface' => 'dark',  'desc' => 'Social-first hero stage & spotlight links'],
        'developer'    => ['name' => 'Developer',    'accent' => ['#6366f1', '#22d3ee'], 'archetype' => 'developer',  'surface' => 'dark',  'desc' => 'Terminal chrome, monospace metadata & syntax chips'],
        'corporate'    => ['name' => 'Corporate',    'accent' => ['#0071e3', '#0284c7'], 'archetype' => 'corporate',  'surface' => 'light', 'desc' => 'Enterprise credential band & clean directory'],
        'classic'      => ['name' => 'Classic',      'accent' => ['#1e293b', '#334155'], 'archetype' => 'classic',    'surface' => 'light', 'desc' => 'Traditional engraved stationery calling card'],
        'bento'        => ['name' => 'Bento',        'accent' => ['#4f46e5', '#9333ea'], 'archetype' => 'bento',      'surface' => 'dark',  'desc' => 'Modular grid-based information tiles'],
        'gradient'     => ['name' => 'Gradient',     'accent' => ['#ec4899', '#6366f1'], 'archetype' => 'gradient',   'surface' => 'dark',  'desc' => 'Contemporary multi-stop mesh vibrancy'],
        'monochrome'   => ['name' => 'Monochrome',   'accent' => ['#18181b', '#71717a'], 'archetype' => 'monochrome', 'surface' => 'dark',  'desc' => 'Stark architectural black-and-white contrast'],
        'editorial'    => ['name' => 'Editorial',    'accent' => ['#be123c', '#fb7185'], 'archetype' => 'editorial',  'surface' => 'light', 'desc' => 'Magazine masthead serif & fine hairline rules'],

        // Legacy Template Keys (100% Backward-Compatible)
        'business'     => ['name' => 'Business',        'accent' => ['#0071e3', '#1e3a8a'], 'archetype' => 'corporate',  'surface' => 'dark',  'legacy' => true],
        'freelancer'   => ['name' => 'Freelancer',      'accent' => ['#10b981', '#06b6d4'], 'archetype' => 'minimal',    'surface' => 'dark',  'legacy' => true],
        'student'      => ['name' => 'Student',         'accent' => ['#06b6d4', '#3b82f6'], 'archetype' => 'glass',      'surface' => 'dark',  'legacy' => true],
        'music'        => ['name' => 'Music Artist',    'accent' => ['#ec4899', '#8b5cf6'], 'archetype' => 'creator',    'surface' => 'dark',  'legacy' => true],
        'photographer' => ['name' => 'Photographer',    'accent' => ['#0f172a', '#475569'], 'archetype' => 'editorial',  'surface' => 'dark',  'legacy' => true],
        'gym'          => ['name' => 'Gym Trainer',     'accent' => ['#ef4444', '#f59e0b'], 'archetype' => 'creator',    'surface' => 'dark',  'legacy' => true],
        'startup'      => ['name' => 'Startup Founder', 'accent' => ['#7c3aed', '#2997ff'], 'archetype' => 'bento',      'surface' => 'dark',  'legacy' => true],
        'doctor'       => ['name' => 'Doctor',          'accent' => ['#06b6d4', '#10b981'], 'archetype' => 'executive',  'surface' => 'light', 'legacy' => true],
        'realestate'   => ['name' => 'Real Estate',     'accent' => ['#0ea5e9', '#0369a1'], 'archetype' => 'executive',  'surface' => 'dark',  'legacy' => true],
        'wedding'      => ['name' => 'Wedding',         'accent' => ['#f472b6', '#c084fc'], 'archetype' => 'luxury',     'surface' => 'dark',  'legacy' => true],
        'event'        => ['name' => 'Event',           'accent' => ['#8b5cf6', '#ec4899'], 'archetype' => 'gradient',   'surface' => 'dark',  'legacy' => true],
        'default'      => ['name' => 'Glass Classic',   'accent' => ['#0071e3', '#7c3aed'], 'archetype' => 'glass',      'surface' => 'dark',  'legacy' => true],
    ];
}

function cardly_template(string $key): array
{
    $t = cardly_templates();
    return $t[$key] ?? $t['default'];
}

/** Slugs that can't be used as usernames. */
function cardly_reserved(): array
{
    return ['new', 'edit', 'api', 'assets', 'admin', 'login', 'logout', 'card',
        'cards', 'vcf', 'qr', 'about', 'contact', 'contacts', 'exchanges',
        'google-contacts', 'export', 'dimensions', 'privacy', 'terms', 'help',
        'templates', 'pricing', 'app', 'apps', 'www', 'cardly',
        'signup', 'signin', 'register', 'dashboard', 'verify', 'forgot',
        'reset', 'account', 'accounts', 'settings', 'me', 'profile',
        'discover', 'people', 'directory', 'explore', 'blog', 'upgrade', 'billing', 'pro'];
}

function cardly_slug_valid(string $slug): bool
{
    return (bool) preg_match('/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/', $slug)
        && !in_array($slug, cardly_reserved(), true);
}

/**
 * Generate a short, unguessable, unused card slug (the default public link).
 * Uses an unambiguous alphabet (no 0/o/1/l) so links are easy to read aloud.
 */
function cardly_random_slug(int $len = 7): string
{
    $alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
    $max = strlen($alphabet) - 1;
    for ($try = 0; $try < 25; $try++) {
        $s = '';
        for ($i = 0; $i < $len; $i++) {
            $s .= $alphabet[random_int(0, $max)];
        }
        if (cardly_slug_valid($s) && !cardly_exists($s)) {
            return $s;
        }
    }
    return 'c' . bin2hex(random_bytes(5)); // fallback (astronomically unlikely)
}

/**
 * Build a card slug that keeps the chosen name visible but appends a short
 * random suffix so links are unique and unguessable — e.g. "shushant-a4f9".
 */
function cardly_slug_from(string $base): string
{
    $base = strtolower($base);
    $base = preg_replace('/[^a-z0-9]+/', '-', $base);
    $base = trim((string) $base, '-');
    $base = substr($base, 0, 22);
    $base = trim($base, '-');
    if ($base === '' || in_array($base, cardly_reserved(), true)) {
        $base = 'card';
    }
    $alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
    $max = strlen($alphabet) - 1;
    for ($try = 0; $try < 30; $try++) {
        $suffix = '';
        for ($i = 0; $i < 4; $i++) {
            $suffix .= $alphabet[random_int(0, $max)];
        }
        $slug = $base . '-' . $suffix;
        if (cardly_slug_valid($slug) && !cardly_exists($slug)) {
            return $slug;
        }
    }
    return $base . '-' . bin2hex(random_bytes(3));
}

/** Ensure storage dirs exist and are protected. */
function cardly_ensure_dirs(): void
{
    $data = UPLOADS_PATH . '/cardly/cards';
    $media = UPLOADS_PATH . '/cardly/media';
    foreach ([$data, $media] as $d) {
        if (!is_dir($d)) {
            @mkdir($d, 0775, true);
        }
    }
    // Deny direct web access to the raw card JSON.
    $ht = $data . '/.htaccess';
    if (!is_file($ht)) {
        @file_put_contents($ht, "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
}

/* ============================ storage: MySQL ============================= */

/**
 * Return a connected Database whose cardly_cards table is ready, or null when
 * no DB is configured (so callers transparently fall back to file storage).
 * The table is created on demand once per request.
 */
function cardly_db(): ?Database
{
    static $ready = null;
    $db = Database::getInstance();
    if (!$db->isConnected()) {
        return null;
    }
    if ($ready === null) {
        try {
            // DDL runs unprepared (exec) — some MySQL builds reject CREATE/ALTER
            // through the prepared-statement protocol.
            $pdo = $db->pdo();
            $pdo->exec(CARDLY_TABLE_SQL);
            $pdo->exec(CARDLY_USERS_SQL);
            $pdo->exec(CARDLY_LAYOUTS_SQL);
            $pdo->exec(CARDLY_CONTACTS_SQL);
            $pdo->exec(CARDLY_CONTACT_GROUPS_SQL);
            $pdo->exec(CARDLY_CONTACT_GROUP_MEMBERS_SQL);
            $pdo->exec(CARDLY_EXCHANGES_SQL);
            $pdo->exec(CARDLY_GOOGLE_TOKENS_SQL);
            $pdo->exec(CARDLY_ANALYTICS_SQL);
            $pdo->exec(CARDLY_SUBSCRIPTIONS_SQL);
            $pdo->exec(CARDLY_PAYMENT_REQUESTS_SQL);
            $pdo->exec(CARDLY_SETTINGS_SQL);
            // Auto-add user_id to a pre-existing cards table (migration).
            try {
                $pdo->query('SELECT user_id FROM cardly_cards LIMIT 1');
            } catch (Throwable $e) {
                $pdo->exec('ALTER TABLE cardly_cards ADD COLUMN user_id INT UNSIGNED NULL AFTER slug, ADD KEY idx_user (user_id)');
            }
            // Auto-add Google sign-in to a pre-existing users table: a google_id
            // column, and password_hash made optional for Google-only accounts.
            try {
                $pdo->query('SELECT google_id FROM cardly_users LIMIT 1');
            } catch (Throwable $e) {
                $pdo->exec('ALTER TABLE cardly_users MODIFY password_hash VARCHAR(255) NULL, ADD COLUMN google_id VARCHAR(64) NULL AFTER password_hash, ADD UNIQUE KEY uniq_google (google_id)');
            }
            $ready = true;
        } catch (Throwable $e) {
            $ready = false;
        }
    }
    return $ready ? $db : null;
}

/**
 * Are user accounts available? Accounts require a database, so before MySQL is
 * configured Cardly runs in its original account-less guest mode.
 */
function cardly_accounts_enabled(): bool
{
    return cardly_db() !== null;
}

/** Normalise an ISO-8601/parseable timestamp to MySQL DATETIME (UTC). */
function cardly_to_dt($iso): string
{
    $ts = (is_string($iso) && $iso !== '') ? strtotime($iso) : false;
    return date('Y-m-d H:i:s', $ts !== false ? $ts : time());
}

/** Insert or update a card row from its data array. */
function cardly_db_upsert(string $slug, array $data): bool
{
    $db = cardly_db();
    if (!$db) {
        return false;
    }
    // Legacy cards (no 'published' key) count as published/taken.
    $published = (array_key_exists('published', $data) && $data['published'] === false) ? 0 : 1;
    $name = mb_substr((string)($data['name'] ?? ''), 0, 120);
    $tpl  = (string)($data['template'] ?? 'default');
    $uid  = isset($data['userId']) && $data['userId'] ? (int) $data['userId'] : null;
    $json = json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }
    try {
        $db->execute(
            'INSERT INTO cardly_cards (slug, user_id, token_hash, published, name, template, data, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               user_id = VALUES(user_id), token_hash = VALUES(token_hash),
               published = VALUES(published), name = VALUES(name),
               template = VALUES(template), data = VALUES(data), updated_at = VALUES(updated_at)',
            [
                $slug,
                $uid,
                (string)($data['tokenHash'] ?? ''),
                $published,
                $name,
                $tpl,
                $json,
                cardly_to_dt($data['createdAt'] ?? null),
                cardly_to_dt($data['updatedAt'] ?? null),
            ]
        );
        return true;
    } catch (Throwable $e) {
        return false;
    }
}

/* ============================ storage: files ============================= */

function cardly_data_path(string $slug): string
{
    return UPLOADS_PATH . '/cardly/cards/' . $slug . '.json';
}

/** Load a card from its JSON file, or null. */
function cardly_load_file(string $slug): ?array
{
    $path = cardly_data_path($slug);
    if (!is_file($path)) {
        return null;
    }
    $json = @file_get_contents($path);
    $data = $json ? json_decode($json, true) : null;
    return is_array($data) ? $data : null;
}

/** Persist a card to its JSON file (mirror / fallback). */
function cardly_save_file(string $slug, array $data): bool
{
    cardly_ensure_dirs();
    return (bool) @file_put_contents(
        cardly_data_path($slug),
        json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
        LOCK_EX
    );
}

/* ========================== storage: public API ========================= */

function cardly_exists(string $slug): bool
{
    if (!cardly_slug_valid($slug)) {
        return false;
    }
    $db = cardly_db();
    if ($db && $db->selectOne('SELECT 1 AS x FROM cardly_cards WHERE slug = ?', [$slug])) {
        return true;
    }
    return is_file(cardly_data_path($slug));
}

/**
 * Load a card's raw data (includes tokenHash) or null. MySQL first; on a miss,
 * the JSON file is used and lazily imported into the DB so later reads hit MySQL.
 */
function cardly_load(string $slug): ?array
{
    if (!cardly_slug_valid($slug)) {
        return null;
    }
    $db = cardly_db();
    if ($db) {
        $row = $db->selectOne('SELECT data FROM cardly_cards WHERE slug = ?', [$slug]);
        if ($row) {
            $data = json_decode((string)$row['data'], true);
            if (is_array($data)) {
                return $data;
            }
        }
    }
    $file = cardly_load_file($slug);
    if ($file && $db) {
        cardly_db_upsert($slug, $file); // lazy migration
    }
    return $file;
}

/** Persist a card — to MySQL (source of truth) and mirrored to a JSON file. */
function cardly_save(string $slug, array $data): bool
{
    $data['slug'] = $slug;
    $data['updatedAt'] = date('c');
    $db = cardly_db();
    $okDb   = $db ? cardly_db_upsert($slug, $data) : false;
    $okFile = cardly_save_file($slug, $data);
    return $db ? ($okDb || $okFile) : $okFile;
}

/** One-time bulk import of every card JSON file into MySQL. Idempotent. */
function cardly_migrate_files_to_db(): array
{
    $db = cardly_db();
    if (!$db) {
        return ['ok' => false, 'error' => 'Database not connected', 'imported' => 0, 'failed' => 0, 'slugs' => []];
    }
    $imported = 0;
    $failed = 0;
    $slugs = [];
    foreach (glob(UPLOADS_PATH . '/cardly/cards/*.json') ?: [] as $f) {
        $slug = basename($f, '.json');
        if (!cardly_slug_valid($slug)) {
            continue;
        }
        $data = json_decode((string)@file_get_contents($f), true);
        if (!is_array($data)) {
            $failed++;
            continue;
        }
        if (cardly_db_upsert($slug, $data)) {
            $imported++;
            $slugs[] = $slug;
        } else {
            $failed++;
        }
    }
    return ['ok' => true, 'imported' => $imported, 'failed' => $failed, 'slugs' => $slugs];
}

/* ============================ card ownership ============================= */

/** Does this user own this card? */
function cardly_user_owns(array $card, int $userId): bool
{
    return $userId > 0 && (int) ($card['userId'] ?? 0) === $userId;
}

/** Assign an unowned card to a user (claim). No-op if already owned. */
function cardly_claim(string $slug, int $userId): bool
{
    if ($userId <= 0) {
        return false;
    }
    $card = cardly_load($slug);
    if (!$card || !empty($card['userId'])) {
        return false;
    }
    $card['userId'] = $userId;
    return cardly_save($slug, $card);
}

/**
 * Copy every card that so far exists only as a JSON file into MySQL, so
 * listings (Discover, sitemap, landing, dashboards) include every card, not
 * just the ones opened since the database was connected. Insert-only: a card
 * already in MySQL is never touched, so newer data is never replaced by an
 * older file. Runs at most once per request and is cheap when nothing is new.
 */
function cardly_import_missing_cards(): void
{
    static $done = false;
    $db = cardly_db();
    if ($done || !$db) {
        return;
    }
    $done = true;
    try {
        $known = array_flip(array_column($db->select('SELECT slug FROM cardly_cards'), 'slug'));
        foreach (glob(UPLOADS_PATH . '/cardly/cards/*.json') ?: [] as $f) {
            $slug = basename($f, '.json');
            if (isset($known[$slug]) || !cardly_slug_valid($slug)) {
                continue;
            }
            $data = json_decode((string) @file_get_contents($f), true);
            if (is_array($data)) {
                cardly_db_upsert($slug, $data);
            }
        }
    } catch (Throwable $e) {
        // Never break a page over the import; the next request retries.
    }
}

/** All cards belonging to a user, newest first (metadata rows). */
function cardly_cards_for_user(int $userId): array
{
    $db = cardly_db();
    if (!$db || $userId <= 0) {
        return [];
    }
    cardly_import_missing_cards();
    $rows = $db->select(
        'SELECT slug, name, template, published, data, updated_at
         FROM cardly_cards WHERE user_id = ? ORDER BY updated_at DESC',
        [$userId]
    );
    foreach ($rows as &$r) {
        $d = json_decode((string) $r['data'], true);
        $r['shared'] = is_array($d) && cardly_is_shared($d);
        unset($r['data']); // card contents stay out of the listing
    }
    unset($r);
    return $rows;
}

/**
 * Published, discoverable cards for the sitemap — so a person's card can be
 * found in search as their internet identity. Cards flagged `discoverable`
 * === false are excluded (opt-out / unlisted). Returns [['slug','updated'],…].
 */
function cardly_published_cards(int $limit = 5000): array
{
    $out = [];
    $db = cardly_db();
    if ($db) {
        cardly_import_missing_cards();
        $rows = $db->select('SELECT slug, data, updated_at FROM cardly_cards WHERE published = 1 ORDER BY updated_at DESC LIMIT ' . (int) $limit);
        foreach ($rows as $r) {
            $d = json_decode((string) $r['data'], true);
            if (is_array($d) && cardly_card_discoverable($d)) {
                $out[] = ['slug' => $r['slug'], 'updated' => $r['updated_at'],
                    'name' => (string) ($d['name'] ?? ''), 'photo' => (string) ($d['photo'] ?? ''),
                    'tagline' => (string) ($d['tagline'] ?? ''), 'template' => (string) ($d['template'] ?? 'default')];
            }
        }
        return $out;
    }
    foreach (glob(UPLOADS_PATH . '/cardly/cards/*.json') ?: [] as $f) {
        $d = json_decode((string) @file_get_contents($f), true);
        if (!is_array($d)) {
            continue;
        }
        if (array_key_exists('published', $d) && $d['published'] === false) {
            continue; // draft
        }
        if (!cardly_card_discoverable($d)) {
            continue;
        }
        $out[] = ['slug' => basename($f, '.json'), 'updated' => $d['updatedAt'] ?? date('c'),
            'name' => (string) ($d['name'] ?? ''), 'photo' => (string) ($d['photo'] ?? ''),
            'tagline' => (string) ($d['tagline'] ?? ''), 'template' => (string) ($d['template'] ?? 'default')];
        if (count($out) >= $limit) {
            break;
        }
    }
    return $out;
}

/**
 * Should a card be listed in search? It must not be opted out AND must be
 * "substantial" — a real name plus at least one piece of real content — so
 * empty/test cards never get indexed as someone's identity.
 */
function cardly_card_discoverable(array $d): bool
{
    if (!cardly_is_shared($d)) {
        return false; // private cards are never listed anywhere
    }
    if (array_key_exists('discoverable', $d) && $d['discoverable'] === false) {
        return false;
    }
    if (trim((string) ($d['name'] ?? '')) === '') {
        return false;
    }
    if (!empty($d['photo']) || trim((string) ($d['about'] ?? '')) !== '' || trim((string) ($d['tagline'] ?? '')) !== '') {
        return true;
    }
    if (!empty(array_filter((array) ($d['socials'] ?? [])))) {
        return true;
    }
    if (!empty($d['links'])) {
        return true;
    }
    $c = $d['contact'] ?? [];
    return !empty($c['email']) || !empty($c['phone']) || !empty($c['website']);
}

/**
 * Has the owner shared this card? A card is private until it is saved AND its
 * "Share my card" switch is on. Cards from before the switch existed (no
 * `shared` key) stay shared so links already handed out keep working.
 */
function cardly_is_shared(array $card): bool
{
    if (array_key_exists('published', $card) && $card['published'] === false) {
        return false;
    }
    return !(array_key_exists('shared', $card) && $card['shared'] === false);
}

/** Permanently delete a card: DB row, layouts, analytics, JSON file, and media folder. */
function cardly_delete(string $slug): bool
{
    if (!cardly_slug_valid($slug)) {
        return false;
    }
    $db = cardly_db();
    if ($db) {
        $db->execute('DELETE FROM cardly_cards WHERE slug = ?', [$slug]);
        $db->execute('DELETE FROM cardly_card_layouts WHERE card_slug = ?', [$slug]);
        $db->execute('DELETE FROM cardly_analytics_events WHERE card_slug = ?', [$slug]);
    }
    @unlink(cardly_data_path($slug));
    @unlink(cardly_layout_path($slug));
    @unlink(cardly_draft_path($slug));
    @unlink(UPLOADS_PATH . '/cardly/analytics/' . $slug . '.json');
    $dir = UPLOADS_PATH . '/cardly/media/' . $slug;
    if (is_dir($dir)) {
        foreach (glob($dir . '/*') ?: [] as $f) {
            @unlink($f);
        }
        @rmdir($dir);
    }
    return true;
}

/** Verify a raw edit token against a stored card. */
function cardly_verify_token(array $card, string $token): bool
{
    return isset($card['tokenHash']) && is_string($token) && $token !== ''
        && hash_equals($card['tokenHash'], hash('sha256', $token . APP_SECRET));
}

function cardly_hash_token(string $token): string
{
    return hash('sha256', $token . APP_SECRET);
}

/**
 * Enrich & normalize a card's shared profile fields so legacy v1 cards and v2
 * cards share one consistent single-source-of-truth contract across all
 * dimensions, exports, and contact integrations.
 */
function cardly_enrich_profile(array $card, string $slug = ''): array
{
    $slug = $slug !== '' ? $slug : (string) ($card['slug'] ?? '');
    if ($slug !== '') {
        $card['slug'] = $slug;
    }
    [$parsedRole, $parsedCompany] = cardly_role_company((string) ($card['tagline'] ?? ''));
    $designation = trim((string) ($card['designation'] ?? ''));
    $company     = trim((string) ($card['company'] ?? ''));
    if ($designation === '' && $parsedRole !== '') {
        $designation = $parsedRole;
    }
    if ($company === '' && $parsedCompany !== '') {
        $company = $parsedCompany;
    }
    // Keep tagline harmonized if owner filled designation/company without legacy tagline.
    if (trim((string) ($card['tagline'] ?? '')) === '' && ($designation !== '' || $company !== '')) {
        $card['tagline'] = $designation !== '' && $company !== ''
            ? ($designation . ' @ ' . $company)
            : ($designation ?: $company);
    }
    $card['designation'] = $designation;
    $card['company']     = $company;
    $card['logo']        = (string) ($card['logo'] ?? '');
    $card['portfolio']   = (string) ($card['portfolio'] ?? '');
    if (!isset($card['contact']) || !is_array($card['contact'])) {
        $card['contact'] = [];
    }
    $card['contact'] = array_merge([
        'phone'    => '',
        'phone2'   => '',
        'email'    => '',
        'whatsapp' => '',
        'website'  => '',
        'address'  => '',
    ], $card['contact']);

    if (!isset($card['socials']) || !is_array($card['socials'])) {
        $card['socials'] = [];
    }
    $card['socials'] = array_merge([
        'linkedin'  => '',
        'instagram' => '',
        'x'         => '',
        'github'    => '',
        'youtube'   => '',
        'tiktok'    => '',
        'facebook'  => '',
        'spotify'   => '',
    ], $card['socials']);

    $card['hideBranding'] = !empty($card['hideBranding']);

    // Compute real account verification status (email_verified === 1) if owned.
    $verified = !empty($card['verified']);
    if (!$verified && !empty($card['userId'])) {
        $db = cardly_db();
        if ($db) {
            try {
                $u = $db->selectOne('SELECT email_verified FROM cardly_users WHERE id = ? LIMIT 1', [(int) $card['userId']]);
                if ($u && (int) ($u['email_verified'] ?? 0) === 1) {
                    $verified = true;
                }
            } catch (Throwable $e) {
            }
        }
    }
    $card['verified']    = $verified;
    $card['memberBadge'] = true;
    $card['cardUrl']     = $slug !== '' ? cardly_link($slug) : '';
    $card['qrUrl']       = $slug !== '' ? (cardly_link($slug) . '?src=qr') : '';
    return $card;
}

/** Strip sensitive fields for public output and normalize profile schema. */
function cardly_public(array $card, string $slug = ''): array
{
    $card = cardly_enrich_profile($card, $slug);
    unset($card['tokenHash'], $card['ownerEmail'], $card['userId']); // never sent to a browser
    return $card;
}

/**
 * Is this username actually taken? A card only "reserves" its username once it
 * has been saved (published). A freshly-created, never-saved draft does NOT
 * hold the username — so abandoned claims stay available to others.
 * Legacy cards (created before drafts existed, i.e. no 'published' key) count
 * as published/taken so they are never overwritten.
 */
function cardly_is_taken(string $slug): bool
{
    $db = cardly_db();
    if ($db) {
        $row = $db->selectOne('SELECT published FROM cardly_cards WHERE slug = ?', [$slug]);
        if ($row) {
            return (int) $row['published'] === 1;
        }
        // Not in DB yet — fall through and also honour any legacy file, so a
        // not-yet-imported published card can never be claimed by someone else.
    }
    $c = cardly_load_file($slug);
    if (!$c) {
        return false;
    }
    return !(array_key_exists('published', $c) && $c['published'] === false);
}

/** A fresh, empty card skeleton. */
function cardly_blank(string $template = 'default'): array
{
    return [
        'template' => $template,
        'published' => false,
        // Private by default: nothing is visible until the owner shares it,
        // and search listing is a separate opt-in on top of that.
        'shared' => false,
        'discoverable' => false,
        'name' => '', 'designation' => '', 'company' => '', 'tagline' => '', 'about' => '',
        'photo' => '', 'cover' => '', 'logo' => '', 'portfolio' => '',
        'contact' => ['phone' => '', 'phone2' => '', 'email' => '', 'whatsapp' => '', 'website' => '', 'address' => ''],
        'socials' => ['linkedin' => '', 'instagram' => '', 'x' => '', 'github' => '', 'youtube' => '', 'tiktok' => '', 'facebook' => '', 'spotify' => ''],
        'hideBranding' => false,
        'skills' => [],
        'links' => [],
        'gallery' => [],
        'sections' => ['about' => true, 'contact' => true, 'socials' => true, 'skills' => true, 'links' => true, 'portfolio' => true, 'gallery' => true, 'map' => true, 'qr' => true],
    ];
}

/** Public media base URL for a card. */
function cardly_media_url(string $slug): string
{
    return url('uploads/cardly/media/' . $slug);
}

/**
 * Notify IndexNow (Bing, Yandex, DuckDuckGo, Seznam) that URLs changed, so a
 * card gets crawled/indexed within minutes instead of days. Best-effort and
 * non-blocking-ish (short timeout); silently no-ops without a key or cURL.
 */
function cardly_indexnow_submit(array $urls): void
{
    $key = defined('INDEXNOW_KEY') ? (string) INDEXNOW_KEY : '';
    $urls = array_values(array_filter(array_map('strval', $urls)));
    if ($key === '' || !$urls || !function_exists('curl_init')) {
        return;
    }
    $host = parse_url($urls[0], PHP_URL_HOST) ?: '';
    if ($host === '') {
        return;
    }
    $payload = json_encode([
        'host'        => $host,
        'key'         => $key,
        'keyLocation' => 'https://' . $host . '/' . $key . '.txt',
        'urlList'     => array_slice($urls, 0, 100),
    ]);
    $ch = curl_init('https://api.indexnow.org/indexnow');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json; charset=utf-8'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 4,
        CURLOPT_CONNECTTIMEOUT => 3,
    ]);
    @curl_exec($ch);
    // No curl_close(): a no-op since PHP 8.0 and deprecated in 8.5.
}

/**
 * The primary call-to-action for a card: ['label','url','sub','icon'] based on
 * template + available links. Returns null if no suitable destination exists.
 */
function cardly_cta(array $card): ?array
{
    $s = $card['socials'] ?? [];
    $c = $card['contact'] ?? [];
    $web = $c['website'] ?? '';
    $tel = !empty($c['phone']) ? 'tel:' . preg_replace('/[^0-9+]/', '', $c['phone']) : '';
    $wa  = !empty($c['whatsapp']) ? 'https://wa.me/' . preg_replace('/[^0-9]/', '', $c['whatsapp']) : '';
    $mail = !empty($c['email']) ? 'mailto:' . $c['email'] : '';
    $first = function (...$opts) { foreach ($opts as $o) { if (!empty($o)) return $o; } return ''; };

    [$label, $url, $sub, $icon] = match ($card['template'] ?? 'default') {
        'music'        => ['Listen Now',       $first($s['spotify'] ?? '', $s['youtube'] ?? '', $web), 'Play my latest tracks', 'music'],
        'creator'      => ['Watch My Content', $first($s['youtube'] ?? '', $s['tiktok'] ?? '', $s['instagram'] ?? '', $web), 'See my latest work', 'play'],
        'developer'    => ['View My Work',     $first($web, $s['github'] ?? ''), 'Explore my repositories & projects', 'laptop'],
        'executive', 'corporate', 'business'
                       => ['Get in Touch',     $first($tel, $wa, $mail, $web), 'Connect directly', 'phone'],
        'editorial', 'photographer'
                       => ['Explore Portfolio',$first($card['portfolio'] ?? '', $web, $s['instagram'] ?? ''), 'Browse selected work', 'camera'],
        'minimal', 'monochrome', 'classic', 'freelancer'
                       => ['Work With Me',     $first($web, $s['linkedin'] ?? '', $mail), 'View capabilities & inquiries', 'briefcase'],
        'luxury', 'wedding'
                       => ['Private Inquiry',  $first($web, $mail, $tel), 'Direct correspondence', 'link'],
        'bento', 'gradient', 'glass', 'startup'
                       => ['Explore Profile',  $first($web, $s['linkedin'] ?? '', $mail), 'Discover what we build', 'rocket'],
        'doctor'       => ['Book Appointment', $first($tel, $web, $wa), 'Schedule a consultation', 'calendar'],
        'realestate'   => ['View Listings',    $first($web, $tel), 'Browse available properties', 'home'],
        'gym'          => ['Train With Me',    $first($wa, $tel, $s['instagram'] ?? ''), 'Start your fitness journey', 'flame'],
        'student'      => ['Connect With Me',  $first($s['linkedin'] ?? '', $web, $mail), 'Let’s network', 'grad'],
        'event'        => ['Join the Event',   $first($web), 'RSVP and details', 'ticket'],
        default        => ['Connect With Me',  $first($web, $s['linkedin'] ?? '', $s['instagram'] ?? '', $mail), 'Tap to learn more', 'link'],
    };
    return $url ? ['label' => $label, 'url' => $url, 'sub' => $sub, 'icon' => $icon] : null;
}

/**
 * Split a tagline into [jobTitle, company] — understands both "Founder @Acme"
 * and "Product Designer at Acme". Either half may come back empty.
 */
function cardly_role_company(string $tagline): array
{
    $tagline = trim($tagline);
    $roles = cardly_og_roles($tagline);            // ["Founder @X", "Architect", …]
    $jobTitle = $roles ? trim((string) preg_replace('~\s*@.*$~u', '', $roles[0])) : $tagline;
    $company = '';
    if (preg_match('~@\s*([A-Za-z0-9][\w .&\'-]{1,40})~u', $tagline, $m)) {
        $company = trim((string) $m[1]);
    } elseif (preg_match('~\bat\s+([A-Z][\w .&\'-]{1,40})~u', $tagline, $m)) {
        $company = trim((string) $m[1]);
    }
    $company = trim((string) preg_replace('~\s*[|/,•·].*$~u', '', $company));
    return [$jobTitle, $company];
}

/** Inline brand-ish social icon (monochrome, currentColor). */
function cardly_social_svg(string $net): string
{
    $p = [
        'instagram' => '<rect x="2" y="2" width="20" height="20" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/>',
        'linkedin'  => '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10v7M7 7v.01M11 17v-4a2 2 0 0 1 4 0v4M11 17v-7" />',
        'x'         => '<path d="M4 4l16 16M20 4L4 20"/>',
        'facebook'  => '<path d="M14 8h2V5h-2a3 3 0 0 0-3 3v2H9v3h2v6h3v-6h2l1-3h-3V8a1 1 0 0 1 1-1z"/>',
        'github'    => '<path d="M9 19c-4 1.5-4-2.5-6-3m12 5v-3.5a3 3 0 0 0-.9-2.5c3-.3 6-1.5 6-6.5a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5s-1.1-.3-3.6 1.3a12.3 12.3 0 0 0-6 0C6 2.7 4.9 3 4.9 3a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.4 10c0 5 3 6.2 6 6.5a3 3 0 0 0-.9 2.3V22"/>',
        'youtube'   => '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor" stroke="none"/>',
        'tiktok'    => '<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>',
        'spotify'   => '<circle cx="12" cy="12" r="10"/><path d="M7.5 14.5c3-1 6-.8 8.5.7M7 11.3c3.5-1.1 7-.8 9.8 1M7.6 8.2c3.8-1 7.6-.6 10 1"/>',
    ];
    $inner = $p[$net] ?? '<circle cx="12" cy="12" r="9"/>';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="22" height="22">' . $inner . '</svg>';
}

/** Inline icon for the primary CTA link card. */
function cardly_icon_svg(string $key): string
{
    $p = [
        'laptop'    => '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
        'music'     => '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
        'play'      => '<circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z" fill="currentColor" stroke="none"/>',
        'phone'     => '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
        'camera'    => '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
        'briefcase' => '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        'calendar'  => '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
        'home'      => '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
        'rocket'    => '<path d="M5 15c-1 1-2 5-2 5s4-1 5-2a3.5 3.5 0 0 0-3-3z"/><path d="M12 15l-3-3a15 15 0 0 1 8-9c2 0 3 1 3 3a15 15 0 0 1-9 8z"/>',
        'flame'     => '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1-2-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
        'grad'      => '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1 3 2 6 2s6-1 6-2v-5"/>',
        'heart'     => '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
        'ticket'    => '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z"/>',
        'link'      => '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
        'addcontact' => '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    ];
    $inner = $p[$key] ?? $p['link'];
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="26" height="26">' . $inner . '</svg>';
}

/** Build a rich vCard (VCF 3.0) from a card — embedded photo, proper name
 *  fields, company (ORG), job title (TITLE), primary + secondary phones,
 *  website, portfolio, labeled socials, note, and RFC-compliant line folding. */
function cardly_vcf(array $card): string
{
    $card = cardly_enrich_profile($card, (string) ($card['slug'] ?? ''));
    $name = trim($card['name'] ?? '') ?: 'Contact';
    // Only export what the owner shows on the card: a hidden section must not
    // leak through the downloaded contact file.
    $sec = $card['sections'] ?? [];
    $shows = static fn (string $k): bool => !array_key_exists($k, $sec) || !empty($sec[$k]);
    $c = $shows('contact') ? ($card['contact'] ?? []) : [];
    $cardUrl = cardly_link($card['slug'] ?? '');

    // Split the display name into given/family for a proper N field.
    $parts  = preg_split('/\s+/', $name) ?: [$name];
    $given  = $parts[0] ?? $name;
    $family = count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : '';

    $title   = trim((string) ($card['designation'] ?: ($card['tagline'] ?? '')));
    $company = trim((string) ($card['company'] ?? ''));

    $L = [];
    $L[] = 'BEGIN:VCARD';
    $L[] = 'VERSION:3.0';
    $L[] = 'N:' . cardly_vcf_esc($family) . ';' . cardly_vcf_esc($given) . ';;;';
    $L[] = 'FN:' . cardly_vcf_esc($name);
    if ($company !== '') {
        $L[] = 'ORG:' . cardly_vcf_esc($company);
    }
    if ($title !== '') {
        $L[] = 'TITLE:' . cardly_vcf_esc($title);
    }
    if (!empty($c['phone']))   $L[] = 'TEL;TYPE=CELL,VOICE,PREF:' . cardly_vcf_esc($c['phone']);
    if (!empty($c['phone2']))  $L[] = 'TEL;TYPE=WORK,VOICE:' . cardly_vcf_esc($c['phone2']);
    if (!empty($c['email']))   $L[] = 'EMAIL;TYPE=INTERNET,PREF:' . cardly_vcf_esc($c['email']);
    if (!empty($c['website'])) $L[] = 'URL:' . $c['website'];
    if (!empty($c['address'])) $L[] = 'ADR;TYPE=WORK:;;' . cardly_vcf_esc($c['address']) . ';;;;';

    // Item-grouped entries get a friendly label in iOS/macOS/Android Contacts.
    $item = 1;
    if (!empty($c['whatsapp'])) {
        $wa = preg_replace('/[^0-9+]/', '', $c['whatsapp']);
        if ($wa !== '' && $wa !== preg_replace('/[^0-9+]/', '', (string) ($c['phone'] ?? ''))) {
            $L[] = "item{$item}.TEL;TYPE=CELL:" . cardly_vcf_esc($wa);
            $L[] = "item{$item}.X-ABLabel:WhatsApp";
            $item++;
        }
    }
    if ($shows('portfolio') && !empty($card['portfolio'])) {
        $L[] = "item{$item}.URL:" . $card['portfolio'];
        $L[] = "item{$item}.X-ABLabel:Portfolio";
        $item++;
    }

    // Social profiles (iOS/macOS recognise X-SOCIALPROFILE).
    $socialType = ['x' => 'twitter', 'instagram' => 'instagram', 'linkedin' => 'linkedin',
        'facebook' => 'facebook', 'github' => 'github', 'youtube' => 'youtube', 'tiktok' => 'tiktok', 'spotify' => 'spotify'];
    foreach (($shows('socials') ? ($card['socials'] ?? []) : []) as $net => $val) {
        if (!$val) continue;
        $L[] = 'X-SOCIALPROFILE;TYPE=' . ($socialType[$net] ?? $net) . ':' . $val;
    }

    // Embedded photo (base64) so the contact always shows a picture.
    if ($photo = cardly_vcf_photo($card)) {
        $L[] = $photo;
    }

    // Note: bio + card link.
    $about = $shows('about') ? trim($card['about'] ?? '') : '';
    $note  = $about !== '' ? $about . "\n\n" . $cardUrl : 'Digital card: ' . $cardUrl;
    $L[] = 'NOTE:' . cardly_vcf_esc($note);

    // Labeled link back to the live card.
    $L[] = "item{$item}.URL:" . $cardUrl;
    $L[] = "item{$item}.X-ABLabel:Cardly";

    $L[] = 'REV:' . gmdate('Ymd\THis\Z');
    $L[] = 'END:VCARD';

    return cardly_vcf_fold(implode("\r\n", $L));
}

/**
 * Download filename for a card's vCard — the person's name, so it lands in the
 * visitor's files as "Alex-Thompson.vcf" rather than "alex-a4f9.vcf".
 */
function cardly_vcf_filename(array $card, string $slug): string
{
    $base = preg_replace('/[^A-Za-z0-9]+/', '-', trim((string) ($card['name'] ?? ''))) ?? '';
    $base = trim($base, '-');
    return ($base !== '' ? substr($base, 0, 60) : $slug) . '.vcf';
}

/** Return an embedded (base64) PHOTO line, or a URI fallback, or null. */
function cardly_vcf_photo(array $card): ?string
{
    $photo = $card['photo'] ?? '';
    $slug  = $card['slug'] ?? '';
    if ($photo === '' || $slug === '') {
        return null;
    }
    // Map to the local file by filename (host-independent — the stored URL may
    // use a different host than the current request).
    $file = basename((string) (parse_url($photo, PHP_URL_PATH) ?: $photo));
    $path = UPLOADS_PATH . '/cardly/media/' . $slug . '/' . $file;
    if ($file === '' || !is_file($path)) {
        return 'PHOTO;VALUE=URI:' . $photo;
    }
    $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));

    // Fast path: JPEG/PNG under 500KB embed directly.
    if (in_array($ext, ['jpg', 'jpeg', 'png'], true) && filesize($path) < 500 * 1024) {
        $data = @file_get_contents($path);
        if ($data !== false) {
            return 'PHOTO;ENCODING=b;TYPE=' . ($ext === 'png' ? 'PNG' : 'JPEG') . ':' . base64_encode($data);
        }
    }
    // Everything else (WebP, GIF, large) → re-encode to a small JPEG via GD so
    // every Contacts app renders it.
    if ($jpeg = cardly_vcf_photo_jpeg($path, $ext)) {
        return 'PHOTO;ENCODING=b;TYPE=JPEG:' . base64_encode($jpeg);
    }
    return 'PHOTO;VALUE=URI:' . $photo; // last-resort fallback
}

/** Load an image and return a small flattened JPEG blob (or null). */
function cardly_vcf_photo_jpeg(string $path, string $ext): ?string
{
    if (!function_exists('imagecreatetruecolor')) {
        return null;
    }
    $img = match ($ext) {
        'webp'       => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($path) : false,
        'gif'        => @imagecreatefromgif($path),
        'png'        => @imagecreatefrompng($path),
        'jpg', 'jpeg' => @imagecreatefromjpeg($path),
        default      => false,
    };
    if (!$img) {
        return null;
    }
    $w = imagesx($img);
    $h = imagesy($img);
    $max = 500;
    $s = min(1.0, $max / max($w, $h));
    $nw = max(1, (int) round($w * $s));
    $nh = max(1, (int) round($h * $s));
    $dst = imagecreatetruecolor($nw, $nh);
    imagefilledrectangle($dst, 0, 0, $nw, $nh, imagecolorallocate($dst, 255, 255, 255));
    imagecopyresampled($dst, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
    ob_start();
    imagejpeg($dst, null, 82);
    return ob_get_clean() ?: null;
}

/** Fold vCard lines to 75 octets per RFC 2426 (CRLF + single space). */
function cardly_vcf_fold(string $vcf): string
{
    $out = [];
    foreach (explode("\r\n", $vcf) as $line) {
        if (strlen($line) <= 75) {
            $out[] = $line;
            continue;
        }
        $out[] = substr($line, 0, 75);
        foreach (str_split(substr($line, 75), 74) as $chunk) {
            $out[] = ' ' . $chunk;
        }
    }
    return implode("\r\n", $out);
}

function cardly_vcf_esc(string $s): string
{
    return str_replace(["\\", "\n", ",", ";"], ["\\\\", "\\n", "\\,", "\\;"], trim($s));
}

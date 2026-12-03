-- =========================================================================
-- Cardly 2.0 — Backward-Compatible Schema Migration
-- File: database/migrations/002_cardly_v2.sql
--
-- Safe to run multiple times (idempotent CREATE TABLE IF NOT EXISTS).
-- Preserves all existing `cardly_cards` and `cardly_users` rows untouched.
-- Note: Cardly also auto-provisions these tables on demand via cardly_db()
-- when a MySQL connection is active.
-- =========================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. Base Cardly tables (ensured for fresh databases)
CREATE TABLE IF NOT EXISTS `cardly_cards` (
  `slug`       VARCHAR(30)  NOT NULL,
  `user_id`    INT UNSIGNED NULL,
  `token_hash` CHAR(64)     NOT NULL,
  `published`  TINYINT(1)   NOT NULL DEFAULT 0,
  `name`       VARCHAR(120) NOT NULL DEFAULT '',
  `template`   VARCHAR(32)  NOT NULL DEFAULT 'default',
  `data`       LONGTEXT     NOT NULL,
  `created_at` DATETIME     NOT NULL,
  `updated_at` DATETIME     NOT NULL,
  PRIMARY KEY (`slug`),
  KEY `idx_published` (`published`),
  KEY `idx_updated` (`updated_at`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cardly_users` (
  `id`             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`           VARCHAR(100) NOT NULL,
  `email`          VARCHAR(190) NOT NULL,
  `password_hash`  VARCHAR(255) NULL,
  `google_id`      VARCHAR(64)  NULL,
  `email_verified` TINYINT(1)   NOT NULL DEFAULT 0,
  `verify_hash`    CHAR(64)     NULL,
  `verify_expires` DATETIME     NULL,
  `reset_hash`     CHAR(64)     NULL,
  `reset_expires`  DATETIME     NULL,
  `created_at`     DATETIME     NOT NULL,
  `last_login`     DATETIME     NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_email` (`email`),
  UNIQUE KEY `uniq_google` (`google_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Cardly Dimensions — Separate layout configurations per card
--    Single source of truth for profile data stays in `cardly_cards.data`;
--    all visual themes, global style tokens, per-dimension compositions,
--    and editor auto-saved drafts live here.
CREATE TABLE IF NOT EXISTS `cardly_card_layouts` (
  `card_slug`       VARCHAR(30) NOT NULL,
  `default_dim`     VARCHAR(24) NOT NULL DEFAULT 'mobile_9_16',
  `theme_preset`    VARCHAR(32) NOT NULL DEFAULT 'glassmorphism',
  `global_style`    LONGTEXT    NOT NULL,
  `dimensions_json` LONGTEXT    NOT NULL,
  `draft_json`      LONGTEXT    NULL,
  `updated_at`      DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`card_slug`),
  KEY `idx_default_dim` (`default_dim`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Cardly Contacts Dashboard — Internal contact book for authenticated users
--    Stores live references (`card_slug`) so profile privacy updates or
--    deletions are always respected dynamically at read/export time.
CREATE TABLE IF NOT EXISTS `cardly_contacts` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`       INT UNSIGNED NOT NULL,
  `card_slug`     VARCHAR(30)  NOT NULL,
  `is_favorite`   TINYINT(1)   NOT NULL DEFAULT 0,
  `private_notes` TEXT         NULL,
  `met_context`   VARCHAR(160) NULL,
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_card` (`user_id`, `card_slug`),
  KEY `idx_user_created` (`user_id`, `created_at`),
  KEY `idx_user_fav` (`user_id`, `is_favorite`),
  KEY `idx_card_slug` (`card_slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Custom Contact Groups
CREATE TABLE IF NOT EXISTS `cardly_contact_groups` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    INT UNSIGNED NOT NULL,
  `name`       VARCHAR(60)  NOT NULL,
  `color`      VARCHAR(16)  NOT NULL DEFAULT '#2563eb',
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_group` (`user_id`, `name`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Contact <-> Group many-to-many mapping
CREATE TABLE IF NOT EXISTS `cardly_contact_group_members` (
  `contact_id` INT UNSIGNED NOT NULL,
  `group_id`   INT UNSIGNED NOT NULL,
  PRIMARY KEY (`contact_id`, `group_id`),
  KEY `idx_group` (`group_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Mutual Digital Business Card Exchanges
CREATE TABLE IF NOT EXISTS `cardly_exchanges` (
  `id`                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sender_user_id`      INT UNSIGNED NOT NULL,
  `sender_card_slug`    VARCHAR(30)  NOT NULL,
  `recipient_user_id`   INT UNSIGNED NOT NULL,
  `recipient_card_slug` VARCHAR(30)  NOT NULL,
  `message`             VARCHAR(280) NULL,
  `status`              ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  `created_at`          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recipient` (`recipient_user_id`, `status`, `created_at`),
  KEY `idx_sender` (`sender_user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Encrypted Google People API OAuth Tokens (AES-256-GCM at rest)
CREATE TABLE IF NOT EXISTS `cardly_google_tokens` (
  `id`                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`           INT UNSIGNED NULL,
  `session_key`       CHAR(64)     NOT NULL,
  `account_hash`      CHAR(64)     NULL,
  `access_token_enc`  TEXT         NOT NULL,
  `refresh_token_enc` TEXT         NULL,
  `scope`             VARCHAR(255) NOT NULL,
  `expires_at`        DATETIME     NOT NULL,
  `saved_slugs_json`  TEXT         NULL,
  `created_at`        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_session` (`session_key`),
  KEY `idx_user` (`user_id`),
  KEY `idx_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Privacy-First Aggregated Cardly Analytics (zero PII stored)
CREATE TABLE IF NOT EXISTS `cardly_analytics_events` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `card_slug`  VARCHAR(30)     NOT NULL,
  `event_type` VARCHAR(32)     NOT NULL,
  `event_sub`  VARCHAR(48)     NOT NULL DEFAULT '',
  `event_date` DATE            NOT NULL,
  `hits`       INT UNSIGNED    NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_daily_metric` (`card_slug`, `event_type`, `event_sub`, `event_date`),
  KEY `idx_slug_date` (`card_slug`, `event_date`),
  KEY `idx_date_type` (`event_date`, `event_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

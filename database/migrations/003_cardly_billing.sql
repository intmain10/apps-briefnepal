-- Cardly billing (Phase 1A): manual pay-and-confirm plans.
-- Additive only. The app also creates these tables on demand in cardly_db().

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cardly_settings (
  k VARCHAR(64) NOT NULL,
  v TEXT        NOT NULL,
  PRIMARY KEY (k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

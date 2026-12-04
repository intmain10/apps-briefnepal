<?php
/**
 * DEV ONLY — a fresh in-memory SQLite database with the billing tables, used
 * in place of MySQL by cardly_billing_pdo() during tests.
 */
declare(strict_types=1);

function billing_test_db(): PDO
{
    $pdo = new PDO('sqlite::memory:', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec("CREATE TABLE cardly_subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, plan TEXT NOT NULL,
        status TEXT NOT NULL, starts_at TEXT NOT NULL, expires_at TEXT NOT NULL, source TEXT NOT NULL,
        note TEXT NULL, request_id INTEGER NULL, reminders TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)");
    $pdo->exec("CREATE TABLE cardly_payment_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, plan TEXT NOT NULL,
        period_months INTEGER NOT NULL, amount_paisa INTEGER NOT NULL, method TEXT NOT NULL,
        txn_ref TEXT NOT NULL, phone TEXT NOT NULL, proof_path TEXT NULL, status TEXT NOT NULL,
        admin_note TEXT NULL, duplicate_of INTEGER NULL, created_at TEXT NOT NULL, reviewed_at TEXT NULL)");
    $pdo->exec("CREATE TABLE cardly_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    $GLOBALS['CARDLY_BILLING_TEST_PDO'] = $pdo;
    return $pdo;
}

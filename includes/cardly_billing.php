<?php
/**
 * Cardly — plans, prices, entitlements and manual (pay & confirm) billing.
 *
 * Every plan gate asks cardly_entitlements() / cardly_card_entitlements().
 * Timestamps are UTC 'Y-m-d H:i:s' strings computed in PHP so the storage SQL
 * stays portable (tests run it on SQLite).
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/cardly.php';

/** The 6 templates included in the Free plan. */
function cardly_free_templates(): array
{
    return ['minimal', 'corporate', 'glass', 'classic', 'executive', 'creator'];
}

/** The 12 flagship template keys (legacy aliases excluded). */
function cardly_flagship_templates(): array
{
    return array_keys(array_filter(cardly_templates(), static fn($t) => empty($t['legacy'])));
}

/** Pro prices by period in months. Amounts in paisa (NPR × 100). */
function cardly_prices(): array
{
    return [
        1  => ['months' => 1,  'paisa' => 29900,  'label' => '1 month'],
        12 => ['months' => 12, 'paisa' => 249900, 'label' => '12 months'],
    ];
}

/** "Rs 2,499" from paisa. */
function cardly_format_npr(int $paisa): string
{
    return 'Rs ' . number_format(intdiv($paisa, 100));
}

/** Cards created before plans launched keep everything they have (grandfathered). */
function cardly_card_is_legacy(array $card): bool
{
    $created = strtotime((string) ($card['createdAt'] ?? ''));
    if ($created === false || ($card['createdAt'] ?? '') === '') {
        return true;
    }
    return $created < (int) strtotime(CARDLY_PLANS_LAUNCH);
}

/**
 * Effective plan features for an account.
 * $sub: the latest active subscription row (plan, status, expires_at) or null.
 */
function cardly_entitlements(?array $sub, string $nowUtc): array
{
    $isPro = $sub !== null
        && ($sub['status'] ?? '') === 'active'
        && ($sub['plan'] ?? '') === 'pro'
        && strtotime((string) $sub['expires_at'] . ' UTC') > strtotime($nowUtc . ' UTC');

    if (!$isPro) {
        return [
            'plan' => 'free', 'maxCards' => 1, 'templates' => cardly_free_templates(),
            'formats' => ['png'], 'dimensions' => ['mobile_9_16'], 'hideBranding' => false,
            'expiresAt' => null, 'daysLeft' => null,
        ];
    }
    $exp = (string) $sub['expires_at'];
    return [
        'plan' => 'pro', 'maxCards' => 5, 'templates' => cardly_flagship_templates(),
        'formats' => ['png', 'jpeg', 'pdf', 'svg'], 'dimensions' => 'all', 'hideBranding' => true,
        'expiresAt' => $exp,
        'daysLeft' => (int) ceil((strtotime($exp . ' UTC') - strtotime($nowUtc . ' UTC')) / 86400),
    ];
}

/** Entitlements for one card: a legacy card keeps every template, format and the branding switch. */
function cardly_card_entitlements(array $ent, array $card): array
{
    if (!cardly_card_is_legacy($card)) {
        return $ent;
    }
    return array_merge($ent, [
        'templates' => array_keys(cardly_templates()),
        'formats' => ['png', 'jpeg', 'pdf', 'svg'], 'dimensions' => 'all', 'hideBranding' => true,
    ]);
}

/* ------------------------------------------------------------------ storage */

/** The billing database connection (a test may substitute an SQLite PDO). */
function cardly_billing_pdo(): ?PDO
{
    if (isset($GLOBALS['CARDLY_BILLING_TEST_PDO']) && $GLOBALS['CARDLY_BILLING_TEST_PDO'] instanceof PDO) {
        return $GLOBALS['CARDLY_BILLING_TEST_PDO'];
    }
    $db = cardly_db();
    return $db ? $db->pdo() : null;
}

/** Run a statement and return all rows (assoc). */
function cardly_billing_rows(string $sql, array $params = []): array
{
    $pdo = cardly_billing_pdo();
    if (!$pdo) {
        return [];
    }
    $st = $pdo->prepare($sql);
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
}

function cardly_billing_row(string $sql, array $params = []): ?array
{
    return cardly_billing_rows($sql, $params)[0] ?? null;
}

/** 'Y-m-d H:i:s' UTC plus N months. */
function cardly_add_months(string $utc, int $months): string
{
    return (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->modify('+' . $months . ' months')->format('Y-m-d H:i:s');
}

/** The user's active subscription with the latest end date (may already have ended). */
function cardly_active_subscription(int $userId, string $nowUtc): ?array
{
    return cardly_billing_row(
        "SELECT * FROM cardly_subscriptions WHERE user_id = ? AND status = 'active' ORDER BY expires_at DESC, id DESC LIMIT 1",
        [$userId]
    );
}

/** Entitlements for a signed-in user (Free when signed out or without a database). */
function cardly_user_entitlements(?array $user): array
{
    $now = gmdate('Y-m-d H:i:s');
    if (!$user || empty($user['id']) || !cardly_billing_pdo()) {
        return cardly_entitlements(null, $now);
    }
    try {
        return cardly_entitlements(cardly_active_subscription((int) $user['id'], $now), $now);
    } catch (Throwable $e) {
        return cardly_entitlements(null, $now);
    }
}

/** Add a prepaid Pro period. Time stacks onto an unexpired subscription. */
function cardly_grant(int $userId, int $months, string $note, ?int $requestId, string $nowUtc): array
{
    $pdo = cardly_billing_pdo();
    if (!$pdo || $months < 1) {
        throw new RuntimeException('Billing storage unavailable.');
    }
    $latest = cardly_active_subscription($userId, $nowUtc);
    $start = ($latest && strtotime($latest['expires_at'] . ' UTC') > strtotime($nowUtc . ' UTC')) ? (string) $latest['expires_at'] : $nowUtc;
    $row = [
        'user_id' => $userId, 'plan' => 'pro', 'status' => 'active', 'starts_at' => $start,
        'expires_at' => cardly_add_months($start, $months), 'source' => 'manual',
        'note' => mb_substr($note, 0, 255), 'request_id' => $requestId, 'reminders' => '', 'created_at' => $nowUtc,
    ];
    $st = $pdo->prepare('INSERT INTO cardly_subscriptions (user_id, plan, status, starts_at, expires_at, source, note, request_id, reminders, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    $st->execute(array_values($row));
    $row['id'] = (int) $pdo->lastInsertId();
    return $row;
}

/** The user's pending payment request, if any. */
function cardly_pending_request(int $userId): ?array
{
    return cardly_billing_row("SELECT * FROM cardly_payment_requests WHERE user_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1", [$userId]);
}

/** Record a "I have paid" request for the owner to confirm. */
function cardly_create_request(int $userId, int $months, string $method, string $txnRef, string $phone, ?string $proofPath, string $nowUtc): array
{
    $pdo = cardly_billing_pdo();
    if (!$pdo) {
        return ['ok' => false, 'error' => 'unavailable', 'id' => null];
    }
    $prices = cardly_prices();
    $txnRef = trim(mb_substr($txnRef, 0, 80));
    if (!isset($prices[$months])) {
        return ['ok' => false, 'error' => 'bad_period', 'id' => null];
    }
    if (!in_array($method, ['esewa', 'khalti', 'bank'], true)) {
        return ['ok' => false, 'error' => 'bad_method', 'id' => null];
    }
    if ($txnRef === '') {
        return ['ok' => false, 'error' => 'missing_ref', 'id' => null];
    }
    if (cardly_pending_request($userId)) {
        return ['ok' => false, 'error' => 'pending_exists', 'id' => null];
    }
    $dup = cardly_billing_row('SELECT id FROM cardly_payment_requests WHERE txn_ref = ? ORDER BY id ASC LIMIT 1', [$txnRef]);
    $st = $pdo->prepare("INSERT INTO cardly_payment_requests (user_id, plan, period_months, amount_paisa, method, txn_ref, phone, proof_path, status, admin_note, duplicate_of, created_at, reviewed_at)
        VALUES (?, 'pro', ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?, NULL)");
    $st->execute([$userId, $months, $prices[$months]['paisa'], $method, $txnRef, trim(mb_substr($phone, 0, 40)), $proofPath, $dup ? (int) $dup['id'] : null, $nowUtc]);
    return ['ok' => true, 'error' => null, 'id' => (int) $pdo->lastInsertId()];
}

/** Approve a pending request and grant its period. Null if it was not pending (already handled). */
function cardly_approve_request(int $id, string $nowUtc): ?array
{
    $pdo = cardly_billing_pdo();
    if (!$pdo) {
        return null;
    }
    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare("UPDATE cardly_payment_requests SET status = 'approved', reviewed_at = ? WHERE id = ? AND status = 'pending'");
        $st->execute([$nowUtc, $id]);
        if ($st->rowCount() !== 1) {
            $pdo->rollBack();
            return null;
        }
        $req = cardly_billing_row('SELECT * FROM cardly_payment_requests WHERE id = ?', [$id]);
        $sub = cardly_grant((int) $req['user_id'], (int) $req['period_months'], 'Payment request #' . $id, $id, $nowUtc);
        $pdo->commit();
        return $sub;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function cardly_reject_request(int $id, string $reason, string $nowUtc): bool
{
    $pdo = cardly_billing_pdo();
    if (!$pdo) {
        return false;
    }
    $st = $pdo->prepare("UPDATE cardly_payment_requests SET status = 'rejected', admin_note = ?, reviewed_at = ? WHERE id = ? AND status = 'pending'");
    $st->execute([mb_substr(trim($reason), 0, 255), $nowUtc, $id]);
    return $st->rowCount() === 1;
}

function cardly_setting_get(string $k, string $default = ''): string
{
    try {
        $r = cardly_billing_row('SELECT v FROM cardly_settings WHERE k = ?', [$k]);
    } catch (Throwable $e) {
        return $default;
    }
    return $r ? (string) $r['v'] : $default;
}

function cardly_setting_set(string $k, string $v): void
{
    $pdo = cardly_billing_pdo();
    if (!$pdo) {
        return;
    }
    $st = $pdo->prepare('UPDATE cardly_settings SET v = ? WHERE k = ?');
    $st->execute([$v, $k]);
    if ($st->rowCount() === 0 && !cardly_billing_row('SELECT k FROM cardly_settings WHERE k = ?', [$k])) {
        $pdo->prepare('INSERT INTO cardly_settings (k, v) VALUES (?, ?)')->execute([$k, $v]);
    }
}

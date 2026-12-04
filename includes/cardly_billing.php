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

/* -------------------------------------------------------------------- gates */

/** May this account create another card? Every owned card counts, legacy ones too. */
function cardly_can_create_card(array $ent, int $ownedCount): bool
{
    return $ownedCount < (int) $ent['maxCards'];
}

/**
 * Apply plan limits to an incoming card save.
 * Returns ['card' => the card to store, 'blocked' => null|'template'].
 */
function cardly_apply_card_gates(array $ent, array $before, array $after): array
{
    if (cardly_card_is_legacy($before)) {
        return ['card' => $after, 'blocked' => null];
    }
    $cardEnt = cardly_card_entitlements($ent, $before);
    $blocked = null;
    $old = (string) ($before['template'] ?? 'default');
    $new = (string) ($after['template'] ?? $old);
    if ($new !== $old && !in_array($new, $cardEnt['templates'], true)) {
        $after['template'] = $old;
        $blocked = 'template';
    }
    if (empty($cardEnt['hideBranding'])) {
        $after['hideBranding'] = false;
    }
    return ['card' => $after, 'blocked' => $blocked];
}

/** Template for a brand-new card: a template outside the plan falls back to Glass. */
function cardly_allowed_new_template(array $ent, string $tpl): string
{
    return in_array($tpl, $ent['templates'], true) ? $tpl : 'glass';
}

/** Strip Pro-only layout options the card is not entitled to. */
function cardly_gate_layout(array $ent, array $card, array $layout): array
{
    if (empty(cardly_card_entitlements($ent, $card)['hideBranding']) && isset($layout['globalStyle']) && is_array($layout['globalStyle'])) {
        $layout['globalStyle']['hideBranding'] = false;
    }
    return $layout;
}

/**
 * Can this card be edited on the account's plan? On Free only the oldest
 * non-legacy card is editable; legacy cards always are. Cards stay live either way.
 * $owned: the user's cards (each with createdAt and slug).
 */
function cardly_card_editable(array $ent, array $card, array $owned): bool
{
    if ($ent['plan'] === 'pro' || cardly_card_is_legacy($card)) {
        return true;
    }
    $fresh = array_values(array_filter($owned, static fn($c) => !cardly_card_is_legacy($c)));
    usort($fresh, static fn($a, $b) => [strtotime((string) $a['createdAt']), (string) ($a['slug'] ?? '')]
        <=> [strtotime((string) $b['createdAt']), (string) ($b['slug'] ?? '')]);
    $allowed = array_slice($fresh, 0, (int) $ent['maxCards']);
    foreach ($allowed as $c) {
        if (($c['slug'] ?? null) === ($card['slug'] ?? null)) {
            return true;
        }
    }
    return false;
}

/** Entitlements of the account that owns a card (Free for guest-held cards). */
function cardly_owner_entitlements(array $card): array
{
    $uid = (int) ($card['userId'] ?? 0);
    return cardly_user_entitlements($uid > 0 ? ['id' => $uid] : null);
}

/** The user's cards as [slug, createdAt] for plan checks. */
function cardly_owned_cards_meta(int $userId): array
{
    $out = [];
    foreach (cardly_cards_for_user($userId) as $row) {
        $c = cardly_load((string) $row['slug']);
        $out[] = ['slug' => (string) $row['slug'], 'createdAt' => (string) ($c['createdAt'] ?? '')];
    }
    return $out;
}

/** May the owner edit this card on their current plan? */
function cardly_owner_can_edit(array $card, string $slug): bool
{
    $uid = (int) ($card['userId'] ?? 0);
    if ($uid <= 0) {
        return true;
    }
    $ent = cardly_owner_entitlements($card);
    if ($ent['plan'] === 'pro' || cardly_card_is_legacy($card)) {
        return true;
    }
    return cardly_card_editable($ent, $card + ['slug' => $slug], cardly_owned_cards_meta($uid));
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

/* ------------------------------------------------------------ proof uploads */

/** Private folder for payment screenshots. Never served to the web. */
function cardly_proofs_dir(): string
{
    $dir = UPLOADS_PATH . '/cardly/proofs';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    if (!is_file($dir . '/.htaccess')) {
        @file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    if (!is_file($dir . '/index.html')) {
        @file_put_contents($dir . '/index.html', '');
    }
    return $dir;
}

/** Public folder for the owner's payment QR images (shown on /upgrade). */
function cardly_paymedia_dir(): string
{
    $dir = UPLOADS_PATH . '/cardly/paymedia';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir;
}

/**
 * Validate and store an uploaded image (JPEG, PNG or WebP, at most 5 MB) under
 * a random name. Returns the stored file name, or null if the file is refused.
 */
function cardly_store_image_upload(array $file, string $dir): ?string
{
    if ((int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        return null;
    }
    $tmp = (string) ($file['tmp_name'] ?? '');
    $size = (int) ($file['size'] ?? 0);
    if ($tmp === '' || !is_file($tmp) || $size <= 0 || $size > 5 * 1024 * 1024) {
        return null;
    }
    $info = @getimagesize($tmp);
    $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][$info[2] ?? 0] ?? null;
    if ($ext === null) {
        return null;
    }
    $name = bin2hex(random_bytes(16)) . '.' . $ext;
    $dest = $dir . '/' . $name;
    $ok = is_uploaded_file($tmp) ? @move_uploaded_file($tmp, $dest) : @copy($tmp, $dest);
    return $ok ? $name : null;
}

function cardly_store_proof(array $file): ?string
{
    return cardly_store_image_upload($file, cardly_proofs_dir());
}

/* ------------------------------------------------------------- admin numbers */

/**
 * Owner dashboard figures. Revenue counts approved requests by the month they
 * were approved, for the last 6 months (oldest first, zero-filled).
 */
function cardly_billing_numbers(string $nowUtc): array
{
    $out = ['activePro' => 0, 'pendingRequests' => 0, 'revenueByMonth' => [], 'templateUsage' => []];
    $base = strtotime(gmdate('Y-m-01 00:00:00', (int) strtotime($nowUtc . ' UTC')) . ' UTC');
    for ($i = 5; $i >= 0; $i--) {
        $out['revenueByMonth'][gmdate('Y-m', (int) strtotime("-$i months", $base))] = 0;
    }
    if (!cardly_billing_pdo()) {
        return $out;
    }
    $out['activePro'] = (int) (cardly_billing_row(
        "SELECT COUNT(DISTINCT user_id) AS n FROM cardly_subscriptions WHERE status = 'active' AND plan = 'pro' AND starts_at <= ? AND expires_at > ?",
        [$nowUtc, $nowUtc]
    )['n'] ?? 0);
    $out['pendingRequests'] = (int) (cardly_billing_row("SELECT COUNT(*) AS n FROM cardly_payment_requests WHERE status = 'pending'")['n'] ?? 0);
    $from = array_key_first($out['revenueByMonth']) . '-01 00:00:00';
    foreach (cardly_billing_rows("SELECT amount_paisa, reviewed_at FROM cardly_payment_requests WHERE status = 'approved' AND reviewed_at >= ?", [$from]) as $r) {
        $m = substr((string) $r['reviewed_at'], 0, 7);
        if (isset($out['revenueByMonth'][$m])) {
            $out['revenueByMonth'][$m] += (int) $r['amount_paisa'];
        }
    }
    try {
        foreach (cardly_billing_rows('SELECT template, COUNT(*) AS n FROM cardly_cards GROUP BY template ORDER BY n DESC') as $r) {
            $out['templateUsage'][(string) $r['template']] = (int) $r['n'];
        }
    } catch (Throwable $e) {
        // cards table missing (tests / file-fallback) — leave empty
    }
    return $out;
}

/* ------------------------------------------------------- funnel (CDY-001) */

/** Numbers-tab window: 7 or 30 days; anything else is 30. */
function cardly_funnel_days(mixed $raw): int
{
    return ((string) $raw === '7') ? 7 : 30;
}

/** Median of a list of numbers, or null for an empty list. */
function cardly_median(array $nums): ?float
{
    if (!$nums) {
        return null;
    }
    sort($nums);
    $n = count($nums);
    $mid = intdiv($n, 2);
    return (float) ($n % 2 ? $nums[$mid] : ($nums[$mid - 1] + $nums[$mid]) / 2);
}

/**
 * Payment requests submitted in the last $days calendar days (UTC, today
 * included — the same window as the log counts), plus queue health. Read-only.
 * Statuses are the requests' current status. Review times use reviewed
 * requests only (approved or rejected). The oldest pending request is
 * queue-wide, whatever the window.
 */
function cardly_payment_funnel(string $nowUtc, int $days): array
{
    $out = [
        'requests' => 0, 'byMethod' => [], 'byPeriod' => [],
        'byStatus' => ['approved' => 0, 'rejected' => 0, 'pending' => 0],
        'duplicates' => 0, 'reviewed' => 0,
        'reviewHoursMedian' => null, 'reviewHoursMax' => null,
        'oldestPendingHours' => null, 'oldestPendingAt' => null,
    ];
    if (!cardly_billing_pdo()) {
        return $out;
    }
    $now = (int) strtotime($nowUtc . ' UTC');
    $since = gmdate('Y-m-d 00:00:00', $now - ($days - 1) * 86400);
    $hours = [];
    foreach (cardly_billing_rows(
        'SELECT method, period_months, status, duplicate_of, created_at, reviewed_at FROM cardly_payment_requests WHERE created_at >= ? AND created_at <= ?',
        [$since, $nowUtc]
    ) as $r) {
        $out['requests']++;
        $m = (string) $r['method'];
        $out['byMethod'][$m] = ($out['byMethod'][$m] ?? 0) + 1;
        $p = (string) $r['period_months'];
        $out['byPeriod'][$p] = ($out['byPeriod'][$p] ?? 0) + 1;
        $s = (string) $r['status'];
        $out['byStatus'][$s] = ($out['byStatus'][$s] ?? 0) + 1;
        if ($r['duplicate_of'] !== null && $r['duplicate_of'] !== '') {
            $out['duplicates']++;
        }
        if ($s !== 'pending' && !empty($r['reviewed_at'])) {
            $hours[] = max(0, strtotime($r['reviewed_at'] . ' UTC') - strtotime($r['created_at'] . ' UTC')) / 3600;
        }
    }
    ksort($out['byMethod']);
    ksort($out['byPeriod'], SORT_NUMERIC);
    $out['reviewed'] = count($hours);
    if ($hours) {
        $out['reviewHoursMedian'] = round((float) cardly_median($hours), 1);
        $out['reviewHoursMax'] = round((float) max($hours), 1);
    }
    $oldest = cardly_billing_row("SELECT MIN(created_at) AS t FROM cardly_payment_requests WHERE status = 'pending'");
    if ($oldest && !empty($oldest['t'])) {
        $out['oldestPendingAt'] = (string) $oldest['t'];
        $out['oldestPendingHours'] = round(max(0, $now - strtotime($oldest['t'] . ' UTC')) / 3600, 1);
    }
    return $out;
}

/** Step-to-step conversion, e.g. "33.3%"; "—" when the step before is 0. */
function cardly_funnel_rate(int $num, int $den): string
{
    if ($den <= 0) {
        return '—';
    }
    return rtrim(rtrim(number_format($num / $den * 100, 1, '.', ''), '0'), '.') . '%';
}

/** Hours as "7.5 h"; adds days from 48 h; "—" for none. */
function cardly_funnel_hours(?float $h): string
{
    if ($h === null) {
        return '—';
    }
    $txt = rtrim(rtrim(number_format($h, 1, '.', ''), '0'), '.') . ' h';
    if ($h >= 48) {
        $d = round($h / 24, 1);
        $txt .= ' (' . rtrim(rtrim(number_format($d, 1, '.', ''), '0'), '.') . ' days)';
    }
    return $txt;
}

/**
 * The funnel table: sheets shown → /upgrade views → requests → approved.
 * The first two steps come from unauthenticated, user-less logs: approximate.
 */
function cardly_funnel_steps(array $log, array $pay): array
{
    $counts = [
        ['Upsell sheets shown', (int) $log['upsellTotal'], true],
        ['/upgrade page views', (int) $log['upgradeViews'], true],
        ['Payment requests', (int) $pay['requests'], false],
        ['Approved', (int) ($pay['byStatus']['approved'] ?? 0), false],
    ];
    $steps = [];
    foreach ($counts as $i => [$label, $n, $approx]) {
        $steps[] = [
            'label' => $label,
            'count' => $n,
            'rate' => $i === 0 ? '' : cardly_funnel_rate($n, $counts[$i - 1][1]),
            'approximate' => $approx,
        ];
    }
    return $steps;
}

/* ------------------------------------------------------------------- emails */

function cardly_mail_plan_approved(array $user, array $sub): bool
{
    $end = gmdate('j F Y', (int) strtotime((string) $sub['expires_at'] . ' UTC'));
    return cardly_mail(
        (string) $user['email'],
        'Your Cardly Pro is active',
        '<p>Hi ' . e((string) ($user['name'] ?? '')) . ',</p>'
        . '<p>Thanks for your payment. Cardly Pro is now active on your account until <b>' . e($end) . '</b>.</p>'
        . '<p>You can now make up to 5 cards, use all 12 templates, export every format and hide “Powered by Cardly”.</p>'
        . '<p><a href="' . eattr(cardly_link('dashboard')) . '">Open your dashboard</a></p>'
    );
}

function cardly_mail_request_rejected(array $user, string $reason): bool
{
    return cardly_mail(
        (string) $user['email'],
        'We could not confirm your Cardly payment',
        '<p>Hi ' . e((string) ($user['name'] ?? '')) . ',</p>'
        . '<p>We could not confirm the payment you reported for Cardly Pro.</p>'
        . '<p>Reason: ' . e($reason) . '</p>'
        . '<p>If you did pay, reply to this email with a screenshot, or send the details again: '
        . '<a href="' . eattr(cardly_link('upgrade')) . '">' . e(cardly_display_link('upgrade')) . '</a></p>'
    );
}

/* --------------------------------------------------------- renewal reminders */

/**
 * Subscriptions that should get a "Pro ends soon" email today: the account's
 * latest Pro period ends 7, 1 or 0 calendar days (UTC) after $nowUtc and that
 * milestone has not been sent. A period followed by a later one is skipped.
 */
function cardly_due_reminders(string $nowUtc): array
{
    if (!cardly_billing_pdo()) {
        return [];
    }
    $today = strtotime(gmdate('Y-m-d', (int) strtotime($nowUtc . ' UTC')) . ' UTC');
    $out = [];
    $rows = cardly_billing_rows(
        "SELECT s.* FROM cardly_subscriptions s
         WHERE s.status = 'active' AND s.plan = 'pro' AND s.expires_at > ?
           AND NOT EXISTS (SELECT 1 FROM cardly_subscriptions t
                           WHERE t.user_id = s.user_id AND t.status = 'active' AND t.expires_at > s.expires_at)",
        [$nowUtc]
    );
    foreach ($rows as $s) {
        $endDay = strtotime(substr((string) $s['expires_at'], 0, 10) . ' UTC');
        $days = (int) round(($endDay - $today) / 86400);
        $milestone = [7 => '7d', 1 => '1d', 0 => '0d'][$days] ?? null;
        if ($milestone === null) {
            continue;
        }
        $sent = array_filter(explode(',', (string) $s['reminders']));
        if (in_array($milestone, $sent, true)) {
            continue;
        }
        $out[] = ['sub' => $s, 'milestone' => $milestone];
    }
    return $out;
}

function cardly_mark_reminded(int $subId, string $milestone): void
{
    $pdo = cardly_billing_pdo();
    if (!$pdo) {
        return;
    }
    $st = $pdo->prepare('UPDATE cardly_subscriptions SET reminders = ' . ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite' ? 'reminders || ?' : 'CONCAT(reminders, ?)') . ' WHERE id = ?');
    $st->execute([$milestone . ',', $subId]);
}

/* --------------------------------------------------------------- activation */

/**
 * A card is "activated" when, within 7 days of its first publish, it was
 * shared or someone saved the contact. $eventDates are 'Y-m-d' strings.
 */
function cardly_is_activated(array $card, array $eventDates): bool
{
    $first = (string) ($card['firstPublishedAt'] ?? '');
    $ts = $first !== '' ? strtotime($first) : false;
    if ($ts === false) {
        return false;
    }
    $start = gmdate('Y-m-d', $ts);
    $end = gmdate('Y-m-d', $ts + 7 * 86400);
    foreach ($eventDates as $d) {
        $d = (string) $d;
        if ($d >= $start && $d <= $end) {
            return true;
        }
    }
    return false;
}

/** Cards first published in the last 30 days, and how many of them activated. */
function cardly_activation_numbers(string $nowUtc): array
{
    $out = ['published' => 0, 'activated' => 0];
    if (!cardly_billing_pdo()) {
        return $out;
    }
    $since = strtotime($nowUtc . ' UTC') - 30 * 86400;
    try {
        $rows = cardly_billing_rows('SELECT slug FROM cardly_cards WHERE published = 1 AND updated_at >= ?', [gmdate('Y-m-d H:i:s', $since)]);
    } catch (Throwable $e) {
        return $out;
    }
    foreach ($rows as $r) {
        $card = cardly_load((string) $r['slug']);
        $first = $card ? strtotime((string) ($card['firstPublishedAt'] ?? '')) : false;
        if (!$card || $first === false || $first < $since) {
            continue;
        }
        $out['published']++;
        $dates = array_column(cardly_billing_rows(
            "SELECT event_date FROM cardly_analytics_events WHERE card_slug = ? AND event_type IN ('share', 'save_confirmed', 'vcf_download')",
            [(string) $r['slug']]
        ), 'event_date');
        if (cardly_is_activated($card, $dates)) {
            $out['activated']++;
        }
    }
    return $out;
}

/**
 * Turn hidden branding back on when the card's plan no longer includes it
 * (e.g. Pro ended). Applied when a card is shown or exported, not only on save.
 * Returns [card, layout].
 */
function cardly_enforce_branding(array $cardEnt, array $card, array $layout): array
{
    if (empty($cardEnt['hideBranding'])) {
        $card['hideBranding'] = false;
        if (isset($layout['globalStyle']) && is_array($layout['globalStyle'])) {
            $layout['globalStyle']['hideBranding'] = false;
        }
    }
    return [$card, $layout];
}

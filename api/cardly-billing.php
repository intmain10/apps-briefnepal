<?php
/**
 * Cardly billing API — a signed-in user reports a manual Pro payment
 * (eSewa, Khalti or bank transfer). The owner confirms it in admin/cardly.php.
 *
 * POST action=request: months, method, txn_ref, phone, optional proof (image).
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/cardly_auth.php';
require_once __DIR__ . '/../includes/analytics.php';
require_once __DIR__ . '/../includes/cardly_billing.php';

header('Cache-Control: no-store');

$action = (string) ($_GET['action'] ?? $_POST['action'] ?? '');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}
if (!csrf_verify($_POST['csrf_token'] ?? null)) {
    json_error('Your session expired. Please refresh the page and try again.', 403);
}

if ($action !== 'request') {
    json_error('Unknown action', 400);
}

$user = cardly_current_user();
if (!$user) {
    json_error('Please sign in first.', 401);
}
if (!cardly_billing_pdo()) {
    json_error('Payments are not available yet. Please try again later.', 503);
}
if (!rate_limit('cardly_pay', 5, 3600)) {
    json_error('Too many attempts. Please try again in an hour.', 429);
}

$uid = (int) $user['id'];
if (cardly_pending_request($uid)) {
    json_error('You already have a payment waiting for confirmation.', 409);
}

$months = (int) ($_POST['months'] ?? 0);
$method = (string) ($_POST['method'] ?? '');
$txnRef = trim((string) ($_POST['txn_ref'] ?? ''));
$phone  = trim((string) ($_POST['phone'] ?? ''));

if (!isset(cardly_prices()[$months])) {
    json_error('Please choose 1 month or 12 months.', 400);
}
if (!in_array($method, ['esewa', 'khalti', 'bank'], true)) {
    json_error('Please choose how you paid.', 400);
}
if ($txnRef === '') {
    json_error('Please enter the transaction ID from your payment.', 400);
}
if ($phone === '' || !preg_match('/^[0-9+\-\s]{7,20}$/', $phone)) {
    json_error('Please enter the phone number you paid from.', 400);
}

$proof = null;
if (isset($_FILES['proof']) && (int) ($_FILES['proof']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
    $proof = cardly_store_proof($_FILES['proof']);
    if ($proof === null) {
        json_error('The screenshot must be a JPG, PNG or WebP image under 5 MB.', 400);
    }
}

$now = gmdate('Y-m-d H:i:s');
$r = cardly_create_request($uid, $months, $method, $txnRef, $phone, $proof, $now);
if (!$r['ok']) {
    if ($proof) {
        @unlink(cardly_proofs_dir() . '/' . $proof);
    }
    $msg = [
        'pending_exists' => ['You already have a payment waiting for confirmation.', 409],
        'unavailable'    => ['Payments are not available yet. Please try again later.', 503],
    ][$r['error']] ?? ['Please check the details and try again.', 400];
    json_error($msg[0], $msg[1]);
}

analytics_log($_SERVER['HTTP_HOST'] ?? '', '/upgrade', 'request:' . $months);

$notify = cardly_setting_get('notify_email');
if ($notify !== '' && filter_var($notify, FILTER_VALIDATE_EMAIL)) {
    $price = cardly_prices()[$months];
    cardly_mail(
        $notify,
        'New Cardly Pro payment to confirm',
        '<p>' . e((string) ($user['email'] ?? '')) . ' reported a payment of <b>' . e(cardly_format_npr($price['paisa'])) . '</b>'
        . ' for ' . e($price['label']) . ' by ' . e(ucfirst($method)) . '.</p>'
        . '<p>Transaction ID: <b>' . e($txnRef) . '</b></p>'
        . '<p><a href="' . eattr('https://' . SITE_DOMAIN . '/admin/cardly.php') . '">Review it in admin</a></p>'
    );
}

json_response(['ok' => true]);

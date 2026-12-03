<?php
/**
 * Cardly 2.0 — Google People API Endpoint & OAuth 2.0 Callback.
 *
 * Supports both popup (BroadcastChannel + storage event, COOP-safe) and
 * mobile redirect OAuth flows, plus CSRF-protected contact creation,
 * duplicate detection, and token revocation recovery.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/cardly_google_contacts.php';

header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Robots-Tag: noindex, nofollow');

$action = (string) ($_GET['action'] ?? $_POST['action'] ?? '');

/* ------------------------------------------------ 1. GET: Start OAuth Flow */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'auth') {
    if (!rate_limit_ip('cardly_gc_auth', 30, 600)) {
        http_response_code(429);
        echo 'Too many authorization attempts. Please wait a moment.';
        exit;
    }
    if (!cardly_gc_enabled()) {
        http_response_code(503);
        echo 'Google Contacts integration is not configured on this server.';
        exit;
    }
    $slug = preg_replace('/[^a-z0-9-]/', '', (string) ($_GET['slug'] ?? ''));
    $mode = (string) ($_GET['mode'] ?? 'popup');
    $k    = (string) ($_GET['k'] ?? '');
    $card = $slug !== '' ? cardly_load($slug) : null;
    if (!$card || !cardly_can_view($card, $k)) {
        http_response_code(404);
        echo 'Card not found.';
        exit;
    }
    $authUrl = cardly_gc_auth_url($slug, $mode, $k);
    if (!$authUrl) {
        http_response_code(503);
        echo 'Google Contacts credentials unavailable.';
        exit;
    }
    header('Location: ' . $authUrl);
    exit;
}

/* ------------------------------------------- 2. GET: Google OAuth Callback */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && (isset($_GET['code']) || isset($_GET['error']))) {
    $saved = $_SESSION['cardly_gc_oauth'] ?? null;
    unset($_SESSION['cardly_gc_oauth']);

    $slug = is_array($saved) ? (string) ($saved['slug'] ?? '') : '';
    $mode = is_array($saved) ? (string) ($saved['mode'] ?? 'popup') : 'popup';
    $k    = is_array($saved) ? (string) ($saved['k'] ?? '') : '';

    $finishOAuth = static function (bool $ok, string $errMsg) use ($slug, $mode, $k): never {
        if ($mode === 'redirect' && $slug !== '') {
            $back = cardly_link($slug . '/contact')
                . '?gc=' . ($ok ? 'authorized' : 'denied')
                . ($errMsg !== '' ? '&gc_err=' . rawurlencode($errMsg) : '')
                . ($k !== '' ? '&k=' . rawurlencode($k) : '');
            header('Location: ' . $back);
            exit;
        }
        $payload = json_html([
            'type'  => 'cardly-gc-auth',
            'ok'    => $ok,
            'slug'  => $slug,
            'error' => $errMsg,
            'ts'    => time(),
        ]);
        $backHref = $slug !== '' ? cardly_link($slug . '/contact') : cardly_link();
        header('Content-Type: text/html; charset=utf-8');
        echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<title>Google Contacts Authorization · Cardly</title>'
            . '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b101b;color:#f8fafc;font:15px/1.5 system-ui,sans-serif;text-align:center;padding:24px}.box{max-width:360px;padding:28px;border-radius:20px;background:#131b2e;border:1px solid rgba(255,255,255,.12)}a{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:999px;background:#2563eb;color:#fff;text-decoration:none;font-weight:600}</style>'
            . '</head><body><div class="box">'
            . '<h2>' . ($ok ? 'Google Contacts Connected' : 'Authorization Not Completed') . '</h2>'
            . '<p>' . e($ok ? 'Returning to Cardly to finish saving the contact…' : ($errMsg ?: 'Authorization was cancelled.')) . '</p>'
            . '<a href="' . eattr($backHref . ($ok ? '?gc=authorized' : '')) . '">Continue back to Cardly</a>'
            . '</div><script>(function(){var d=' . $payload . ';try{if(window.BroadcastChannel){var bc=new BroadcastChannel("cardly_gc_channel");bc.postMessage(d);bc.close();}}catch(e){}try{localStorage.setItem("cardly_gc_event",JSON.stringify(d));}catch(e){}try{if(window.opener&&!window.opener.closed){window.opener.postMessage(d,window.location.origin);}}catch(e){}setTimeout(function(){window.close();},350);})();</script></body></html>';
        exit;
    };

    if (!empty($_GET['error'])) {
        $reason = $_GET['error'] === 'access_denied'
            ? 'Google Contacts permission was declined.'
            : 'Google authorization could not be completed.';
        $finishOAuth(false, $reason);
    }

    $state = (string) ($_GET['state'] ?? '');
    if (!is_array($saved) || $state === '' || !hash_equals((string) ($saved['state'] ?? ''), $state)
        || (time() - (int) ($saved['at'] ?? 0)) > CARDLY_GOOGLE_CONTACTS_TTL) {
        $finishOAuth(false, 'Authorization session expired. Please try again.');
    }

    $code  = (string) ($_GET['code'] ?? '');
    $creds = cardly_gc_credentials();
    if ($code === '' || !$creds) {
        $finishOAuth(false, 'Authorization code missing.');
    }

    [$httpCode, $tok] = cardly_gc_http('POST', cardly_gc_api_base('token'), [
        'code'          => $code,
        'client_id'     => $creds['client_id'],
        'client_secret' => $creds['client_secret'],
        'redirect_uri'  => cardly_gc_redirect_uri(),
        'grant_type'    => 'authorization_code',
    ], null, true);

    if ($httpCode !== 200 || !is_array($tok) || empty($tok['access_token'])) {
        $finishOAuth(false, 'Could not exchange authorization code with Google.');
    }
    if (isset($tok['scope']) && !str_contains((string) $tok['scope'], 'contacts')) {
        $finishOAuth(false, 'Contacts permission was not granted. Please approve Contacts access to save.');
    }
    if (!cardly_gc_store_token($tok)) {
        $finishOAuth(false, 'Could not store secure session token.');
    }

    $finishOAuth(true, '');
}

/* --------------------------------------------------- 3. POST JSON Actions */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed.', 405);
}
if (!csrf_verify($_POST['csrf_token'] ?? null)) {
    json_error('Session token expired. Please refresh the page.', 403);
}

if ($action === 'status') {
    json_response([
        'ok'         => true,
        'enabled'    => cardly_gc_enabled(),
        'authorized' => cardly_gc_enabled() && cardly_gc_get_valid_token() !== null,
    ]);
}

if ($action === 'disconnect') {
    cardly_gc_clear_token();
    json_response(['ok' => true]);
}

if ($action === 'save') {
    if (!rate_limit('cardly_gc_save', 40, 600) || !rate_limit_ip('cardly_gc_save', 60, 600)) {
        json_error('Too many Google Contacts requests. Please wait a moment.', 429);
    }
    if (!cardly_gc_enabled()) {
        json_error('Google Contacts integration is not enabled on this server.', 503);
    }
    $slug  = preg_replace('/[^a-z0-9-]/', '', (string) ($_POST['slug'] ?? ''));
    $k     = (string) ($_POST['k'] ?? '');
    $force = ($_POST['force'] ?? '') === '1';

    $card = $slug !== '' ? cardly_load($slug) : null;
    if (!$card || !cardly_can_view($card, $k)) {
        json_error('Card not found.', 404);
    }

    if (!$force) {
        cardly_track_event($slug, 'save_attempt', 'google_contacts');
    }

    $res = cardly_gc_save_contact($card, $slug, $force);
    json_response($res, $res['ok'] ? 200 : (!empty($res['needsAuth']) ? 401 : 200));
}

json_error('Unknown action.', 400);

<?php
/**
 * Analytics beacon — records one pageview from the client (accurate even when
 * pages are served from the CDN cache, since JS still runs in the browser).
 *
 * @package Toolzy
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/cardly.php';      // loads config + cardly helpers
require_once __DIR__ . '/../includes/analytics.php';

header('Cache-Control: no-store, no-cache, must-revalidate');
http_response_code(204);

// Rate-limit tracking beacons per IP to prevent analytics inflation abuse.
if (!rate_limit_ip('track_beacon', 240, 60)) {
    exit;
}

$path  = (string) ($_GET['p'] ?? $_POST['p'] ?? '');
// Optional action name, e.g. "use:redact-pdf". Blank = ordinary pageview.
$event = (string) ($_GET['e'] ?? $_POST['e'] ?? '');
if ($path !== '') {
    analytics_log($_SERVER['HTTP_HOST'] ?? '', $path, $event);
}

// Cardly 2.0 structured per-card event tracking (privacy-safe; confirmed saves
// are NEVER accepted from unverified client beacons except native_bridge).
$cSlug = preg_replace('/[^a-z0-9-]/', '', (string) ($_GET['cs'] ?? $_POST['cs'] ?? ''));
$cType = (string) ($_GET['ct'] ?? $_POST['ct'] ?? '');
$cSub  = (string) ($_GET['csub'] ?? $_POST['csub'] ?? '');
if ($cSlug !== '' && $cType !== '') {
    // Security: clients cannot spoof save_confirmed for server-side integrations
    // (google_contacts and cardly_contacts are recorded strictly server-side!).
    if ($cType === 'save_confirmed' && $cSub !== 'native_bridge') {
        exit;
    }
    if (cardly_exists($cSlug)) {
        cardly_track_event($cSlug, $cType, $cSub);
    }
}

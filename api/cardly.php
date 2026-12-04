<?php
/**
 * Cardly API — create / save / upload / vcf.
 *
 * Auth model: no accounts. Creating a card mints a random edit token (shown to
 * the creator once, stored hashed). Editing/saving/uploading requires that token.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/cardly_auth.php';
require_once __DIR__ . '/../includes/analytics.php';
require_once __DIR__ . '/../includes/cardly_billing.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';

/* ------------------------------------------------------------ VCF (public) */
if ($action === 'vcf') {
    if (!rate_limit_ip('cardly_vcf', 120, 60)) {
        json_error('Too many requests. Please slow down.', 429);
    }
    $slug = preg_replace('/[^a-z0-9-]/', '', (string)($_GET['slug'] ?? ''));
    $card = cardly_load($slug);
    if (!$card || !cardly_can_view($card, (string) ($_GET['k'] ?? ''))) {
        json_error('Card not found', 404);
    }
    $card['slug'] = $slug;   // the URL + embedded photo are resolved from it
    // `inline=1` (used on iOS Safari & Android native preview) hands the vCard
    // straight to the Contacts app instead of parking it in Downloads.
    $inline = ($_GET['inline'] ?? '') === '1';
    $mime   = ($_GET['mime'] ?? '') === 'xvcard' ? 'text/x-vcard' : 'text/vcard';
    cardly_track_event($slug, 'vcf_download', $inline ? 'inline' : 'attachment');
    header('Content-Type: ' . $mime . '; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-cache');
    header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment')
        . '; filename="' . cardly_vcf_filename($card, $slug) . '"');
    echo cardly_vcf($card);
    exit;
}

/* ---------------------------------------------------- everything else = POST */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}
if (!csrf_verify($_POST['csrf_token'] ?? null)) {
    json_error('Invalid session token, please refresh and try again.', 403);
}

/* --------------------------------------------------- check username availability */
if ($action === 'check') {
    $u = strtolower(trim((string)($_POST['username'] ?? '')));
    if (!cardly_slug_valid($u)) {
        json_response(['ok' => true, 'available' => false, 'reason' => 'invalid']);
    }
    // Available unless a *saved* (published) card holds this username.
    json_response(['ok' => true, 'available' => !cardly_is_taken($u)]);
}

/* --------------------------------------------------------------------- create */
if ($action === 'create') {
    if (!rate_limit('cardly_create', 15, 3600) || !rate_limit_ip('cardly_create', 20, 3600)) {
        json_error('Too many cards created. Please try again later.', 429);
    }
    // When accounts are available, creating a card requires a signed-in user
    // (the trust upgrade). Before MySQL is configured this stays open (guest).
    $owner = cardly_current_user();
    if (cardly_accounts_enabled() && !$owner) {
        json_error('Please sign in to create a card.', 401);
    }
    if ($owner && !cardly_can_create_card(cardly_user_entitlements($owner), count(cardly_cards_for_user((int) $owner['id'])))) {
        json_response(['ok' => false, 'error' => 'Free includes 1 card. Pro gives you up to 5.', 'upgrade' => 'card_limit'], 402);
    }
    $tpl = (string)($_POST['template'] ?? 'default');
    if (!isset(cardly_templates()[$tpl])) {
        $tpl = 'default';
    }
    if ($owner && $tpl !== 'default') {
        $tpl = cardly_allowed_new_template(cardly_user_entitlements($owner), $tpl);
    }
    // Link keeps the chosen name visible + a short random suffix so it's
    // unique and unguessable, e.g. /shushant-a4f9. Falls back to the display
    // name if no explicit link name is given.
    $name = trim(mb_substr((string)($_POST['name'] ?? ''), 0, 80));
    $base = trim((string)($_POST['username'] ?? ''));
    if ($base === '') {
        $base = $name;
    }
    $u = cardly_slug_from($base);
    $card = cardly_blank($tpl);
    $card['name'] = $name;
    $card['createdAt'] = date('c');
    if ($owner) {
        $card['userId'] = (int) $owner['id'];
    }
    $token = bin2hex(random_bytes(16));
    $card['tokenHash'] = cardly_hash_token($token);
    if (!cardly_save($u, $card)) {
        json_error('Could not create the card. Please try again.', 500);
    }
    json_response(['ok' => true, 'slug' => $u, 'token' => $token,
        'editUrl' => cardly_link($u . '/edit') . '?k=' . $token,
        'viewUrl' => cardly_link($u)]);
}

/* Load + authorize for save/upload — by edit token OR account ownership. */
function cardly_authorize(): array
{
    $slug = preg_replace('/[^a-z0-9-]/', '', (string)($_POST['slug'] ?? ''));
    $token = (string)($_POST['token'] ?? '');
    $card = cardly_load($slug);
    if (!$card) {
        json_error('Card not found.', 404);
    }
    $user = cardly_current_user();
    $isOwner = $user && cardly_user_owns($card, (int) $user['id']);
    $hasToken = cardly_verify_token($card, $token);
    if (!$isOwner && !$hasToken) {
        json_error('You are not authorized to edit this card.', 403);
    }
    // A signed-in user editing their (unowned, token-held) card claims it.
    if ($user && $hasToken && empty($card['userId'])) {
        $card['userId'] = (int) $user['id'];
    }
    return [$slug, $card];
}

/** Sanitize incoming card JSON into a clean profile state (never touches token/slug/userId). */
function cardly_sanitize_incoming_profile(string $slug, array $card, array $incoming): array
{
    $s = static fn($v, $max = 200) => trim(mb_substr(strip_tags((string) $v), 0, $max));
    $url = static function ($v): string {
        $v = trim((string) $v);
        if ($v === '') {
            return '';
        }
        // Reject dangerous schemes before prepending https://
        if (preg_match('~^(javascript|data|vbscript|file):~i', $v)) {
            return '';
        }
        if (!preg_match('~^https?://~i', $v)) {
            $v = 'https://' . $v;
        }
        if (!filter_var($v, FILTER_VALIDATE_URL)) {
            return '';
        }
        $scheme = strtolower((string) parse_url($v, PHP_URL_SCHEME));
        return in_array($scheme, ['http', 'https'], true) ? mb_substr($v, 0, 300) : '';
    };
    // Media URLs must belong strictly to THIS card's media folder.
    $media = cardly_media_url($slug);
    $mediaUrl = static fn($v) => (is_string($v) && str_starts_with($v, $media) && !str_contains($v, '..')) ? $v : '';

    $tpl = (string) ($incoming['template'] ?? $card['template'] ?? 'default');
    if (!isset(cardly_templates()[$tpl])) {
        $tpl = $card['template'] ?? 'default';
    }

    $card['template']    = $tpl;
    $card['name']        = $s($incoming['name'] ?? '', 80);
    $card['designation'] = $s($incoming['designation'] ?? '', 100);
    $card['company']     = $s($incoming['company'] ?? '', 100);
    $rawTagline          = $s($incoming['tagline'] ?? '', 140);
    if ($rawTagline === '' && ($card['designation'] !== '' || $card['company'] !== '')) {
        $rawTagline = $card['designation'] !== '' && $card['company'] !== ''
            ? ($card['designation'] . ' @ ' . $card['company'])
            : ($card['designation'] ?: $card['company']);
    }
    $card['tagline']     = $rawTagline;
    $card['about']       = $s($incoming['about'] ?? '', 1200);
    $card['photo']       = $mediaUrl($incoming['photo'] ?? '');
    $card['cover']       = $mediaUrl($incoming['cover'] ?? '');
    $card['logo']        = $mediaUrl($incoming['logo'] ?? '');
    $card['portfolio']   = $url($incoming['portfolio'] ?? '');

    $inC = is_array($incoming['contact'] ?? null) ? $incoming['contact'] : [];
    $card['contact'] = [
        'phone'    => $s($inC['phone'] ?? '', 40),
        'phone2'   => $s($inC['phone2'] ?? '', 40),
        'email'    => filter_var(trim((string) ($inC['email'] ?? '')), FILTER_VALIDATE_EMAIL) ? trim((string) $inC['email']) : '',
        'whatsapp' => $s($inC['whatsapp'] ?? '', 40),
        'website'  => $url($inC['website'] ?? ''),
        'address'  => $s($inC['address'] ?? '', 200),
    ];

    $inS = is_array($incoming['socials'] ?? null) ? $incoming['socials'] : [];
    $card['socials'] = [];
    foreach (['instagram', 'linkedin', 'x', 'facebook', 'github', 'youtube', 'tiktok', 'spotify'] as $net) {
        $card['socials'][$net] = $url($inS[$net] ?? '');
    }

    if (array_key_exists('hideBranding', $incoming)) {
        $card['hideBranding'] = (bool) $incoming['hideBranding'];
    }

    $card['skills'] = array_values(array_filter(array_map(
        static fn($x) => $s($x, 40),
        array_slice((array) ($incoming['skills'] ?? []), 0, 30)
    )));

    $card['links'] = [];
    foreach (array_slice((array) ($incoming['links'] ?? []), 0, 20) as $lnk) {
        if (!is_array($lnk)) continue;
        $label = $s($lnk['label'] ?? '', 60);
        $href  = $url($lnk['url'] ?? '');
        if ($label !== '' && $href !== '') {
            $card['links'][] = ['label' => $label, 'url' => $href];
        }
    }

    $card['gallery'] = array_values(array_filter(array_map(
        $mediaUrl,
        array_slice((array) ($incoming['gallery'] ?? []), 0, 24)
    )));

    $defaultSections = ['about' => true, 'contact' => true, 'socials' => true, 'skills' => true, 'links' => true, 'portfolio' => true, 'gallery' => true, 'map' => true, 'qr' => true];
    $card['sections'] = array_merge($defaultSections, is_array($card['sections'] ?? null) ? $card['sections'] : []);
    $inSec = (array) ($incoming['sections'] ?? []);
    foreach (array_keys($card['sections']) as $k) {
        if (array_key_exists($k, $inSec)) {
            $card['sections'][$k] = !empty($inSec[$k]);
        }
    }

    // Sharing: a card is private until its owner turns sharing on. Cards
    // from before the switch existed keep their (shared) state.
    $card['shared'] = array_key_exists('shared', $incoming)
        ? (bool) $incoming['shared'] : ($card['shared'] ?? true);
    // Search listing: opt-in, and only ever applies to a shared card.
    $card['discoverable'] = $card['shared'] && (array_key_exists('discoverable', $incoming)
        ? (bool) $incoming['discoverable'] : ($card['discoverable'] ?? false));

    return $card;
}

/* ----------------------------------------------------------------------- save */
if ($action === 'save') {
    if (!rate_limit('cardly_save', 120, 3600) || !rate_limit_ip('cardly_save', 200, 3600)) {
        json_error('Too many saves. Slow down a moment.', 429);
    }
    [$slug, $card] = cardly_authorize();
    $incoming = json_decode((string)($_POST['card'] ?? ''), true);
    if (!is_array($incoming)) {
        json_error('Invalid card data.');
    }

    if (!cardly_owner_can_edit($card, $slug)) {
        json_response(['ok' => false, 'error' => 'This card is read-only on the Free plan.', 'upgrade' => 'card_limit'], 402);
    }
    $planEnt = cardly_owner_entitlements($card);
    $before = $card;
    $gated = cardly_apply_card_gates($planEnt, $before, cardly_sanitize_incoming_profile($slug, $card, $incoming));
    $card = $gated['card'];

    // A real save publishes the card — from now on it holds its username.
    $card['published'] = true;
    // Remember the first publish once (used for activation numbers). Never taken from the client.
    // Cards already published before this existed keep no date, so they aren't counted as new.
    if ((string) ($before['firstPublishedAt'] ?? '') !== '') {
        $card['firstPublishedAt'] = (string) $before['firstPublishedAt'];
    } elseif (empty($before['published'])) {
        $card['firstPublishedAt'] = gmdate('c');
    }

    if (!cardly_save($slug, $card)) {
        json_error('Could not save. Please try again.', 500);
    }

    // Save layout configuration separately (single source of truth preserved).
    $savedLayout = null;
    if (!empty($_POST['layout'])) {
        $inLayout = json_decode((string) $_POST['layout'], true);
        if (is_array($inLayout)) {
            $savedLayout = cardly_save_layout($slug, cardly_gate_layout($planEnt, $before, $inLayout), $card, true);
        }
    } else {
        cardly_clear_draft($slug);
    }

    // Refresh the social share image so a freshly-saved card previews correctly
    // the moment it is shared (best-effort; never blocks the save response).
    $card['slug'] = $slug;
    if (cardly_is_shared($card)) {
        @cardly_og_render($slug, $card, cardly_og_path($slug));
    } else {
        // The share image shows name, photo and tagline: a private card has none.
        @unlink(cardly_og_path($slug));
    }
    // Ping IndexNow so search engines crawl a shared, listed card within
    // minutes. Private and unlisted cards are never sent.
    if (cardly_card_discoverable($card)) {
        cardly_indexnow_submit([cardly_link($slug)]);
    }
    json_response([
        'ok'      => true,
        'blocked' => $gated['blocked'],
        'viewUrl' => cardly_link($slug),
        'shared'  => cardly_is_shared($card),
        'card'    => cardly_public($card, $slug),
        'layout'  => $savedLayout ?: cardly_load_layout($slug, $card),
    ]);
}

/* --------------------------------------------------------------- save_layout */
if ($action === 'save_layout') {
    if (!rate_limit('cardly_save', 180, 3600) || !rate_limit_ip('cardly_save', 250, 3600)) {
        json_error('Too many layout updates. Slow down a moment.', 429);
    }
    [$slug, $card] = cardly_authorize();
    $inLayout = json_decode((string) ($_POST['layout'] ?? ''), true);
    if (!is_array($inLayout)) {
        json_error('Invalid layout configuration.');
    }
    if (!cardly_owner_can_edit($card, $slug)) {
        json_response(['ok' => false, 'error' => 'This card is read-only on the Free plan.', 'upgrade' => 'card_limit'], 402);
    }
    $saved = cardly_save_layout($slug, cardly_gate_layout(cardly_owner_entitlements($card), $card, $inLayout), $card, false);
    json_response(['ok' => true, 'layout' => $saved]);
}

/* ---------------------------------------------------------------- save_draft */
if ($action === 'save_draft') {
    if (!rate_limit('cardly_draft', 360, 3600) || !rate_limit_ip('cardly_draft', 480, 3600)) {
        json_error('Draft auto-save rate limit reached.', 429);
    }
    [$slug, $card] = cardly_authorize();
    $inCard   = json_decode((string) ($_POST['card'] ?? '{}'), true);
    $inLayout = json_decode((string) ($_POST['layout'] ?? '{}'), true);
    if (!is_array($inCard) || !is_array($inLayout)) {
        json_error('Invalid draft payload.');
    }
    $cleanProfileDraft = cardly_public(cardly_sanitize_incoming_profile($slug, $card, $inCard), $slug);
    $ok = cardly_save_draft($slug, $cleanProfileDraft, $inLayout);
    json_response(['ok' => $ok, 'savedAt' => date('c')]);
}

/* ------------------------------------------------------------- discard_draft */
if ($action === 'discard_draft') {
    [$slug, $card] = cardly_authorize();
    cardly_clear_draft($slug);
    json_response([
        'ok'     => true,
        'card'   => cardly_public($card, $slug),
        'layout' => cardly_load_layout($slug, $card),
    ]);
}

/* -------------------------------------------------------------- reset_layout */
if ($action === 'reset_layout') {
    [$slug, $card] = cardly_authorize();
    $dim = trim((string) ($_POST['dimension'] ?? ''));
    $saved = cardly_reset_layout($slug, $dim !== '' ? $dim : null, $card);
    json_response(['ok' => true, 'layout' => $saved]);
}

/* --------------------------------------------------------------- delete_card */
if ($action === 'delete_card') {
    if (!rate_limit_ip('cardly_delete', 20, 3600)) {
        json_error('Too many delete attempts.', 429);
    }
    [$slug, $card] = cardly_authorize();
    if (!cardly_delete($slug)) {
        json_error('Could not delete card.', 500);
    }
    json_response(['ok' => true]);
}

/* ------------------------------------------------------------ card_analytics */
if ($action === 'card_analytics') {
    [$slug, $card] = cardly_authorize();
    $days = max(7, min(90, (int) ($_POST['days'] ?? 30)));
    json_response(['ok' => true, 'analytics' => cardly_card_analytics($slug, $days)]);
}

/* --------------------------------------------------------------------- upload */
if ($action === 'upload') {
    if (!rate_limit('cardly_upload', 60, 3600) || !rate_limit_ip('cardly_upload', 80, 3600)) {
        json_error('Too many uploads. Please wait a moment.', 429);
    }
    [$slug, $card] = cardly_authorize();
    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        json_error('No file uploaded.');
    }
    if ($_FILES['file']['size'] > 8 * 1024 * 1024) {
        json_error('Image too large (max 8 MB).');
    }
    $tmp = $_FILES['file']['tmp_name'];
    $info = @getimagesize($tmp);
    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'jpg'];
    if (!$info || !isset($allowed[$info['mime']])) {
        json_error('Only JPG, PNG, WebP or GIF images are allowed.');
    }
    $kind = preg_replace('/[^a-z]/', '', (string)($_POST['kind'] ?? 'gallery'));
    if (!in_array($kind, ['photo', 'cover', 'logo', 'gallery'], true)) {
        $kind = 'gallery';
    }
    $maxW = match ($kind) {
        'photo' => 640,
        'logo'  => 512,
        default => 1600,
    };

    $dir = UPLOADS_PATH . '/cardly/media/' . $slug;
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $ext = $allowed[$info['mime']];
    $fname = $kind . '-' . bin2hex(random_bytes(6)) . '.' . $ext;
    $dest = $dir . '/' . $fname;

    if (!cardly_resize_save($tmp, $dest, $info, $maxW)) {
        json_error('Could not process the image.', 500);
    }
    json_response(['ok' => true, 'url' => cardly_media_url($slug) . '/' . $fname]);
}

json_error('Unknown action.', 400);

/** Resize (cap width) and save an uploaded image using GD (preserving PNG/WebP alpha). */
function cardly_resize_save(string $src, string $dest, array $info, int $maxW): bool
{
    [$w, $h] = $info;
    $mime = $info['mime'];
    $img = match ($mime) {
        'image/jpeg' => @imagecreatefromjpeg($src),
        'image/png'  => @imagecreatefrompng($src),
        'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($src) : false,
        'image/gif'  => @imagecreatefromgif($src),
        default      => false,
    };
    if (!$img) return false;
    $scale = $w > $maxW ? $maxW / $w : 1;
    $nw = max(1, (int) round($w * $scale));
    $nh = max(1, (int) round($h * $scale));
    $dst = imagecreatetruecolor($nw, $nh);
    if (str_ends_with($dest, '.png') || str_ends_with($dest, '.webp')) {
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        $transparent = imagecolorallocatealpha($dst, 0, 0, 0, 127);
        imagefilledrectangle($dst, 0, 0, $nw, $nh, $transparent);
    }
    imagecopyresampled($dst, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
    $ok = str_ends_with($dest, '.png') ? imagepng($dst, $dest, 8)
        : (str_ends_with($dest, '.webp') && function_exists('imagewebp') ? imagewebp($dst, $dest, 82)
        : imagejpeg($dst, $dest, 85));
    // No imagedestroy(): GD images are objects freed automatically since PHP 8.0,
    // and the call is deprecated in 8.5.
    return (bool) $ok;
}

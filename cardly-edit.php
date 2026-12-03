<?php
/**
 * Cardly — builder (create + edit). Shell that boots assets/js/cardly.js.
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_auth.php';

$slug = preg_replace('/[^a-z0-9-]/', '', (string)($_GET['slug'] ?? ''));
$mode = $slug !== '' ? 'edit' : 'new';
$token = (string)($_GET['k'] ?? '');
$preTemplate = preg_replace('/[^a-z]/', '', (string)($_GET['t'] ?? ''));

$user = cardly_current_user();

// Creating a new card requires an account once accounts are available.
if ($mode === 'new' && cardly_accounts_enabled() && !$user) {
    $back = '/cardly/new' . ($preTemplate ? '?t=' . $preTemplate : '');
    header('Location: ' . cardly_link('login') . '?next=' . rawurlencode($back));
    exit;
}

$card = null;
$layout = null;
$draft = null;
$isOwner = false;
if ($mode === 'edit') {
    $raw = cardly_load($slug);
    if (!$raw) {
        http_response_code(404);
        require __DIR__ . '/404.php';
        exit;
    }
    $isOwner  = (bool) ($user && cardly_user_owns($raw, (int) $user['id']));
    $hasToken = cardly_verify_token($raw, $token);
    // A signed-in user opening their own card via its secret link claims it.
    if ($user && $hasToken && empty($raw['userId'])) {
        cardly_claim($slug, (int) $user['id']);
        $isOwner = true;
    }
    // No token and not the owner → require sign-in (accounts mode only) or 403 in guest mode.
    if (!$hasToken && !$isOwner) {
        if (cardly_accounts_enabled()) {
            header('Location: ' . cardly_link('login') . '?next=' . rawurlencode('/cardly/' . $slug . '/edit'));
            exit;
        }
        http_response_code(403);
        require __DIR__ . '/404.php';
        exit;
    }
    $card   = cardly_public($raw, $slug);
    $layout = cardly_load_layout($slug, $raw);
    $draft  = cardly_load_draft($slug);
}

$boot = [
    'mode'        => $mode,
    'slug'        => $slug,
    'token'       => $token,
    'isOwner'     => $isOwner || (bool) $user,
    'card'        => $card ?: cardly_public(cardly_blank($preTemplate ?: 'default'), ''),
    'layout'      => $layout ?: cardly_default_layout(),
    'draft'       => $draft,
    'templates'   => cardly_templates(),
    'dimensions'  => cardly_dimensions_catalog(),
    'themes'      => cardly_theme_presets(),
    'fonts'       => cardly_font_presets(),
    'csrf'        => csrf_token(),
    'base'        => SITE_URL,
    'cardlyBase'  => rtrim(cardly_link(), '/'),
    'preTemplate' => $preTemplate,
];

$page = [
    'title'           => ($mode === 'edit' ? 'Edit your card' : 'Create your card') . ' · Cardly 2.0 | ' . SITE_NAME,
    'description'     => 'Design your multi-dimensional digital business card with Cardly Dimensions.',
    'canonical'       => cardly_link('new'),
    'noindex'         => true,
    'is_cardly'       => true,
    'load_lib'        => true,
    'load_dimensions' => true,
    'cardly_js'       => 'cardly.js',
    'body_class'      => 'cardly-builder-page',
];

require __DIR__ . '/includes/header.php';
?>
<div class="container">
  <div class="cardly-builder" id="cardlyRoot" data-boot='<?= json_html($boot) ?>'>
    <div class="text-center" style="padding:60px"><div class="spinner" style="margin:0 auto"></div><p class="muted mt-4">Loading builder…</p></div>
  </div>
</div>
<?php require __DIR__ . '/includes/footer.php'; ?>

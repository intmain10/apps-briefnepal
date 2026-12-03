<?php
/**
 * Cardly 2.0 — Authenticated Contacts & Networking Dashboard (/contacts).
 *
 * Manage saved Cardly profiles, search & filter, organize into custom groups,
 * add private notes, star favorites, resolve duplicates, export (.vcf / .csv),
 * and exchange digital business cards.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_contacts.php';

if (!cardly_accounts_enabled()) {
    $page = ['title' => 'Contacts · Cardly | ' . SITE_NAME, 'noindex' => true, 'is_cardly' => true];
    require __DIR__ . '/includes/header.php';
    echo '<div class="cardly-auth"><div class="cardly-auth__card"><h1>Contacts Dashboard</h1>'
        . '<p class="muted">Cardly Contacts requires user accounts (database connection).</p>'
        . '<a class="btn btn--primary cardly-auth__btn" href="' . eattr(cardly_link()) . '">Back to Cardly</a></div></div>';
    require __DIR__ . '/includes/footer.php';
    exit;
}

if (!cardly_is_logged_in()) {
    header('Location: ' . cardly_link('login') . '?next=' . rawurlencode('/cardly/contacts'));
    exit;
}

header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex, nofollow');

$user = cardly_current_user();
$uid  = (int) $user['id'];
$initialData = cardly_contacts_dashboard_data($uid);
$myCards = cardly_cards_for_user($uid);
$mySharedCards = array_values(array_filter($myCards, static fn($c) => !empty($c['shared'])));

$boot = [
    'base'          => SITE_URL,
    'cardlyBase'    => rtrim(cardly_link(), '/'),
    'csrf'          => csrf_token(),
    'initial'       => $initialData,
    'mySharedCards' => array_map(static fn($c) => ['slug' => $c['slug'], 'name' => $c['name'] ?: $c['slug']], $mySharedCards),
];

$page = [
    'title'           => 'Contacts Dashboard · Cardly | ' . SITE_NAME,
    'description'     => 'Manage your saved Cardly contacts, groups, private notes, and card exchanges.',
    'canonical'       => cardly_link('contacts'),
    'noindex'         => true,
    'is_cardly'       => true,
    'load_dimensions' => true,
    'cardly_js'       => 'cardly-contacts.js',
];

require __DIR__ . '/includes/header.php';
?>
<div class="cardly-dash c2-contacts-wrap" id="cardlyContactsRoot" data-boot='<?= json_html($boot) ?>'>
  <!-- Workspace Header -->
  <div class="cardly-dash__head">
    <div>
      <nav class="c2-ws-nav" aria-label="Cardly workspace">
        <a class="c2-ws-tab" href="<?= eattr(cardly_link('dashboard')) ?>">My Cards</a>
        <a class="c2-ws-tab is-active" href="<?= eattr(cardly_link('contacts')) ?>" aria-current="page">Contacts</a>
        <a class="c2-ws-tab" href="<?= eattr(cardly_link('discover')) ?>">Discover</a>
      </nav>
      <h1>Cardly Contacts</h1>
      <p class="muted">Your intelligent digital network — always up to date and privacy-aware.</p>
    </div>
    <div class="cardly-dash__actions" style="flex-wrap:wrap">
      <button type="button" class="btn btn--ghost btn--sm" id="ccBtnExchange">Exchange Card</button>
      <a class="btn btn--ghost btn--sm" href="<?= eattr(url('api/cardly-contacts.php') . '?action=export&format=vcf&csrf_token=' . rawurlencode(csrf_token())) ?>">Export .VCF</a>
      <a class="btn btn--ghost btn--sm" href="<?= eattr(url('api/cardly-contacts.php') . '?action=export&format=csv&csrf_token=' . rawurlencode(csrf_token())) ?>">Export .CSV</a>
      <button type="button" class="btn btn--primary btn--sm" id="ccBtnAdd">+ Add Contact</button>
    </div>
  </div>

  <!-- Skeleton Initial Mount (replaced immediately by cardly-contacts.js) -->
  <div class="c2-contacts-layout" id="ccWorkspace">
    <div class="c2-skeleton-grid" aria-busy="true">
      <div class="c2-skel-card"></div>
      <div class="c2-skel-card"></div>
      <div class="c2-skel-card"></div>
    </div>
  </div>
</div>
<?php require __DIR__ . '/includes/footer.php'; ?>

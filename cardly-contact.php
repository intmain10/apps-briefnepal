<?php
/**
 * Cardly 2.0 — Smart Contact Preview & Platform-Aware Save Hub.
 *
 * Allows visitors to review a card's details and save via the fastest
 * platform-supported path: Phone Contacts (iOS Safari inline / Android /
 * Native Bridge), Google Contacts (People API OAuth), Cardly Contacts,
 * Mutual Card Exchange, or universal .vcf download.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_google_contacts.php';
require_once __DIR__ . '/includes/cardly_contacts.php';

$slug   = preg_replace('/[^a-z0-9-]/', '', (string) ($_GET['slug'] ?? ''));
$kToken = (string) ($_GET['k'] ?? '');
$rawCard = cardly_load($slug);

if (!$rawCard || !cardly_can_view($rawCard, $kToken)) {
    http_response_code(404);
    require __DIR__ . '/404.php';
    exit;
}

if (!cardly_is_shared($rawCard)) {
    header('Cache-Control: private, no-store');
}
header('X-Robots-Tag: noindex, nofollow');

$card = cardly_public($rawCard, $slug);
$tpl  = cardly_template($card['template'] ?? 'default');
[$a1, $a2] = $tpl['accent'];
$sec  = $card['sections'] ?? [];
$c    = !empty($sec['contact']) ? ($card['contact'] ?? []) : [];
$name = $card['name'] ?: ucfirst($slug);
$cardUrl = cardly_link($slug);
$qrUrl   = $cardUrl . '?src=qr';
$vcfUrl  = url('api/cardly.php') . '?action=vcf&slug=' . rawurlencode($slug) . ($kToken !== '' ? '&k=' . rawurlencode($kToken) : '');

$jobTitle = trim((string) ($card['designation'] ?? ''));
$company  = trim((string) ($card['company'] ?? ''));
if ($jobTitle === '' && !empty($card['tagline'])) {
    [$jobTitle, $parsedComp] = cardly_role_company((string) $card['tagline']);
    if ($company === '') $company = $parsedComp;
}
$socials = !empty($sec['socials']) ? array_filter($card['socials'] ?? []) : [];

if (!function_exists('cxc_private')) {
    function cxc_private(string $href, string $shown): string
    {
        return ' href="#" rel="nofollow" data-cx-to="' . eattr(base64_encode($href)) . '"'
            . ' data-cx-val="' . eattr(base64_encode($shown)) . '"';
    }
}
if (!function_exists('cxc_pretty')) {
    function cxc_pretty(string $url): string
    {
        return rtrim((string) preg_replace('~^https?://(www\.)?~i', '', trim($url)), '/');
    }
}

$socialMeta = [
    'linkedin'  => ['LinkedIn',  '#0A66C2', '#fff'],
    'instagram' => ['Instagram', '#d62976', '#fff'],
    'github'    => ['GitHub',    '#f0f6fc', '#161b22'],
    'x'         => ['X',         '#f5f5f5', '#111'],
    'youtube'   => ['YouTube',   '#FF0000', '#fff'],
    'spotify'   => ['Spotify',   '#1DB954', '#fff'],
    'facebook'  => ['Facebook',  '#1877F2', '#fff'],
];

$rows = [];
if (!empty($sec['contact'])) {
    if (!empty($c['phone'])) {
        $rows[] = ['Primary Phone', $c['phone'], 'tel:' . preg_replace('/[^0-9+]/', '', $c['phone']), 'phone', true];
    }
    if (!empty($c['phone2'])) {
        $rows[] = ['Secondary Phone', $c['phone2'], 'tel:' . preg_replace('/[^0-9+]/', '', $c['phone2']), 'phone', true];
    }
    if (!empty($c['whatsapp'])) {
        $wa = preg_replace('/[^0-9]/', '', $c['whatsapp']);
        $rows[] = ['WhatsApp', $c['whatsapp'], 'https://wa.me/' . $wa, 'phone', true];
    }
    if (!empty($c['email'])) {
        $rows[] = ['Email', $c['email'], 'mailto:' . $c['email'], 'link', true];
    }
    if (!empty($c['website'])) {
        $rows[] = ['Website', cxc_pretty($c['website']), $c['website'], 'laptop', false];
    }
    if (!empty($c['address'])) {
        $rows[] = ['Location', $c['address'], '', 'home', false];
    }
}
if (!empty($sec['portfolio']) && !empty($card['portfolio'])) {
    $rows[] = ['Portfolio', cxc_pretty($card['portfolio']), $card['portfolio'], 'briefcase', false];
}

// Viewer state for Smart Save
$viewer = cardly_current_user();
$mySharedCards = [];
$alreadyInCardly = false;
if ($viewer) {
    $alreadyInCardly = cardly_contact_is_saved((int) $viewer['id'], $slug);
    foreach (cardly_cards_for_user((int) $viewer['id']) as $uc) {
        if (!empty($uc['shared']) && $uc['slug'] !== $slug) {
            $mySharedCards[] = ['slug' => $uc['slug'], 'name' => $uc['name'] ?: $uc['slug']];
        }
    }
}

$bootCard = cardly_public_visible_only($rawCard, $slug);
$maskedContactB64 = base64_encode(json_encode($bootCard['contact'] ?? []) ?: '{}');
$bootCard['contact'] = [
    'phone'    => '',
    'phone2'   => '',
    'email'    => '',
    'whatsapp' => '',
    'website'  => $bootCard['contact']['website'] ?? '',
    'address'  => $bootCard['contact']['address'] ?? '',
];

$contactBoot = [
    'base'             => SITE_URL,
    'cardlyBase'       => rtrim(cardly_link(), '/'),
    'csrf'             => csrf_token(),
    'slug'             => $slug,
    'k'                => $kToken,
    'cardUrl'          => $cardUrl,
    'qrUrl'            => $qrUrl,
    'vcfUrl'           => $vcfUrl,
    'card'             => $bootCard,
    'contactB64'       => $maskedContactB64,
    'googleEnabled'    => cardly_gc_enabled(),
    'googleAuthorized' => cardly_gc_enabled() && cardly_gc_get_valid_token() !== null,
    'accountsEnabled'  => cardly_accounts_enabled(),
    'isLoggedIn'       => $viewer !== null,
    'alreadyInCardly'  => $alreadyInCardly,
    'mySharedCards'    => $mySharedCards,
];

$page = [
    'title'           => 'Save ' . $name . ' to Contacts | Cardly',
    'description'     => 'Review ' . $name . '’s details and save them to Phone Contacts, Google Contacts, or Cardly.',
    'canonical'       => $cardUrl,
    'image'           => $card['photo'] ?: $card['cover'],
    'bare'            => true,
    'is_cardly'       => true,
    'load_lib'        => true,
    'load_dimensions' => true,
    'extra_js'        => ['cardly-smart-save.js'],
    'noindex'         => true,
    'cardly_js'       => 'cardly-contact.js',
    'body_class'      => 'cardly-page',
    'head_extra'      => '<link rel="stylesheet" href="' . eattr(url('assets/css/cardly-contact.css?v=' . OMNITOOLS_VERSION)) . '">',
];

require __DIR__ . '/includes/header.php';
?>
<div class="cxc" style="--c1:<?= eattr($a1) ?>;--c2:<?= eattr($a2) ?>;padding-bottom:44px"
     data-card-url="<?= eattr($cardUrl) ?>" data-qr-url="<?= eattr($qrUrl) ?>" data-vcf="<?= eattr($vcfUrl) ?>"
     data-boot='<?= json_html($contactBoot) ?>'>

  <header class="cxc__bar">
    <a class="cxc__back" href="<?= eattr($cardUrl . ($kToken !== '' ? '?k=' . rawurlencode($kToken) : '')) ?>">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
      <span>Back to card</span>
    </a>
    <span class="cxc__wm">CARDLY</span>
  </header>

  <section class="cxc__card">
    <div class="cxc__card-bar">
      <span>Digital Identity</span>
      <span><?= e(preg_replace('~^https?://~', '', $cardUrl)) ?></span>
    </div>
    <div class="cxc__card-main">
      <div class="cxc__id">
        <?php if ($card['photo']): ?>
          <img class="cxc__avatar" src="<?= eattr($card['photo']) ?>" alt="<?= eattr($name) ?>" width="76" height="76">
        <?php else: ?>
          <span class="cxc__avatar cxc__avatar--mono"><?= e(mb_strtoupper(mb_substr($name, 0, 1))) ?></span>
        <?php endif; ?>
        <div class="cxc__id-tx">
          <b class="cxc__id-name"><?= e($name) ?></b>
          <?php if ($jobTitle): ?><span class="cxc__id-role"><?= e($jobTitle) ?></span><?php endif; ?>
          <?php if ($company): ?><span class="cxc__id-org"><?= e($company) ?></span><?php endif; ?>
        </div>
      </div>
      <div class="cxc__qr">
        <div class="cxc__qr-code" id="cxcQr"></div>
        <small>Scan to connect</small>
      </div>
    </div>
  </section>

  <!-- Platform-Aware Smart Save Contact Options -->
  <section class="cxc__sec" aria-label="Save contact options">
    <h2>Save Contact</h2>
    <div id="cxcSmartSave">
      <a class="cxc__save" href="<?= eattr($vcfUrl) ?>" download>Download Contact File (.vcf)</a>
    </div>
  </section>

  <?php if (!empty($sec['about']) && $card['about']): ?>
    <section class="cxc__sec">
      <h2>Biography</h2>
      <p class="cxc__about"><?= e($card['about']) ?></p>
    </section>
  <?php endif; ?>

  <?php if ($rows): ?>
    <section class="cxc__sec">
      <h2>Contact Details</h2>
      <div class="cxc__rows">
        <?php foreach ($rows as [$label, $value, $href, $icon, $private]): ?>
          <?php if ($href === ''): ?>
            <div class="cxc__row">
              <span class="cxc__row-ic"><?= cardly_icon_svg($icon) ?></span>
              <span class="cxc__row-tx"><small><?= e($label) ?></small><b><?= e($value) ?></b></span>
            </div>
          <?php else: ?>
            <a class="cxc__row"<?= $private
                ? cxc_private($href, $value)
                : ' href="' . eattr($href) . '" target="_blank" rel="noopener"' ?>>
              <span class="cxc__row-ic"><?= cardly_icon_svg($icon) ?></span>
              <span class="cxc__row-tx"><small><?= e($label) ?></small>
                <?php if ($private): ?><b class="is-masked">•••••••</b><?php else: ?><b><?= e($value) ?></b><?php endif; ?>
              </span>
              <span class="cxc__row-ch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
            </a>
          <?php endif; ?>
        <?php endforeach; ?>
      </div>
    </section>
  <?php endif; ?>

  <?php if ($socials): ?>
    <section class="cxc__sec">
      <h2>Social Profiles</h2>
      <div class="cxc__rows">
        <?php foreach ($socialMeta as $net => [$brand, $bg, $fg]): if (!empty($socials[$net])): ?>
          <a class="cxc__row" href="<?= eattr($socials[$net]) ?>" target="_blank" rel="noopener me">
            <span class="cxc__row-ic" style="background:<?= eattr($bg) ?>;color:<?= eattr($fg) ?>"><?= cardly_social_svg($net) ?></span>
            <span class="cxc__row-tx"><small><?= e($brand) ?></small><b><?= e(cxc_pretty($socials[$net])) ?></b></span>
            <span class="cxc__row-ch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
          </a>
        <?php endif; endforeach; ?>
      </div>
    </section>
  <?php endif; ?>

  <div class="cxc__mini">
    <button class="cxc__minibtn" id="cxcShare" type="button">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>
      Share card
    </button>
    <button class="cxc__minibtn" id="cxcCopy" type="button">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H5.5A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15"/></svg>
      Copy link
    </button>
  </div>

  <p class="cxc__note">Saving via vCard requires no Cardly account. Google Contacts &amp; Cardly Contacts ask your explicit permission first.</p>

  <div class="cxc__foot">Made with <b>Cardly</b> · One Identity. Multiple Dimensions.</div>
</div>
<?php require __DIR__ . '/includes/footer.php'; ?>

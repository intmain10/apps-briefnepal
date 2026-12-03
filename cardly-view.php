<?php
/**
 * Cardly 2.0 — Public Multi-Dimensional Card Page (SEO/GEO + Smart Contact).
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_google_contacts.php';
require_once __DIR__ . '/includes/cardly_contacts.php';

$slug = preg_replace('/[^a-z0-9-]/', '', (string) ($_GET['slug'] ?? ''));
$kToken = (string) ($_GET['k'] ?? '');
$rawCard = cardly_load($slug);

// Private cards answer exactly like missing ones, so a private card's
// existence can't be probed either.
if (!$rawCard || !cardly_can_view($rawCard, $kToken)) {
    http_response_code(404);
    require __DIR__ . '/404.php';
    exit;
}

$card   = cardly_public($rawCard, $slug);
$layout = cardly_load_layout($slug, $rawCard);

// Active dimension: ?dim=<key> override if valid, else owner's defaultDimension.
$dimCatalog = cardly_dimensions_catalog();
$reqDim = (string) ($_GET['dim'] ?? '');
$initialDim = isset($dimCatalog[$reqDim]) ? $reqDim : (string) ($layout['defaultDimension'] ?? 'mobile_9_16');

// Server-side privacy-safe analytics: impression, dimension view, and QR scan (?src=qr).
$isPrivate = !cardly_is_shared($rawCard);
if (!$isPrivate && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
    cardly_track_event($slug, 'impression');
    cardly_track_event($slug, 'dim_view', $initialDim);
    if (($_GET['src'] ?? '') === 'qr') {
        cardly_track_event($slug, 'qr_scan');
    }
}

$tpl = cardly_template($card['template'] ?? 'default');
[$a1, $a2] = $tpl['accent'];
if (!empty($layout['globalStyle']['accentColor'])) {
    $a1 = $layout['globalStyle']['accentColor'];
}
$sec = $card['sections'] ?? [];
$name = $card['name'] ?: ucfirst($slug);
$cardUrl = cardly_link($slug);
$qrUrl   = $cardUrl . '?src=qr';
$vcfUrl  = url('api/cardly.php') . '?action=vcf&slug=' . rawurlencode($slug) . ($kToken !== '' ? '&k=' . rawurlencode($kToken) : '');
$hero = $card['photo'] ?: $card['cover'];

// Split name so the last word can carry the accent gradient.
$parts = preg_split('/\s+/', trim($name)) ?: [$name];
$lastWord = count($parts) > 1 ? array_pop($parts) : '';
$firstPart = implode(' ', $parts);

$socialDefs = ['instagram', 'spotify', 'youtube', 'linkedin', 'x', 'facebook', 'github'];
$socials = array_filter($card['socials'] ?? []);
$cta = cardly_cta($card);

if ($isPrivate) {
    header('Cache-Control: private, no-store');
    header('X-Robots-Tag: noindex, nofollow');
} elseif (!cardly_card_discoverable($rawCard)) {
    header('X-Robots-Tag: noindex, nofollow');
}

$shareImage = ($isPrivate ? null : cardly_og_ensure($slug, $card))
    ?: ($card['cover'] ?: ($card['photo'] ?: url('assets/images/og-default.png')));

// ---- SEO / GEO / AIO: make this the definitive result for the person's name.
$jobTitle = trim((string) ($card['designation'] ?? ''));
$company  = trim((string) ($card['company'] ?? ''));
$tagline  = trim((string) ($card['tagline'] ?? ''));
if ($jobTitle === '' && $tagline !== '') {
    [$jobTitle, $parsedComp] = cardly_role_company($tagline);
    if ($company === '') $company = $parsedComp;
}
$location = (!empty($sec['contact'])) ? trim((string) ($card['contact']['address'] ?? '')) : '';

$summary = (!empty($sec['about']) && !empty($card['about']))
    ? $card['about']
    : rtrim($name . ($tagline ? ' — ' . $tagline : '') . '.', '.') . '.'
      . ' Save contact, connect and follow on ' . $name . '’s Cardly digital card.';

$sameAs = !empty($sec['socials']) ? array_values($socials) : [];
if (!empty($sec['contact']) && !empty($card['contact']['website'])) {
    $sameAs[] = $card['contact']['website'];
}
if (!empty($sec['portfolio']) && !empty($card['portfolio'])) {
    $sameAs[] = $card['portfolio'];
}

$person = [
    '@type'            => 'Person',
    '@id'              => $cardUrl . '#person',
    'name'             => $name,
    'url'              => $cardUrl,
    'mainEntityOfPage' => $cardUrl,
];
if ($jobTitle) {
    $person['jobTitle'] = $jobTitle;
    $person['hasOccupation'] = ['@type' => 'Occupation', 'name' => $jobTitle];
}
if ($company) {
    $org = ['@type' => 'Organization', 'name' => $company];
    if (!empty($card['logo'])) $org['logo'] = $card['logo'];
    $person['worksFor'] = $org;
}
$person['description'] = $summary;
if ($card['photo'])   $person['image'] = ['@type' => 'ImageObject', 'url' => $card['photo']];
if ($location)        $person['address'] = ['@type' => 'PostalAddress', 'streetAddress' => $location];
if (!empty($sec['skills']) && !empty($card['skills'])) $person['knowsAbout'] = array_values($card['skills']);
if ($sameAs)          $person['sameAs'] = array_values(array_unique($sameAs));

$title = $name
    . ($jobTitle ? ' — ' . $jobTitle . ($company && stripos($jobTitle, $company) === false ? ' at ' . $company : '') : '')
    . ' | Cardly';

$mtime = date('c', isset($card['updatedAt']) ? (strtotime((string) $card['updatedAt']) ?: time()) : time());
$ctime = date('c', isset($card['createdAt']) ? (strtotime((string) $card['createdAt']) ?: time()) : time());

// Visitor context for Smart Save to Contacts & Mutual Card Exchange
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

// Mask private contact strings in boot JSON so HTML source never exposes raw phone/email to scrapers!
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

$viewBoot = [
    'base'             => SITE_URL,
    'cardlyBase'       => rtrim(cardly_link(), '/'),
    'csrf'             => csrf_token(),
    'slug'             => $slug,
    'k'                => $kToken,
    'cardUrl'          => $cardUrl,
    'qrUrl'            => $qrUrl,
    'vcfUrl'           => $vcfUrl,
    'initialDimension' => $initialDim,
    'card'             => $bootCard,
    'contactB64'       => $maskedContactB64,
    'layout'           => $layout,
    'googleEnabled'    => cardly_gc_enabled(),
    'googleAuthorized' => cardly_gc_enabled() && cardly_gc_get_valid_token() !== null,
    'accountsEnabled'  => cardly_accounts_enabled(),
    'isLoggedIn'       => $viewer !== null,
    'alreadyInCardly'  => $alreadyInCardly,
    'mySharedCards'    => $mySharedCards,
];

$page = [
    'title'           => $title,
    'description'     => mb_substr($summary, 0, 300),
    'canonical'       => $cardUrl,
    'og_type'         => 'profile',
    'image'           => $shareImage,
    'bare'            => true,
    'is_cardly'       => true,
    'load_lib'        => true,
    'load_dimensions' => true,
    'extra_js'        => ['cardly-smart-save.js'],
    'noindex'         => !cardly_card_discoverable($rawCard),
    'cardly_js'       => 'cardly-view.js',
    'body_class'      => 'cardly-page',
    'jsonld'          => [
        [
            '@context'           => 'https://schema.org',
            '@type'              => 'ProfilePage',
            'dateModified'       => $mtime,
            'datePublished'      => $ctime,
            'primaryImageOfPage' => $shareImage,
            'mainEntity'         => $person,
        ],
        [
            '@context'        => 'https://schema.org',
            '@type'           => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Cardly', 'item' => cardly_link()],
                ['@type' => 'ListItem', 'position' => 2, 'name' => $name, 'item' => $cardUrl],
            ],
        ],
    ],
];

$c = !empty($sec['contact']) ? ($card['contact'] ?? []) : [];

if (!function_exists('cx_link_attrs')) {
    function cx_link_attrs(string $url): string
    {
        $private = (bool) preg_match('~^(tel:|mailto:)~i', $url)
            || str_contains($url, 'wa.me/') || str_contains($url, 'api.whatsapp.com');
        if ($private) {
            return ' href="#" data-cx-to="' . eattr(base64_encode($url)) . '" rel="nofollow"';
        }
        if (str_starts_with($url, 'http')) {
            return ' href="' . eattr($url) . '" target="_blank" rel="noopener"';
        }
        return ' href="' . eattr($url) . '"';
    }
}

$useCustomDimStage = ($initialDim !== 'mobile_9_16') || (($layout['themePreset'] ?? 'glassmorphism') !== 'glassmorphism');

require __DIR__ . '/includes/header.php';
?>
<style>
body.cardly-page{--c1:<?= eattr($a1) ?>;--c2:<?= eattr($a2) ?>}
.cx__top{z-index:15}
.cx.cx--wide-dim{max-width:820px;transition:max-width .28s ease}
.cx__dim-bar{padding:72px 16px 10px;display:flex;justify-content:center;position:relative;z-index:8;pointer-events:none}
.cx__dim-bar > *{pointer-events:auto}
.cx__dim-stage{padding:8px 18px 18px}
.cx__company-chip{display:inline-flex;align-items:center;gap:7px;margin-top:10px;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);font-size:13px;font-weight:700}
.cx__company-chip img{height:18px;width:auto;border-radius:4px;object-fit:contain}
</style>
<?php if ($isPrivate): ?>
<div class="cx__private" role="status"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Private: only you can see this card. <a href="<?= eattr(cardly_link($slug . '/edit') . ($kToken !== '' ? '?k=' . rawurlencode($kToken) : '')) ?>">Edit &amp; Share</a></div>
<?php endif; ?>

<div class="cx <?= $useCustomDimStage && $initialDim !== 'mobile_9_16' ? 'cx--wide-dim' : '' ?>" style="--c1:<?= eattr($a1) ?>;--c2:<?= eattr($a2) ?>"
     data-card-url="<?= eattr($cardUrl) ?>" data-qr-url="<?= eattr($qrUrl) ?>" data-template="<?= eattr($card['template'] ?? 'default') ?>"
     data-name="<?= eattr($name) ?>" data-tagline="<?= eattr($card['tagline'] ?? '') ?>"
     data-photo="<?= eattr($card['photo'] ?? '') ?>" data-cover="<?= eattr($card['cover'] ?? '') ?>"
     data-boot='<?= json_html($viewBoot) ?>'>
  <div class="cx__wrap">

    <!-- Top bar -->
    <header class="cx__top">
      <div class="cx__brand">
        <?php if ($card['photo']): ?><img class="cx__brandimg" src="<?= eattr($card['photo']) ?>" alt=""><?php else: ?><span class="cx__brandmono"><?= e(mb_strtoupper(mb_substr($name, 0, 1))) ?></span><?php endif; ?>
        <span><svg class="ico-spark" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z"/></svg> <?= e(explode(' ', $name)[0]) ?>’s Card</span>
      </div>
      <div class="cx__topbtns">
        <button class="cx__pill" id="cardlyExportBtn" type="button" aria-label="Export or Share Card">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>
          Share
        </button>
        <button class="cx__icbtn" id="cardlyMenu" type="button" aria-label="More options">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
        </button>
      </div>
    </header>

    <!-- Multi-Dimensional Switcher -->
    <div class="cx__dim-bar" id="cxDimSwitcher"></div>

    <!-- Dedicated Multi-Dimensional Card Stage (active for Classic, Square, Portrait, Landscape, Dual 3D, or custom themes) -->
    <section class="cx__dim-stage" id="cxDimStage" <?= $useCustomDimStage ? '' : 'hidden' ?>></section>

    <!-- Classic Immersive Mobile Hero (shown in default Mobile 9:16 Glass view) -->
    <section class="cx__hero" id="cxTop" <?= $useCustomDimStage ? 'hidden' : '' ?> style="margin-top:-64px">
      <?php if ($hero): ?><div class="cx__hero-bg" style="background-image:url('<?= eattr($hero) ?>')"></div><?php endif; ?>
      <div class="cx__hero-scrim"></div>
      <div class="cx__hero-in" style="padding-top:110px">
        <h1 class="cx__name"><?= e($firstPart) ?><?php if ($lastWord): ?><br><span class="cx__grad"><?= e($lastWord) ?></span><?php endif; ?>
          <span class="cx__badge" title="<?= !empty($card['verified']) ? 'Verified Cardly identity' : 'Cardly member' ?>" role="img" aria-label="<?= !empty($card['verified']) ? 'Verified Cardly identity' : 'Cardly member' ?>"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><defs><linearGradient id="vg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop stop-color="#38bdf8"/><stop offset=".45" stop-color="#1d9bf0"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs><path fill="url(#vg)" d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12z"/><path d="M8 12.3l2.6 2.6L16.2 9.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        </h1>
        <?php if ($card['designation'] || $card['tagline']): ?>
          <div class="cx__role"><?= e($card['designation'] ?: $card['tagline']) ?></div>
        <?php endif; ?>
        <?php if ($card['company'] || $card['logo']): ?>
          <div class="cx__company-chip">
            <?php if ($card['logo']): ?><img src="<?= eattr($card['logo']) ?>" alt=""><?php endif; ?>
            <?php if ($card['company']): ?><span><?= e($card['company']) ?></span><?php endif; ?>
          </div>
        <?php endif; ?>
        <?php if (!empty($sec['about']) && $card['about']): ?><p class="cx__quote"><?= e($card['about']) ?></p><?php endif; ?>

        <?php if (!empty($sec['socials']) && $socials): ?>
        <div class="cx__socials">
          <?php foreach ($socialDefs as $net): if (!empty($socials[$net])): ?>
            <a class="cx__soc" href="<?= eattr($socials[$net]) ?>" data-social-net="<?= eattr($net) ?>" target="_blank" rel="noopener me" aria-label="<?= eattr($net) ?>"><?= cardly_social_svg($net) ?></a>
          <?php endif; endforeach; ?>
        </div>
        <?php endif; ?>
      </div>
    </section>

    <!-- Body: link blocks -->
    <div class="cx__body">
      <div id="cxWork">
        <?php if ($cta): ?>
          <a class="cx__link cx__link--primary" data-social-net="cta"<?= cx_link_attrs($cta['url']) ?>>
            <span class="cx__link-ic"><?= cardly_icon_svg($cta['icon']) ?></span>
            <span class="cx__link-tx"><b><?= e($cta['label']) ?></b><small><?= e($cta['sub']) ?></small></span>
            <span class="cx__link-ch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
          </a>
        <?php endif; ?>

        <?php /* Primary Smart Save to Contacts Action */ ?>
        <a class="cx__link" href="<?= eattr(cardly_link($slug . '/contact') . ($kToken !== '' ? '?k=' . rawurlencode($kToken) : '')) ?>" data-smart-save="1">
          <span class="cx__link-ic"><?= cardly_icon_svg('addcontact') ?></span>
          <span class="cx__link-tx"><b>Save Contact</b><small>Phone, Google Contacts, Cardly or .vcf</small></span>
          <span class="cx__link-ch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
        </a>

        <?php
        $contactLinks = [];
        if (!empty($sec['contact'])) {
            if (!empty($c['whatsapp'])) $contactLinks[] = ['WhatsApp', 'Message me', 'https://wa.me/' . preg_replace('/[^0-9]/', '', $c['whatsapp']), 'phone', 'whatsapp'];
            if (!empty($c['phone']))    $contactLinks[] = ['Call', 'Tap to call', 'tel:' . preg_replace('/[^0-9+]/', '', $c['phone']), 'phone', 'phone'];
            if (!empty($c['phone2']))   $contactLinks[] = ['Work / Secondary Phone', 'Tap to call', 'tel:' . preg_replace('/[^0-9+]/', '', $c['phone2']), 'phone', 'phone'];
            if (!empty($c['email']))    $contactLinks[] = ['Email', 'Tap to email', 'mailto:' . $c['email'], 'link', 'email'];
            if (!empty($c['website']))  $contactLinks[] = ['Website', preg_replace('~^https?://(www\.)?~i', '', rtrim($c['website'], '/')), $c['website'], 'laptop', 'website'];
        }
        if (!empty($sec['portfolio']) && !empty($card['portfolio'])) {
            $contactLinks[] = ['Portfolio', preg_replace('~^https?://(www\.)?~i', '', rtrim($card['portfolio'], '/')), $card['portfolio'], 'briefcase', 'portfolio'];
        }
        foreach ($contactLinks as $cl): ?>
          <a class="cx__link" data-social-net="<?= eattr($cl[4]) ?>"<?= cx_link_attrs($cl[2]) ?>>
            <span class="cx__link-ic cx__link-ic--soft"><?= cardly_icon_svg($cl[3]) ?></span>
            <span class="cx__link-tx"><b><?= e($cl[0]) ?></b><small><?= e($cl[1]) ?></small></span>
            <span class="cx__link-ch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
          </a>
        <?php endforeach; ?>

        <?php if (!empty($sec['links']) && !empty($card['links'])): foreach ($card['links'] as $lnk): ?>
          <a class="cx__link" href="<?= eattr($lnk['url']) ?>" data-social-net="link" target="_blank" rel="noopener">
            <span class="cx__link-ic cx__link-ic--soft"><?= cardly_icon_svg('link') ?></span>
            <span class="cx__link-tx"><b><?= e($lnk['label']) ?></b><small><?= e(preg_replace('~^https?://~', '', $lnk['url'])) ?></small></span>
            <span class="cx__link-ch"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
          </a>
        <?php endforeach; endif; ?>
      </div>

      <?php if (!empty($sec['skills']) && !empty($card['skills'])): ?>
        <div class="cx__chips"><?php foreach ($card['skills'] as $sk): ?><span class="cx__chip"><?= e($sk) ?></span><?php endforeach; ?></div>
      <?php endif; ?>

      <?php if (!empty($sec['gallery']) && !empty($card['gallery'])): ?>
        <div class="cx__gallery"><?php foreach ($card['gallery'] as $g): ?><img src="<?= eattr($g) ?>" alt="Gallery" loading="lazy"><?php endforeach; ?></div>
      <?php endif; ?>

      <?php if (!empty($sec['map']) && !empty($c['address'])): ?>
        <iframe class="cx__map" loading="lazy" src="https://maps.google.com/maps?q=<?= urlencode($c['address']) ?>&output=embed" title="Map"></iframe>
      <?php endif; ?>

      <?php if (!empty($sec['qr'])): ?>
      <!-- QR card -->
      <div class="cx__qr" id="cxInfo">
        <div class="cx__qr-code" id="cardlyQr"></div>
        <div class="cx__qr-tx">
          <b>Scan to connect</b>
          <span><?= e(preg_replace('~^https?://~', '', $cardUrl)) ?></span>
          <small>Open this link to view my card</small>
        </div>
      </div>
      <?php endif; ?>

      <div class="cx__foot">Made with <b>Cardly</b> · One Identity. Multiple Dimensions.</div>
    </div>
  </div>

  <!-- Bottom nav -->
  <nav class="cx__nav" aria-label="Card quick actions">
    <button class="cx__navbtn is-active" data-go="cxTop" aria-label="Profile"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></button>
    <button class="cx__navbtn" data-go="cxWork" aria-label="Links and Work"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
    <a class="cx__navbtn" href="<?= eattr(cardly_link($slug . '/contact')) ?>" data-smart-save="1" aria-label="Save contact"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg></a>
  </nav>

  <!-- Menu sheet -->
  <div class="cx__sheet" id="cardlySheet" hidden>
    <div class="cx__sheet-in">
      <div class="cx__sheet-grab"></div>
      <button class="cx__sheet-item" id="cardlyMenuExport" type="button">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>
        <span>Export Card (PNG, JPG, PDF, SVG)</span>
      </button>
      <button class="cx__sheet-item" id="cardlyStory" type="button">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><circle cx="12" cy="18" r="1"/></svg>
        <span>Share to Instagram Story (9:16)</span>
      </button>
      <a class="cx__sheet-item" href="<?= eattr(cardly_link($slug . '/contact')) ?>" data-smart-save="1">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>
        <span>Smart Save Contact</span>
      </a>
      <button class="cx__sheet-item" id="cardlyCopy" type="button">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H5.5A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15"/></svg>
        <span>Copy Public Card Link</span>
      </button>
      <button class="cx__sheet-item cx__sheet-close" id="cardlySheetClose" type="button">Close</button>
    </div>
  </div>
</div>
<?php require __DIR__ . '/includes/footer.php'; ?>

<?php
/**
 * Cardly — landing page.
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_auth.php';
require_once __DIR__ . '/includes/cardly_billing.php';
require_once __DIR__ . '/includes/cardly_dimensions.php';
require_once __DIR__ . '/includes/cardly_proof.php';

$templates = array_filter(cardly_templates(), fn($t) => empty($t['legacy']));
$freeTemplates = cardly_free_templates();
$cardlyUser = cardly_current_user();
$createLabel = $cardlyUser ? 'Create a card' : 'Create my free card';
$sizeCount = count(cardly_dimensions_catalog());

// Prices come from the billing config so the page never disagrees with checkout.
$prices = cardly_prices();
$monthly = (int) $prices[1]['paisa'];
$yearly = (int) $prices[12]['paisa'];
$yearlySaving = max(0, $monthly * 12 - $yearly);

// Real published cards only (no made-up numbers).
$published = cardly_published_cards(50);
$liveUrl = $published ? cardly_link($published[0]['slug']) : cardly_link('discover');
$proofAvatars = array_slice(array_values(array_filter(
    $published,
    fn($c) => trim((string) ($c['photo'] ?? '')) !== ''
)), 0, 6);
$featured = cardly_proof_featured($published, 8);
$proofStats = cardly_proof_visible_stats(cardly_proof_stats());
$quotes = cardly_proof_testimonials();

$page = [
    'title'        => 'Cardly — Digital Business Cards for Nepal',
    'description'  => 'Make a digital business card in two minutes. Share it as a link or QR code, and people save your details to their phone in one tap. Free to start; Pro is paid with eSewa or Khalti.',
    'canonical'    => cardly_link(),
    'is_cardly'    => true,
    'landing_css'  => true,
    'image'        => url('assets/images/cardly-og.png?v=' . OMNITOOLS_VERSION),
    'breadcrumb'   => [['name' => 'Home', 'url' => url()], ['name' => 'Cardly', 'url' => cardly_link()]],
    'jsonld'       => [[
        '@context' => 'https://schema.org', '@type' => 'WebApplication',
        'name' => 'Cardly', 'applicationCategory' => 'BusinessApplication',
        'operatingSystem' => 'Any', 'url' => cardly_link(),
        'description' => 'Free digital business card builder, one shareable link with contact, socials, portfolio and QR code.',
        'offers' => [
            ['@type' => 'Offer', 'name' => 'Free', 'price' => '0', 'priceCurrency' => 'NPR'],
            ['@type' => 'Offer', 'name' => 'Pro (1 month)', 'price' => (string) intdiv($monthly, 100), 'priceCurrency' => 'NPR'],
            ['@type' => 'Offer', 'name' => 'Pro (12 months)', 'price' => (string) intdiv($yearly, 100), 'priceCurrency' => 'NPR'],
        ],
    ]],
];

$tplImg = fn(string $key) => url('assets/images/cardly-templates/tpl-' . $key . '.webp?v=' . OMNITOOLS_VERSION);

require __DIR__ . '/includes/header.php';
?>
<script>
// Motion enhancement: hide the animated pieces before first paint, but only
// when motion is allowed. If the animation script never starts, show them.
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root = document.documentElement;
  root.classList.add('lp-motion');
  setTimeout(function () { if (!root.classList.contains('lp-motion-on')) root.classList.remove('lp-motion'); }, 2500);
})();
</script>
<section class="cardly-hero lp-hero">
  <div class="container lp-hero__grid">
    <div class="lp-hero__copy">
      <h1>The business card people actually keep.</h1>
      <p class="lp-hero__sub">Make a card with your photo, number and links. Share it as a link or a QR code, and anyone can save you to their phone in one tap. No app needed on either side.</p>
      <div class="lp-hero__actions">
        <a class="btn btn--primary lp-btn-lg" href="<?= eattr(cardly_link('new')) ?>"><?= e($createLabel) ?></a>
        <a class="btn btn--ghost lp-btn-lg" href="<?= eattr($liveUrl) ?>">See a real card</a>
      </div>
      <p class="lp-hero__note">Free for one card. Pro is Rs <?= e(number_format(intdiv($monthly, 100))) ?> a month, paid with eSewa, Khalti or bank transfer.</p>
      <?php if (cardly_accounts_enabled()): ?>
        <p class="cardly-hero__acct lp-hero__acct">
          <?php if ($cardlyUser): ?>
            Signed in as <strong><?= e($cardlyUser['name'] ?: $cardlyUser['email']) ?></strong>. <a href="<?= eattr(cardly_link('dashboard')) ?>">Go to my cards</a>
          <?php else: ?>
            Already have a card? <a href="<?= eattr(cardly_link('login')) ?>">Sign in</a> to edit it.
          <?php endif; ?>
        </p>
      <?php endif; ?>
    </div>

    <!-- The core moment: a card is scanned and lands in someone's contacts. -->
    <div class="lp-stage" id="lpStage" role="img" aria-label="A Cardly business card being scanned by a phone, which then shows the contact saved">
      <span class="lp-stage__glow" aria-hidden="true"></span>
      <div class="lp-stage__cardwrap">
        <div class="lp-stage__card">
          <img src="<?= eattr($tplImg('executive')) ?>" alt="" width="840" height="525" fetchpriority="high">
          <span class="lp-stage__glare" aria-hidden="true"></span>
        </div>
      </div>
      <div class="lp-stage__phonewrap" aria-hidden="true">
        <div class="lp-phone">
          <div class="lp-phone__screen">
            <div class="lp-phone__cam">
              <span class="lp-phone__frame"></span>
              <span class="lp-phone__beam"></span>
            </div>
            <div class="lp-phone__sheet">
              <span class="lp-phone__av">R</span>
              <b class="lp-phone__name">Rajan Shrestha</b>
              <span class="lp-phone__role">Managing Director, Himal Hydro</span>
              <span class="lp-phone__row"><i>email</i>hello@example.com</span>
              <span class="lp-phone__row"><i>card</i>cardly.briefnepal.com/rajan</span>
              <span class="lp-phone__saved"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" pathLength="1"/></svg>Saved to contacts</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <?php if ($proofAvatars): ?>
  <div class="container">
    <a class="lp-proof" href="<?= eattr(cardly_link('discover')) ?>">
      <span class="lp-proof__avatars">
        <?php foreach ($proofAvatars as $p): ?><img src="<?= eattr($p['photo']) ?>" alt="" loading="lazy" width="32" height="32"><?php endforeach; ?>
      </span>
      <span>Browse cards people have already made</span>
    </a>
  </div>
  <?php endif; ?>
</section>

<section class="lp-section container" id="templates">
  <div class="lp-head">
    <h2><?= count($templates) ?> designs. Switch any time.</h2>
    <p>Each design has its own layout and type. Your details carry over when you switch, so you can try them all.</p>
  </div>
  <div class="lp-gallery">
    <?php foreach ($templates as $key => $t): $isFree = in_array($key, $freeTemplates, true); ?>
      <a class="lp-tpl" href="<?= eattr(cardly_link('new') . '?t=' . $key) ?>">
        <img src="<?= eattr($tplImg($key)) ?>" alt="<?= eattr($t['name'] . ' design, shown on a sample card') ?>" width="840" height="525" loading="lazy">
        <span class="lp-tpl__meta">
          <span class="lp-tpl__name"><?= e($t['name']) ?></span>
          <span class="lp-tag<?= $isFree ? '' : ' lp-tag--pro' ?>"><?= $isFree ? 'Free' : 'Pro' ?></span>
        </span>
      </a>
    <?php endforeach; ?>
  </div>
</section>

<?php if (count($featured) >= 4): ?>
<section class="lp-section container" id="real-cards">
  <div class="lp-head">
    <h2>Cards people are already sharing</h2>
    <p>These are real Cardly cards. Their owners chose to list them in Discover, so anyone can open them.</p>
  </div>
  <?php if ($proofStats): ?>
  <dl class="lp-stats">
    <?php foreach ($proofStats as $st): ?>
      <div><dt><?= e($st['label']) ?></dt><dd><?= e($st['value']) ?></dd></div>
    <?php endforeach; ?>
  </dl>
  <?php endif; ?>
  <ul class="lp-people">
    <?php foreach ($featured as $c): $initial = mb_strtoupper(mb_substr(trim($c['name']), 0, 1)); ?>
      <li>
        <a class="lp-person" href="<?= eattr(cardly_link($c['slug'])) ?>">
          <?php if (trim($c['photo']) !== ''): ?>
            <img class="lp-person__photo" src="<?= eattr($c['photo']) ?>" alt="" width="56" height="56" loading="lazy">
          <?php else: ?>
            <span class="lp-person__photo lp-person__photo--initial" aria-hidden="true"><?= e($initial) ?></span>
          <?php endif; ?>
          <span class="lp-person__text">
            <span class="lp-person__name"><?= e($c['name']) ?></span>
            <?php if (trim($c['tagline']) !== ''): ?><span class="lp-person__tag"><?= e($c['tagline']) ?></span><?php endif; ?>
          </span>
        </a>
      </li>
    <?php endforeach; ?>
  </ul>
  <p class="lp-people__more"><a href="<?= eattr(cardly_link('discover')) ?>">Browse every card in Discover</a></p>

  <?php if ($quotes): ?>
  <div class="lp-quotes">
    <?php foreach ($quotes as $q): ?>
      <figure class="lp-quote">
        <blockquote><p><?= e($q['quote']) ?></p></blockquote>
        <figcaption>
          <?php if ($q['slug'] !== ''): ?><a href="<?= eattr(cardly_link($q['slug'])) ?>"><?= e($q['name']) ?></a><?php else: ?><?= e($q['name']) ?><?php endif; ?>
          <?php if ($q['role'] !== ''): ?><span><?= e($q['role']) ?></span><?php endif; ?>
        </figcaption>
      </figure>
    <?php endforeach; ?>
  </div>
  <?php endif; ?>
</section>
<?php endif; ?>

<section class="lp-section container">
  <div class="lp-head">
    <h2>From blank to shared in about two minutes</h2>
  </div>
  <ol class="lp-steps">
    <li><span class="lp-steps__rule" aria-hidden="true"></span><span class="lp-steps__n">1</span><h3>Make it</h3><p>Pick a design, then add your name, role, photo, number and links.</p></li>
    <li><span class="lp-steps__rule" aria-hidden="true"></span><span class="lp-steps__n">2</span><h3>Share it</h3><p>Send your link on WhatsApp or Viber, or let people scan your QR code.</p></li>
    <li><span class="lp-steps__rule" aria-hidden="true"></span><span class="lp-steps__n">3</span><h3>They save it</h3><p>One tap adds you to their contacts on iPhone or Android. Nothing to install.</p></li>
  </ol>
</section>

<section class="lp-section container">
  <div class="lp-head">
    <h2>Better than paper, in the ways that matter</h2>
  </div>
  <div class="lp-features">
    <div><h3>It never runs out</h3><p>Share your card as many times as you like. No reprints, no box of cards left in the car.</p></div>
    <div><h3>Change it once, it changes everywhere</h3><p>New number or new job? Edit your card and everyone with your link or QR sees the update.</p></div>
    <div><h3>Lands straight in their phone</h3><p>People save you to iPhone, Android or Google Contacts with your details already filled in.</p></div>
    <div><h3>A size for everywhere</h3><p><?= $sizeCount ?> sizes, from a phone story to a double-sided card that flips, plus an 85 × 55 mm print-ready file.</p></div>
    <div><h3>Keep the cards you collect</h3><p>Save other people's cards to Cardly Contacts, sort them into groups and add private notes.</p></div>
    <div><h3>You decide what's public</h3><p>Hide any section, and choose whether search engines can find your card. No ads on your card.</p></div>
  </div>
</section>

<section class="lp-section container" id="pricing">
  <div class="lp-head">
    <h2>Simple pricing in rupees</h2>
    <p>Start free. Upgrade when you want more cards or designs. Pay with eSewa, Khalti or bank transfer.</p>
  </div>
  <div class="lp-plans">
    <div class="lp-plan">
      <h3>Free</h3>
      <p class="lp-plan__price">Rs 0</p>
      <p class="lp-plan__alt">No time limit</p>
      <ul>
        <li>1 card</li>
        <li><?= count($freeTemplates) ?> designs</li>
        <li>PNG download for phones</li>
        <li>QR code and share link</li>
        <li>“Powered by Cardly” on your card</li>
      </ul>
      <a class="btn btn--ghost" href="<?= eattr(cardly_link('new')) ?>">Create my free card</a>
    </div>
    <div class="lp-plan lp-plan--pro">
      <h3>Pro</h3>
      <p class="lp-plan__price"><?= e(cardly_format_npr($monthly)) ?> <small>a month</small></p>
      <p class="lp-plan__alt">or <?= e(cardly_format_npr($yearly)) ?> a year<?php if ($yearlySaving > 0): ?>, <strong>saving <?= e(cardly_format_npr($yearlySaving)) ?></strong><?php endif; ?></p>
      <ul>
        <li>Up to 5 cards</li>
        <li>All <?= count($templates) ?> designs</li>
        <li>PDF, PNG, JPEG and SVG in every size</li>
        <li>Print-ready 85 × 55 mm file</li>
        <li>Remove “Powered by Cardly”</li>
      </ul>
      <a class="btn btn--primary" href="<?= eattr(cardly_link('upgrade')) ?>">Get Pro</a>
    </div>
  </div>
</section>

<section class="lp-close">
  <div class="container lp-close__inner">
    <h2>Your next introduction could end with “I’ve saved you.”</h2>
    <a class="btn btn--primary lp-btn-lg" href="<?= eattr(cardly_link('new')) ?>"><?= e($createLabel) ?></a>
    <a class="lp-close__ph" href="https://www.producthunt.com/products/cardly-2?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-cardly-3" target="_blank" rel="noopener noreferrer">
      <img class="cardly-ph__img cardly-ph__img--light" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1226773&amp;theme=light&amp;t=1787144244744" alt="Cardly on Product Hunt" width="200" height="43" loading="lazy">
      <img class="cardly-ph__img cardly-ph__img--dark" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1226773&amp;theme=dark&amp;t=1787144244744" alt="Cardly on Product Hunt" width="200" height="43" loading="lazy">
    </a>
  </div>
</section>

<script type="module" src="<?= eattr(url('assets/js/cardly-landing.js?v=' . OMNITOOLS_VERSION)) ?>"></script>
<?php require __DIR__ . '/includes/footer.php'; ?>

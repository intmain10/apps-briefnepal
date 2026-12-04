<?php
/**
 * Cardly — landing page.
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_auth.php';
require_once __DIR__ . '/includes/producthunt.php';

$templates = cardly_templates();
$cardlyUser = cardly_current_user();

// Social proof + a live demo, from real published cards (no fabricated numbers).
$published = cardly_published_cards(50);
$liveUrl = $published ? cardly_link($published[0]['slug']) : cardly_link('discover');
$proofAvatars = array_slice(array_values(array_filter(
    $published,
    fn($c) => trim((string) ($c['photo'] ?? '')) !== ''
)), 0, 5);

// Live Product Hunt numbers (cached to disk; null = show the static badge only).
$ph = ph_post_stats((string) PH_POST_ID);

$page = [
    'title'       => 'Cardly — Digital Business Cards & Professional Identity',
    'description' => 'Your identity. One card. Infinite connections. Build a multi-dimensional digital business card with 12 distinct templates, 300-DPI print exports, and Smart Contact Save.',
    'canonical'   => cardly_link(),
    'is_cardly'   => true,
    'image'       => url('assets/images/cardly-og.png?v=' . OMNITOOLS_VERSION),
    'breadcrumb'  => [['name' => 'Home', 'url' => url()], ['name' => 'Cardly', 'url' => cardly_link()]],
    'jsonld'      => [[
        '@context' => 'https://schema.org', '@type' => 'WebApplication',
        'name' => 'Cardly', 'applicationCategory' => 'BusinessApplication',
        'operatingSystem' => 'Any', 'url' => cardly_link(),
        'description' => 'Free digital business card builder, one shareable link with contact, socials, portfolio and QR code.',
        'offers' => [
            ['@type' => 'Offer', 'name' => 'Free', 'price' => '0', 'priceCurrency' => 'NPR'],
            ['@type' => 'Offer', 'name' => 'Pro (1 month)', 'price' => '299', 'priceCurrency' => 'NPR'],
        ],
    ]],
];

require __DIR__ . '/includes/header.php';
?>
<section class="cardly-hero">
  <div class="container">
    <div class="cardly-brand">
      <img class="cardly-logo cardly-logo--light" src="<?= eattr(url('assets/images/cardly-wordmark-light.png?v=' . OMNITOOLS_VERSION)) ?>" alt="Cardly" width="220" height="53">
      <img class="cardly-logo cardly-logo--dark" src="<?= eattr(url('assets/images/cardly-wordmark-dark.png?v=' . OMNITOOLS_VERSION)) ?>" alt="Cardly" width="220" height="53">
    </div>
    <span class="hero__badge"><svg class="ico-spark" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z"/></svg> Cardly Design System · 12 Distinct Identities</span>
    <h1>Your identity. One card.<br><span class="grad">Infinite connections.</span></h1>
    <p class="cardly-hero__sub">Present your professional identity across 12 crafted card templates, 7 adaptive dimensions — including an interactive 3D card &amp; 85×55 mm 300-DPI print export — and one-tap Smart Contact Save.</p>
    <div class="btn-row" style="justify-content:center;margin-top:26px">
      <a class="btn btn--primary" href="<?= eattr(cardly_link('new')) ?>" style="font-size:17px;padding:14px 28px"><?= $cardlyUser ? 'Create my card' : 'Create my free card' ?></a>
      <a class="btn btn--ghost" href="<?= eattr($liveUrl) ?>">See a live card →</a>
    </div>
    <p class="muted mt-4" style="font-size:13px">Free forever plan. Pro when you’re ready. · No credit card · Yours in 2 minutes</p>
    <?php if (cardly_accounts_enabled()): ?>
      <p class="cardly-hero__acct">
        <?php if ($cardlyUser): ?>
          Signed in as <strong><?= e($cardlyUser['name'] ?: $cardlyUser['email']) ?></strong> · <a href="<?= eattr(cardly_link('dashboard')) ?>">My cards</a>
        <?php else: ?>
          Already have a card? <a href="<?= eattr(cardly_link('login')) ?>">Sign in</a> to edit it
        <?php endif; ?>
      </p>
    <?php endif; ?>

    <!-- Product Hunt -->
    <a class="cardly-ph" href="https://www.producthunt.com/products/cardly-2?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-cardly-3" target="_blank" rel="noopener noreferrer">
      <img class="cardly-ph__img cardly-ph__img--light" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1226773&amp;theme=light&amp;t=1787144244744" alt="Cardly - Your digital identity, one beautiful card | Product Hunt" width="250" height="54" loading="lazy">
      <img class="cardly-ph__img cardly-ph__img--dark" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1226773&amp;theme=dark&amp;t=1787144244744" alt="Cardly - Your digital identity, one beautiful card | Product Hunt" width="250" height="54" loading="lazy">
    </a>

    <!-- Product preview: a stack of theme cards that auto-cycles -->
    <div class="cardly-deck" id="cardlyDeck" role="img" aria-label="Example Cardly cards shown in six different themes">
      <?php for ($i = 1; $i <= 6; $i++): ?>
      <img class="cardly-deck__card" src="<?= eattr(url('assets/images/cardly-hero-' . $i . '.jpg?v=' . OMNITOOLS_VERSION)) ?>" alt="" width="1200" height="630" <?= $i === 1 ? 'fetchpriority="high"' : 'loading="lazy"' ?>>
      <?php endfor; ?>
    </div>
    <p class="muted" style="font-size:12.5px;margin-top:14px">One card, <?= count(array_filter($templates, fn($t) => empty($t["legacy"]))) ?> themes, endless connections.</p>
    <script>
    (function () {
      var deck = document.getElementById('cardlyDeck');
      if (!deck) return;
      var cards = [].slice.call(deck.querySelectorAll('.cardly-deck__card'));
      if (cards.length < 2) return;
      var VISIBLE = 3;
      function layout() {
        cards.forEach(function (c, i) {
          c.style.transform = 'translateY(' + (i * 16) + 'px) scale(' + (1 - i * 0.05) + ')';
          c.style.zIndex = String(cards.length - i);
          c.style.opacity = i < VISIBLE ? '1' : '0';
          c.style.filter = 'brightness(' + (1 - i * 0.08) + ')';
        });
      }
      layout();
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) return;
      var timer = setInterval(cycle, 3000);
      function cycle() { cards.push(cards.shift()); layout(); }
      deck.addEventListener('mouseenter', function () { clearInterval(timer); timer = null; });
      deck.addEventListener('mouseleave', function () { if (!timer) timer = setInterval(cycle, 3000); });
    })();
    </script>

    <!-- Real social proof -->
    <a class="cardly-proof" href="<?= eattr(cardly_link('discover')) ?>">
      <?php if ($proofAvatars): ?>
      <span class="cardly-proof__avatars">
        <?php foreach ($proofAvatars as $p): ?><img src="<?= eattr($p['photo']) ?>" alt="" loading="lazy" width="34" height="34"><?php endforeach; ?>
      </span>
      <?php endif; ?>
      <span class="cardly-proof__txt">Used by founders, developers, designers, freelancers &amp; students</span>
    </a>
  </div>
</section>

<section class="section container">
  <div class="section__head" style="justify-content:center;text-align:center">
    <div>
      <h2 class="section__title">Free forever plan. Pro when you’re ready.</h2>
      <p class="section__desc" style="max-width:580px;margin:8px auto 0">Start free with no credit card. Pro is optional and adds more cards, every template and print exports. There are no ads, and we never sell your data. Your card is yours to edit or delete anytime.</p>
    </div>
  </div>
  <div class="cardly-trust__grid">
    <div class="cardly-trust__item"><b>Free plan, forever</b><span>No credit card and no trial. Upgrade only if you want Pro.</span></div>
    <div class="cardly-trust__item"><b>No ads</b><span>No trackers, and we never sell your data.</span></div>
    <div class="cardly-trust__item"><b>One link</b><span>All your socials, contact and work in a single URL.</span></div>
    <div class="cardly-trust__item"><b>2-min setup</b><span>No app to install. Build it and share.</span></div>
  </div>
</section>

<section class="section container" id="pricing">
  <div class="section__head" style="justify-content:center;text-align:center">
    <div>
      <h2 class="section__title">Simple pricing</h2>
      <p class="section__desc" style="max-width:520px;margin:8px auto 0">Prices in Nepali rupees. Pay with eSewa, Khalti or bank transfer.</p>
    </div>
  </div>
  <div class="cardly-trust__grid cardly-pricing">
    <div class="cardly-trust__item cardly-price">
      <b>Free</b>
      <span class="cardly-price__amt">Rs 0</span>
      <ul>
        <li>1 card</li>
        <li>6 templates</li>
        <li>PNG download</li>
        <li>QR code</li>
        <li>“Powered by Cardly” shown</li>
      </ul>
      <a class="btn btn--ghost" href="<?= eattr(cardly_link('new')) ?>">Create your free card</a>
    </div>
    <div class="cardly-trust__item cardly-price cardly-price--pro">
      <b>Pro</b>
      <span class="cardly-price__amt">Rs 299 / month</span>
      <span class="cardly-price__alt">or Rs 2,499 for a year</span>
      <ul>
        <li>5 cards</li>
        <li>All 12 templates</li>
        <li>Print PDF, SVG and all sizes</li>
        <li>Hide Cardly branding</li>
      </ul>
      <a class="btn btn--primary" href="<?= eattr(cardly_link('upgrade')) ?>">Go Pro</a>
    </div>
  </div>
</section>
<style>
.cardly-pricing{grid-template-columns:repeat(auto-fit,minmax(240px,1fr));max-width:720px;margin-left:auto;margin-right:auto}
.cardly-price{display:flex;flex-direction:column;gap:8px;text-align:left}
.cardly-price b{font-size:18px}
.cardly-price__amt{font-size:26px;font-weight:800;color:inherit}
.cardly-price__alt{font-size:14px}
.cardly-price ul{margin:4px 0 12px;padding-left:18px;line-height:1.8;flex:1}
.cardly-price .btn{align-self:stretch;justify-content:center}
.cardly-price--pro{border-color:#818cf8;box-shadow:0 8px 30px rgba(99,102,241,.15)}
</style>

<section class="section container">
  <div class="section__head" style="justify-content:center;text-align:center">
    <div>
      <h2 class="section__title">Live in three steps</h2>
      <p class="section__desc" style="max-width:520px;margin:8px auto 0">No app, no learning curve. You'll be sharing in a couple of minutes.</p>
    </div>
  </div>
  <ol class="cardly-steps">
    <li><span class="cardly-steps__n">1</span><h3>Create</h3><p>Pick a template and add your name, role, socials and contact.</p></li>
    <li><span class="cardly-steps__n">2</span><h3>Customize</h3><p>Toggle sections, add a photo, links and a portfolio gallery.</p></li>
    <li><span class="cardly-steps__n">3</span><h3>Share</h3><p>Send one link or show your QR. People save your contact in a tap.</p></li>
  </ol>
  <div class="text-center mt-8">
    <a class="btn btn--primary" href="<?= eattr(cardly_link('new')) ?>" style="font-size:17px;padding:14px 28px"><?= $cardlyUser ? 'Create my card' : 'Create my free card' ?></a>
  </div>
</section>

<section class="section container">
  <div class="section__head"><div><h2 class="section__title">Everything on your card</h2>
  <p class="section__desc">Turn sections on or off, build exactly the card you want.</p></div></div>
  <div class="cardly-features">
    <?php
    $feats = [
        ['6 Cardly Dimensions', 'Classic 16:10, Square 1:1, Portrait 4:5, Mobile 9:16, Landscape 16:9 & Dual-Sided 3D.'],
        ['Smart Save to Contacts', 'Platform-aware saving to Apple Contacts, Android, Google Contacts & Cardly Contacts.'],
        ['Dual-Sided 3D Card', 'Tactile interactive front & back business card with touch, keyboard & reduced-motion support.'],
        ['HD Multi-Format Export', 'Export print-ready PDF, PNG, JPEG & crisp Vector SVG with scannable QR codes.'],
        ['Cardly Contacts CRM', 'Organize saved profiles with custom groups, private notes, favorites & mutual card exchange.'],
        ['Privacy & Analytics', 'Granular section controls, search indexing opt-in & privacy-first performance metrics.'],
    ];
    foreach ($feats as $f): ?>
      <div class="cardly-feature"><h3><?= e($f[0]) ?></h3><p><?= e($f[1]) ?></p></div>
    <?php endforeach; ?>
  </div>
</section>

<section class="section container" id="templates">
  <div class="section__head"><div><h2 class="section__title">12 Distinct Card Templates</h2>
  <p class="section__desc">Every template features its own architectural layout, typography pairing, and visual character.</p></div></div>
  <div class="cardly-templates">
    <?php foreach ($templates as $key => $t): if (!empty($t['legacy'])) continue; ?>
      <a class="cardly-tpl" href="<?= eattr(cardly_link('new') . '?t=' . $key) ?>" style="--c1:<?= eattr($t['accent'][0]) ?>;--c2:<?= eattr($t['accent'][1]) ?>">
        <span class="cardly-tpl__mini cardly-tpl__mini--<?= eattr($key) ?>" data-surf="<?= eattr($t['surface'] ?? 'dark') ?>" aria-hidden="true">
          <span class="cardly-tpl__mini-head">
            <i class="cardly-tpl__mini-av"></i>
            <span class="cardly-tpl__mini-lines"><b></b><small></small></span>
          </span>
          <span class="cardly-tpl__mini-foot">
            <span class="cardly-tpl__mini-pills"><i></i><i></i></span>
            <i class="cardly-tpl__mini-qr"></i>
          </span>
        </span>
        <span class="cardly-tpl__name"><?= e($t['name']) ?></span>
        <?php if (!empty($t['desc'])): ?><span class="cardly-tpl__desc"><?= e($t['desc']) ?></span><?php endif; ?>
      </a>
    <?php endforeach; ?>
  </div>
  <div class="text-center mt-8">
    <a class="btn btn--primary" href="<?= eattr(cardly_link('new')) ?>" style="font-size:17px;padding:14px 28px">Create your card</a>
  </div>
</section>

<section class="section container">
  <!-- Product Hunt post embed -->
  <div class="cardly-phcard">
    <div class="cardly-phcard__head">
      <img class="cardly-phcard__thumb" src="https://ph-files.imgix.net/1989dea8-5cb9-4361-8bdd-88a236b3b529.jpeg?auto=compress,format&amp;codec=mozjpeg&amp;cs=strip&amp;fit=crop&amp;h=80&amp;w=80" alt="Cardly" width="64" height="64" loading="lazy">
      <div class="cardly-phcard__meta">
        <h3>Cardly</h3>
        <p>Your digital identity, one beautiful card</p>
      </div>
    </div>
    <?php if ($ph): ?>
    <div class="cardly-phcard__stats">
      <span class="cardly-phcard__stat"><b>&#9650; <?= e(number_format((int) ($ph['votes'] ?? 0))) ?></b> upvotes</span>
      <?php if ((int) ($ph['comments'] ?? 0) > 0): ?>
      <span class="cardly-phcard__stat"><b><?= e(number_format((int) ($ph['comments'] ?? 0))) ?></b> comments</span>
      <?php endif; ?>
    </div>
    <?php endif; ?>
    <a class="cardly-phcard__cta" href="https://www.producthunt.com/products/cardly-2?embed=true&amp;utm_source=embed&amp;utm_medium=post_embed" target="_blank" rel="noopener noreferrer">Check it out on Product Hunt →</a>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>

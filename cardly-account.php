<?php
/**
 * Cardly — account controller (login / signup / logout / dashboard /
 * verify / forgot / reset / resend). Routed via .htaccess: /cardly/<do>.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_google.php';
require_once __DIR__ . '/includes/cardly_contacts.php';
require_once __DIR__ . '/includes/cardly_billing.php';

$do = preg_replace('/[^a-z]/', '', (string) ($_GET['do'] ?? 'login'));
$isPost = ($_SERVER['REQUEST_METHOD'] === 'POST');

/* Only allow redirecting back to a local Cardly path (no open redirects). */
$rawNext = (string) ($_GET['next'] ?? $_POST['next'] ?? '');
$next = (preg_match('~^/(?:cardly(?:/[a-z0-9/_-]*)?|contacts|dashboard|new|upgrade)(?:\?[a-z0-9_=&-]+)?$~', $rawNext) && strpos($rawNext, '//') === false)
    ? $rawNext : '';

function cardly_flash(string $msg): void
{
    $_SESSION['cardly_flash'] = $msg;
}
function cardly_take_flash(): string
{
    $m = (string) ($_SESSION['cardly_flash'] ?? '');
    unset($_SESSION['cardly_flash']);
    return $m;
}
function cardly_redirect(string $path): void
{
    // Normalise a legacy "cardly/x" or bare "x" path to the Cardly domain.
    $p = preg_replace('~^/?cardly/?~', '', ltrim($path, '/'));
    header('Location: ' . cardly_link($p));
    exit;
}

$accounts = cardly_accounts_enabled();
$error = '';
$notice = '';

/* ---------------------------------------------------------------- logout */
if ($do === 'logout') {
    cardly_logout();
    cardly_flash('You’ve been signed out.');
    cardly_redirect('cardly/login');
}

/* --------------------------------------------------------- accounts down */
if (!$accounts && in_array($do, ['login', 'signup', 'dashboard', 'forgot', 'reset', 'verify', 'resend', 'google'], true)) {
    // Graceful: DB/accounts not configured yet.
    $page = ['title' => cardly_title('Accounts'), 'noindex' => true, 'is_cardly' => true];
    require __DIR__ . '/includes/header.php';
    echo '<div class="cardly-auth"><div class="cardly-auth__card"><h1>Accounts are being set up</h1>'
        . '<p class="muted">Sign-in isn’t available just yet. You can still create a card as a guest.</p>'
        . '<a class="btn btn--primary cardly-auth__btn" href="' . eattr(cardly_link('new')) . '">Create a card</a></div></div>';
    require __DIR__ . '/includes/footer.php';
    exit;
}

/* ------------------------------------------------- Continue with Google */
if ($do === 'google') {
    if (!cardly_google_enabled()) {
        cardly_flash('Google sign-in isn’t available yet. Please use your email instead.');
        cardly_redirect('cardly/login');
    }
    if (isset($_GET['code']) || isset($_GET['error'])) {
        $r = cardly_google_callback($_GET);
        if ($r['ok']) {
            cardly_redirect($r['next'] ?: 'cardly/dashboard');
        }
        cardly_flash($r['error']);
        cardly_redirect('cardly/login' . ($r['next'] ? '?next=' . rawurlencode($r['next']) : ''));
    }
    if (cardly_is_logged_in()) {
        cardly_redirect($next ?: 'cardly/dashboard');
    }
    cardly_google_start($next);
}

/* -------------------------------------------------- POST: process actions */
if ($isPost) {
    // Per-IP brute-force / abuse limits (persistent, cookie-independent).
    $limits = [
        'login'  => [10, 900],   // 10 attempts / 15 min
        'signup' => [6, 3600],   // 6 signups / hour
        'forgot' => [6, 3600],   // 6 reset emails / hour
        'reset'  => [12, 3600],  // 12 reset submits / hour
    ];
    if (!csrf_verify($_POST['csrf_token'] ?? null)) {
        $error = 'Your session expired, please try again.';
    } elseif (isset($limits[$do]) && !rate_limit_ip('cardly_' . $do, $limits[$do][0], $limits[$do][1])) {
        $error = 'Too many attempts. Please wait a few minutes and try again.';
    } elseif ($do === 'login') {
        $r = cardly_login((string) ($_POST['email'] ?? ''), (string) ($_POST['password'] ?? ''));
        if ($r['ok']) {
            cardly_redirect($next ?: 'cardly/dashboard');
        }
        $error = $r['error'];
    } elseif ($do === 'signup') {
        $r = cardly_signup((string) ($_POST['name'] ?? ''), (string) ($_POST['email'] ?? ''), (string) ($_POST['password'] ?? ''));
        if ($r['ok']) {
            cardly_flash('Welcome to Cardly! We’ve sent a verification link to your email.');
            cardly_redirect($next ?: 'cardly/dashboard');
        }
        $error = $r['error'];
    } elseif ($do === 'forgot') {
        cardly_request_password_reset((string) ($_POST['email'] ?? ''));
        $notice = 'If an account exists for that email, we’ve sent a password-reset link.';
    } elseif ($do === 'reset') {
        $r = cardly_perform_reset((string) ($_POST['token'] ?? ''), (string) ($_POST['password'] ?? ''));
        if ($r['ok']) {
            cardly_flash('Your password has been updated. Please sign in.');
            cardly_redirect('cardly/login');
        }
        $error = $r['error'];
    }
}

/* --------------------------------------------------------- GET-only actions */
if ($do === 'verify') {
    $ok = cardly_verify_email_token((string) ($_GET['token'] ?? ''));
    $notice = $ok ? '' : '';
} elseif ($do === 'resend') {
    $u = cardly_current_user();
    if ($u) {
        cardly_send_verify_email($u);
        cardly_flash('Verification email sent, check your inbox.');
    }
    cardly_redirect('cardly/dashboard');
}

/* Pages that require a logged-in user. */
if (in_array($do, ['dashboard'], true) && !cardly_is_logged_in()) {
    cardly_redirect('cardly/login?next=/cardly/dashboard');
}

$flash = cardly_take_flash();
$user = cardly_current_user();

$page = [
    'title'     => cardly_title(['login' => 'Sign in', 'signup' => 'Create account', 'dashboard' => 'My cards'][$do] ?? ucfirst($do)),
    'noindex'   => true,
    'is_cardly' => true,
    'canonical' => cardly_link($do),
];
if ($do === 'dashboard') {
    $page['extra_js'] = ['cardly-upsell.js'];
}
require __DIR__ . '/includes/header.php';
?>
<div class="cardly-auth">
<?php if ($flash): ?><div class="cardly-alert cardly-alert--ok"><?= e($flash) ?></div><?php endif; ?>
<?php if ($error): ?><div class="cardly-alert cardly-alert--err"><?= e($error) ?></div><?php endif; ?>
<?php if ($notice): ?><div class="cardly-alert cardly-alert--info"><?= e($notice) ?></div><?php endif; ?>

<?php if ($do === 'login'): ?>
  <form class="cardly-auth__card" method="post" action="<?= eattr(cardly_link('login') . ($next ? '?next=' . rawurlencode($next) : '')) ?>">
    <h1>Welcome back</h1>
    <p class="muted">Sign in to manage your cards.</p>
    <?= cardly_google_button($next) ?>
    <?= csrf_field() ?>
    <?php if ($next): ?><input type="hidden" name="next" value="<?= eattr($next) ?>"><?php endif; ?>
    <label>Email<input type="email" name="email" required autocomplete="email" autofocus></label>
    <label>Password<input type="password" name="password" required autocomplete="current-password"></label>
    <button class="btn btn--primary cardly-auth__btn" type="submit">Sign in</button>
    <div class="cardly-auth__links">
      <a href="<?= eattr(cardly_link('forgot')) ?>">Forgot password?</a>
      <a href="<?= eattr(cardly_link('signup') . ($next ? '?next=' . rawurlencode($next) : '')) ?>">Create an account</a>
    </div>
  </form>

<?php elseif ($do === 'signup'): ?>
  <form class="cardly-auth__card" method="post" action="<?= eattr(cardly_link('signup') . ($next ? '?next=' . rawurlencode($next) : '')) ?>">
    <h1>Create your account</h1>
    <p class="muted">Own your cards and manage them from one place.</p>
    <?= cardly_google_button($next, 'Sign up with Google') ?>
    <?= csrf_field() ?>
    <?php if ($next): ?><input type="hidden" name="next" value="<?= eattr($next) ?>"><?php endif; ?>
    <label>Name<input type="text" name="name" required autocomplete="name" maxlength="100" autofocus></label>
    <label>Email<input type="email" name="email" required autocomplete="email"></label>
    <label>Password<input type="password" name="password" required autocomplete="new-password" minlength="8"></label>
    <p class="cardly-auth__hint">At least 8 characters, with a letter and a number.</p>
    <button class="btn btn--primary cardly-auth__btn" type="submit">Create account</button>
    <div class="cardly-auth__links">
      <a href="<?= eattr(cardly_link('login') . ($next ? '?next=' . rawurlencode($next) : '')) ?>">I already have an account</a>
    </div>
  </form>

<?php elseif ($do === 'forgot'): ?>
  <form class="cardly-auth__card" method="post" action="<?= eattr(cardly_link('forgot')) ?>">
    <h1>Reset your password</h1>
    <p class="muted">Enter your email and we’ll send you a reset link.</p>
    <?= csrf_field() ?>
    <label>Email<input type="email" name="email" required autocomplete="email" autofocus></label>
    <button class="btn btn--primary cardly-auth__btn" type="submit">Send reset link</button>
    <div class="cardly-auth__links"><a href="<?= eattr(cardly_link('login')) ?>">Back to sign in</a></div>
  </form>

<?php elseif ($do === 'reset'):
    $rtoken = (string) ($_POST['token'] ?? $_GET['token'] ?? '');
    $valid = cardly_user_for_reset($rtoken) !== null; ?>
  <?php if ($valid): ?>
  <form class="cardly-auth__card" method="post" action="<?= eattr(cardly_link('reset')) ?>">
    <h1>Choose a new password</h1>
    <?= csrf_field() ?>
    <input type="hidden" name="token" value="<?= eattr($rtoken) ?>">
    <label>New password<input type="password" name="password" required autocomplete="new-password" minlength="8" autofocus></label>
    <p class="cardly-auth__hint">At least 8 characters, with a letter and a number.</p>
    <button class="btn btn--primary cardly-auth__btn" type="submit">Update password</button>
  </form>
  <?php else: ?>
  <div class="cardly-auth__card">
    <h1>Link expired</h1>
    <p class="muted">This reset link is invalid or has expired.</p>
    <a class="btn btn--primary cardly-auth__btn" href="<?= eattr(cardly_link('forgot')) ?>">Request a new link</a>
  </div>
  <?php endif; ?>

<?php elseif ($do === 'verify'):
    $vok = isset($ok) && $ok; ?>
  <div class="cardly-auth__card">
    <h1><?= $vok ? 'Email verified ✓' : 'Verification failed' ?></h1>
    <p class="muted"><?= $vok ? 'Your email is confirmed. Your account is now verified.' : 'This verification link is invalid or has expired.' ?></p>
    <a class="btn btn--primary cardly-auth__btn" href="<?= eattr(url($user ? 'cardly/dashboard' : 'cardly/login')) ?>"><?= $user ? 'Go to dashboard' : 'Sign in' ?></a>
    <?php if (!$vok && $user): ?><div class="cardly-auth__links"><a href="<?= eattr(cardly_link('resend')) ?>">Resend verification email</a></div><?php endif; ?>
  </div>

<?php elseif ($do === 'dashboard'):
    $cards = cardly_cards_for_user((int) $user['id']);
    $verified = (int) $user['email_verified'] === 1;
    $pendingEx = cardly_pending_exchange_count((int) $user['id']);
    $ent = cardly_user_entitlements($user);
    $payPending = cardly_pending_request((int) $user['id']);
    $ownedMeta = cardly_owned_cards_meta((int) $user['id']);
    $metaBySlug = array_column($ownedMeta, null, 'slug');
    $atLimit = !cardly_can_create_card($ent, count($cards));
    $isPro = $ent['plan'] === 'pro';
    $daysLeft = (int) ($ent['daysLeft'] ?? 0);
    $newCardBtn = $atLimit
        ? '<a class="btn btn--primary" href="' . eattr(cardly_link('upgrade') . '?f=card_limit') . '" data-upsell="card_limit">+ New card</a>'
        : '<a class="btn btn--primary" href="' . eattr(cardly_link('new')) . '">+ New card</a>'; ?>
  <div class="cardly-dash">
    <div class="cardly-dash__head">
      <div>
        <nav class="c2-ws-nav" aria-label="Cardly workspace">
          <a class="c2-ws-tab is-active" href="<?= eattr(cardly_link('dashboard')) ?>" aria-current="page">My Cards</a>
          <a class="c2-ws-tab" href="<?= eattr(cardly_link('contacts')) ?>">Contacts<?php if ($pendingEx > 0): ?> <span class="c2-ws-badge"><?= (int) $pendingEx ?></span><?php endif; ?></a>
          <a class="c2-ws-tab" href="<?= eattr(cardly_link('discover')) ?>">Discover</a>
        </nav>
        <h1>Your cards</h1>
        <p class="muted">Signed in as <strong><?= e($user['email']) ?></strong>
          <?php if ($verified): ?><span class="cardly-badge cardly-badge--ok">✓ Verified</span>
          <?php else: ?><span class="cardly-badge cardly-badge--warn">Unverified</span><?php endif; ?>
        </p>
      </div>
      <div class="cardly-dash__actions">
        <a class="btn btn--ghost" href="<?= eattr(cardly_link('contacts')) ?>">My Contacts</a>
        <?= $newCardBtn ?>
        <a class="btn btn--ghost" href="<?= eattr(cardly_link('logout')) ?>">Sign out</a>
      </div>
    </div>

    <div class="cardly-plan" style="display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;margin:0 0 16px;padding:14px 18px;border-radius:14px;border:1px solid rgba(148,163,184,.35)">
      <div>
        <?php if ($isPro): ?>
          <strong>Pro</strong> until <?= e(gmdate('j M Y', (int) strtotime((string) $ent['expiresAt'] . ' UTC'))) ?> · up to <?= (int) $ent['maxCards'] ?> cards
        <?php else: ?>
          <strong>Free plan</strong> · 1 card
        <?php endif; ?>
        <?php if ($payPending): ?><span class="cardly-badge cardly-badge--warn">Payment pending confirmation</span><?php endif; ?>
      </div>
      <?php if (!$isPro && !$payPending): ?>
        <a class="btn btn--primary btn--sm" href="<?= eattr(cardly_link('upgrade')) ?>">Go Pro</a>
      <?php endif; ?>
    </div>

    <?php if ($isPro && $daysLeft <= 7 && !$payPending): ?>
    <div class="cardly-alert cardly-alert--info" role="status">
      Pro ends in <?= $daysLeft ?> day<?= $daysLeft === 1 ? '' : 's' ?>. Your cards stay live; Pro features stop.
      <a href="<?= eattr(cardly_link('upgrade')) ?>">Renew</a>
    </div>
    <?php endif; ?>

    <?php if (!$verified): ?>
    <div class="cardly-alert cardly-alert--info">
      Please verify your email to secure your account.
      <a href="<?= eattr(cardly_link('resend')) ?>">Resend verification email</a>
    </div>
    <?php endif; ?>

    <?php if (!$cards): ?>
      <div class="cardly-dash__empty">
        <p>You don’t have any cards yet.</p>
        <p class="muted" style="font-size:14px">Made a card before accounts existed? Cards with your email are added here automatically. For any other card, open its secret edit link while signed in and it joins your account.</p>
        <a class="btn btn--primary" href="<?= eattr(cardly_link('new')) ?>">Create your first card</a>
      </div>
    <?php else: ?>
      <div class="cardly-dash__grid">
        <?php foreach ($cards as $c): ?>
          <div class="cardly-dash__card">
            <div class="cardly-dash__card-body">
              <h3><?= e($c['name'] ?: $c['slug']) ?></h3>
              <p class="muted"><?= e(cardly_display_link($c['slug'])) ?>
                <?php if ((int) $c['published'] !== 1): ?><span class="cardly-badge cardly-badge--warn">Draft</span>
                <?php elseif ($c['shared']): ?><span class="cardly-badge cardly-badge--ok">Shared</span>
                <?php else: ?><span class="cardly-badge cardly-badge--private">Private</span><?php endif; ?>
              </p>
            </div>
            <div class="cardly-dash__card-actions">
              <a class="btn btn--ghost btn--sm" href="<?= eattr(cardly_link($c['slug'])) ?>" target="_blank" rel="noopener">View</a>
              <a class="btn btn--primary btn--sm" href="<?= eattr(cardly_link($c['slug'] . '/edit')) ?>">Edit</a>
              <?php if (isset($metaBySlug[$c['slug']]) && !cardly_card_editable($ent, $metaBySlug[$c['slug']], $ownedMeta)): ?>
                <span class="cardly-badge cardly-badge--warn">Read-only on Free</span>
              <?php endif; ?>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </div>
  <script>
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-upsell]');
    if (!a || !window.CardlyUpsell) return;
    e.preventDefault();
    window.CardlyUpsell.configure({ base: <?= json_encode(SITE_URL) ?>, cardlyBase: <?= json_encode(rtrim(cardly_link(), '/')) ?> });
    window.CardlyUpsell.open(a.getAttribute('data-upsell'));
  });
  </script>
<?php endif; ?>
</div>
<?php require __DIR__ . '/includes/footer.php'; ?>

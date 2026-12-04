<?php
/**
 * Cardly — Go Pro (/upgrade). Shows Free vs Pro, the owner's payment
 * instructions and QR codes, and the "I've paid" form. Payments are
 * confirmed by hand in admin/cardly.php.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/cardly_auth.php';
require_once __DIR__ . '/includes/analytics.php';
require_once __DIR__ . '/includes/cardly_billing.php';

$feature = preg_replace('/[^a-z_]/', '', (string) ($_GET['f'] ?? ''));

$user = cardly_current_user();
if (!$user) {
    header('Location: ' . cardly_link('login') . '?next=' . rawurlencode('/upgrade' . ($feature !== '' ? '?f=' . $feature : '')));
    exit;
}

header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex, nofollow');

analytics_log($_SERVER['HTTP_HOST'] ?? '', '/upgrade', 'upgrade_view' . ($feature !== '' ? ':' . $feature : ''));

$prices   = cardly_prices();
$billing  = cardly_billing_pdo() !== null;
$ent      = cardly_user_entitlements($user);
$pending  = $billing ? cardly_pending_request((int) $user['id']) : null;
$payNote  = $billing ? cardly_setting_get('pay_note') : '';
$qrs = [];
if ($billing) {
    for ($i = 1; $i <= 3; $i++) {
        $file = basename(cardly_setting_get('pay_qr_' . $i));
        if ($file !== '' && is_file(UPLOADS_PATH . '/cardly/paymedia/' . $file)) {
            $qrs[] = ['src' => url('uploads/cardly/paymedia/' . $file), 'label' => cardly_setting_get('pay_qr_' . $i . '_label')];
        }
    }
}
$methods = ['esewa' => 'eSewa', 'khalti' => 'Khalti', 'bank' => 'Bank transfer'];

$intro = [
    'template'   => 'This template is part of Pro.',
    'branding'   => 'Hiding “Powered by Cardly” is part of Pro.',
    'export'     => 'Print PDF, SVG and other sizes are part of Pro.',
    'card_limit' => 'Free includes 1 card. Pro gives you up to 5.',
][$feature] ?? '';

$page = [
    'title'     => cardly_title('Go Pro'),
    'description' => 'Cardly Pro: up to 5 cards, all 12 templates, every export format, and no Cardly branding.',
    'canonical' => cardly_link('upgrade'),
    'noindex'   => true,
    'is_cardly' => true,
];

require __DIR__ . '/includes/header.php';
?>
<style>
.cp-wrap{max-width:860px;margin:0 auto;padding:32px 16px 64px}
.cp-wrap h1{font-size:clamp(26px,4vw,36px);line-height:1.2;margin:0 0 8px}
.cp-lead{color:var(--muted,#64748b);font-size:16px;margin:0 0 24px}
.cp-intro{display:inline-block;margin:0 0 14px;padding:6px 12px;border-radius:999px;background:rgba(99,102,241,.12);color:#4f46e5;font-weight:600;font-size:14px}
.cp-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin:0 0 28px}
.cp-card{border:1px solid rgba(148,163,184,.35);border-radius:16px;padding:20px;background:var(--surface,#fff)}
.cp-card--pro{border-color:#818cf8;box-shadow:0 8px 30px rgba(99,102,241,.15)}
.cp-card h2{font-size:18px;margin:0 0 4px}
.cp-price{font-size:15px;margin:0 0 14px;color:var(--muted,#64748b)}
.cp-price b{font-size:22px;color:var(--text,#0f172a)}
.cp-card ul{margin:0;padding-left:18px;line-height:1.8}
.cp-status{border-radius:14px;padding:16px 18px;margin:0 0 24px;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.35)}
.cp-status--wait{background:rgba(245,158,11,.1);border-color:rgba(245,158,11,.4)}
.cp-steps{border:1px solid rgba(148,163,184,.35);border-radius:16px;padding:20px;margin:0 0 24px}
.cp-steps h2{font-size:18px;margin:0 0 10px}
.cp-note{white-space:pre-line;margin:0 0 14px}
.cp-qrs{display:flex;gap:16px;flex-wrap:wrap}
.cp-qrs figure{margin:0;text-align:center}
.cp-qrs img{width:180px;height:180px;object-fit:contain;border-radius:12px;background:#fff;border:1px solid #e2e8f0}
.cp-qrs figcaption{font-size:14px;margin-top:6px;font-weight:600}
.cp-form{display:grid;gap:14px}
.cp-form fieldset{border:0;padding:0;margin:0;display:flex;gap:10px;flex-wrap:wrap}
.cp-form legend{font-weight:600;margin-bottom:8px}
.cp-opt{display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 14px;border:1px solid rgba(148,163,184,.5);border-radius:12px;cursor:pointer}
.cp-opt:has(input:checked){border-color:#6366f1;background:rgba(99,102,241,.08)}
.cp-msg{min-height:1.5em}
.cp-msg.is-err{color:#dc2626}
</style>

<div class="cp-wrap">
  <?php if ($intro !== ''): ?><p class="cp-intro"><?= e($intro) ?></p><?php endif; ?>
  <h1>Cardly Pro</h1>
  <p class="cp-lead"><?= e(cardly_format_npr($prices[1]['paisa'])) ?> for a month · <?= e(cardly_format_npr($prices[12]['paisa'])) ?> for a year. Pay with eSewa, Khalti or bank transfer.</p>

  <div class="cp-grid">
    <div class="cp-card">
      <h2>Free</h2>
      <p class="cp-price"><b>Rs 0</b> forever</p>
      <ul>
        <li>1 card</li>
        <li>6 core templates</li>
        <li>PNG export of the Mobile format, with QR</li>
        <li>“Powered by Cardly” shown</li>
      </ul>
    </div>
    <div class="cp-card cp-card--pro">
      <h2>Pro</h2>
      <p class="cp-price"><b><?= e(cardly_format_npr($prices[1]['paisa'])) ?></b> a month or <b><?= e(cardly_format_npr($prices[12]['paisa'])) ?></b> a year</p>
      <ul>
        <li>Up to 5 cards</li>
        <li>All 12 templates</li>
        <li>Every format: PNG, JPEG, print PDF, SVG, all sizes</li>
        <li>Hide “Powered by Cardly”</li>
      </ul>
    </div>
  </div>

<?php if (!$billing): ?>
  <div class="cp-status cp-status--wait" role="status">
    <b>Pro needs an account; accounts are being set up.</b>
    <p class="muted" style="margin:6px 0 0">Please check back soon.</p>
  </div>
<?php else: ?>

  <?php if ($ent['plan'] === 'pro'): ?>
  <div class="cp-status" role="status">
    <b>You’re on Pro</b> until <?= e(gmdate('j M Y', (int) strtotime((string) $ent['expiresAt'] . ' UTC'))) ?>
    (<?= (int) $ent['daysLeft'] ?> day<?= (int) $ent['daysLeft'] === 1 ? '' : 's' ?> left). Paying again adds the new period on top.
  </div>
  <?php endif; ?>

  <?php if ($pending): ?>
  <div class="cp-status cp-status--wait" role="status">
    <b>Pending confirmation — usually within a few hours.</b>
    <p style="margin:6px 0 0">
      <?= e(cardly_format_npr((int) $pending['amount_paisa'])) ?> for <?= e($prices[(int) $pending['period_months']]['label'] ?? ((int) $pending['period_months'] . ' months')) ?>
      by <?= e($methods[$pending['method']] ?? $pending['method']) ?> · Transaction ID <?= e($pending['txn_ref']) ?>
      · sent <?= e(gmdate('j M Y, H:i', (int) strtotime((string) $pending['created_at'] . ' UTC'))) ?> UTC
    </p>
  </div>
  <?php else: ?>

  <div class="cp-steps">
    <h2>1. Pay</h2>
    <?php if ($payNote !== ''): ?><p class="cp-note"><?= e($payNote) ?></p><?php endif; ?>
    <?php if ($qrs): ?>
    <div class="cp-qrs">
      <?php foreach ($qrs as $q): ?>
      <figure><img src="<?= eattr($q['src']) ?>" alt="<?= eattr(($q['label'] ?: 'Payment') . ' QR code') ?>" loading="lazy" width="180" height="180"><?php if ($q['label'] !== ''): ?><figcaption><?= e($q['label']) ?></figcaption><?php endif; ?></figure>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>
    <?php if ($payNote === '' && !$qrs): ?><p class="muted">Payment details will appear here shortly.</p><?php endif; ?>
  </div>

  <div class="cp-steps">
    <h2>2. Tell us you’ve paid</h2>
    <form class="cp-form" id="cpForm" enctype="multipart/form-data" novalidate>
      <input type="hidden" name="csrf_token" value="<?= eattr(csrf_token()) ?>">
      <input type="hidden" name="action" value="request">
      <fieldset>
        <legend>Plan</legend>
        <?php foreach ($prices as $m => $p): ?>
        <label class="cp-opt"><input type="radio" name="months" value="<?= (int) $m ?>" <?= $m === 12 ? 'checked' : '' ?>> <?= e($p['label']) ?> · <?= e(cardly_format_npr($p['paisa'])) ?></label>
        <?php endforeach; ?>
      </fieldset>
      <fieldset>
        <legend>Paid with</legend>
        <?php $first = true; foreach ($methods as $k => $lbl): ?>
        <label class="cp-opt"><input type="radio" name="method" value="<?= eattr($k) ?>" <?= $first ? 'checked' : '' ?>> <?= e($lbl) ?></label>
        <?php $first = false; endforeach; ?>
      </fieldset>
      <div class="field">
        <label class="field__label" for="cpTxn">Transaction ID</label>
        <input class="input" id="cpTxn" name="txn_ref" maxlength="80" required autocomplete="off">
      </div>
      <div class="field">
        <label class="field__label" for="cpPhone">Phone number you paid from</label>
        <input class="input" id="cpPhone" name="phone" type="tel" inputmode="tel" maxlength="20" required autocomplete="tel">
      </div>
      <div class="field">
        <label class="field__label" for="cpProof">Screenshot of the payment (optional)</label>
        <input class="input" id="cpProof" name="proof" type="file" accept="image/jpeg,image/png,image/webp">
      </div>
      <button class="btn btn--primary btn--block" type="submit" id="cpSubmit"><?= $ent['plan'] === 'pro' ? 'Extend Pro' : 'Send for confirmation' ?></button>
      <p class="cp-msg" id="cpMsg" role="alert" aria-live="polite"></p>
    </form>
  </div>
  <?php endif; ?>
<?php endif; ?>
</div>

<script>
(function () {
  var form = document.getElementById('cpForm');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = document.getElementById('cpMsg');
    var btn = document.getElementById('cpSubmit');
    msg.className = 'cp-msg';
    if (!form.txn_ref.value.trim() || !form.phone.value.trim()) {
      msg.className = 'cp-msg is-err';
      msg.textContent = 'Please enter the transaction ID and your phone number.';
      return;
    }
    btn.disabled = true;
    msg.textContent = 'Sending…';
    fetch(<?= json_encode(url('api/cardly-billing.php')) ?>, { method: 'POST', body: new FormData(form), credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (r.ok) { window.location.reload(); return; }
        btn.disabled = false;
        msg.className = 'cp-msg is-err';
        msg.textContent = r.error || 'Something went wrong. Please try again.';
      })
      .catch(function () {
        btn.disabled = false;
        msg.className = 'cp-msg is-err';
        msg.textContent = 'Could not reach Cardly. Check your connection and try again.';
      });
  });
})();
</script>
<?php require __DIR__ . '/includes/footer.php'; ?>

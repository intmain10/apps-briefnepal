<?php
/**
 * Admin — Cardly Pro: payment requests, plan grants, payment settings, numbers.
 * @package Toolzy\Admin
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
require_admin();
require_once __DIR__ . '/includes/layout.php';
require_once __DIR__ . '/../includes/cardly_auth.php';
require_once __DIR__ . '/../includes/cardly_billing.php';
require_once __DIR__ . '/../includes/analytics.php';

$tabs = ['requests' => 'Requests', 'plans' => 'Plans', 'settings' => 'Payment settings', 'numbers' => 'Numbers'];
$tab = (string) ($_GET['tab'] ?? 'requests');
if (!isset($tabs[$tab])) {
    $tab = 'requests';
}
$notice = '';
$error = '';
$now = gmdate('Y-m-d H:i:s');
$billing = cardly_billing_pdo() !== null;
$methods = ['esewa' => 'eSewa', 'khalti' => 'Khalti', 'bank' => 'Bank transfer'];
$fmtDate = static fn(?string $dt): string => $dt ? gmdate('j M Y', (int) strtotime($dt . ' UTC')) : '—';

/* ------------------------------------------------------------------- POSTs */
if ($billing && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!csrf_verify($_POST['csrf_token'] ?? null)) {
        $error = 'Your session expired. Please try again.';
    } else {
        $do = (string) ($_POST['do'] ?? '');
        if ($do === 'approve') {
            $id = (int) ($_POST['id'] ?? 0);
            $sub = cardly_approve_request($id, $now);
            if ($sub) {
                $req = cardly_billing_row('SELECT user_id FROM cardly_payment_requests WHERE id = ?', [$id]);
                $u = $req ? cardly_user_by_id((int) $req['user_id']) : null;
                if ($u) {
                    cardly_mail_plan_approved($u, $sub);
                }
                $notice = 'Approved. Pro runs until ' . $fmtDate((string) $sub['expires_at']) . ($u ? ' and ' . $u['email'] . ' was emailed.' : '.');
            } else {
                $error = 'That request was already handled.';
            }
        } elseif ($do === 'reject') {
            $id = (int) ($_POST['id'] ?? 0);
            $reason = trim((string) ($_POST['reason'] ?? ''));
            if ($reason === '') {
                $error = 'Please give a reason so the customer knows what to fix.';
            } elseif (cardly_reject_request($id, $reason, $now)) {
                $req = cardly_billing_row('SELECT user_id FROM cardly_payment_requests WHERE id = ?', [$id]);
                $u = $req ? cardly_user_by_id((int) $req['user_id']) : null;
                if ($u) {
                    cardly_mail_request_rejected($u, $reason);
                }
                $notice = 'Rejected' . ($u ? ' and ' . $u['email'] . ' was emailed.' : '.');
            } else {
                $error = 'That request was already handled.';
            }
        } elseif ($do === 'grant') {
            $uid = (int) ($_POST['user_id'] ?? 0);
            $months = max(1, min(36, (int) ($_POST['months'] ?? 0)));
            $u = cardly_user_by_id($uid);
            if (!$u) {
                $error = 'User not found.';
            } else {
                $sub = cardly_grant($uid, $months, 'Admin grant: ' . trim((string) ($_POST['note'] ?? '')), null, $now);
                $notice = 'Granted ' . $months . ' month' . ($months === 1 ? '' : 's') . ' to ' . $u['email'] . '. Pro runs until ' . $fmtDate((string) $sub['expires_at']) . '.';
            }
            $tab = 'plans';
        } elseif ($do === 'settings') {
            cardly_setting_set('pay_note', mb_substr(trim((string) ($_POST['pay_note'] ?? '')), 0, 2000));
            $mail = trim((string) ($_POST['notify_email'] ?? ''));
            if ($mail !== '' && !filter_var($mail, FILTER_VALIDATE_EMAIL)) {
                $error = 'The alert email address is not valid, so it was not saved.';
            } else {
                cardly_setting_set('notify_email', $mail);
            }
            for ($i = 1; $i <= 3; $i++) {
                cardly_setting_set('pay_qr_' . $i . '_label', mb_substr(trim((string) ($_POST['pay_qr_' . $i . '_label'] ?? '')), 0, 60));
                $old = basename(cardly_setting_get('pay_qr_' . $i));
                $remove = !empty($_POST['pay_qr_' . $i . '_remove']);
                $file = $_FILES['pay_qr_' . $i] ?? null;
                $new = null;
                if ($file && (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
                    $new = cardly_store_image_upload($file, cardly_paymedia_dir());
                    if ($new === null) {
                        $error = 'QR ' . $i . ' must be a JPG, PNG or WebP image under 5 MB.';
                    }
                }
                if (($new !== null || $remove) && $old !== '') {
                    @unlink(cardly_paymedia_dir() . '/' . $old);
                    cardly_setting_set('pay_qr_' . $i, '');
                }
                if ($new !== null) {
                    cardly_setting_set('pay_qr_' . $i, $new);
                }
            }
            if ($error === '') {
                $notice = 'Payment settings saved.';
            }
            $tab = 'settings';
        }
    }
}

admin_head('Cardly Pro');
?>
<style>
.cx-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}
.cx-tabs a{padding:8px 14px;border-radius:999px;border:1px solid var(--border,#e2e8f0);text-decoration:none}
.cx-tabs a.is-on{background:var(--primary,#6366f1);color:#fff;border-color:transparent}
.cx-table{width:100%;border-collapse:collapse;font-size:14px}
.cx-table th,.cx-table td{padding:10px 8px;border-bottom:1px solid var(--border,#e2e8f0);text-align:left;vertical-align:top}
.cx-proof{width:72px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--border,#e2e8f0)}
.cx-warn{color:#b45309;font-weight:600}
.cx-stat{display:inline-block;min-width:150px;margin:0 12px 12px 0;padding:14px 16px;border-radius:14px;border:1px solid var(--border,#e2e8f0)}
.cx-stat b{display:block;font-size:24px}
.cx-form{display:grid;gap:12px;max-width:560px}
</style>
<?php
if ($notice) echo '<div class="notice notice--success mb-4">' . e($notice) . '</div>';
if ($error) echo '<div class="notice notice--error mb-4">' . e($error) . '</div>';

if (!$billing) {
    echo '<p class="muted">Cardly Pro needs the MySQL database. It is not connected.</p>';
    admin_foot();
    exit;
}
?>
<nav class="cx-tabs">
  <?php foreach ($tabs as $k => $label): ?>
  <a href="?tab=<?= eattr($k) ?>" class="<?= $tab === $k ? 'is-on' : '' ?>"><?= e($label) ?></a>
  <?php endforeach; ?>
</nav>

<?php if ($tab === 'requests'):
    $rows = cardly_billing_rows("SELECT * FROM cardly_payment_requests ORDER BY (status = 'pending') DESC, id DESC LIMIT 100");
    if (!$rows): ?>
  <p class="muted">No payment requests yet.</p>
<?php else: ?>
  <table class="cx-table">
    <thead><tr><th>When</th><th>Customer</th><th>Amount</th><th>Paid with</th><th>Proof</th><th>Status</th></tr></thead>
    <tbody>
    <?php foreach ($rows as $r): $u = cardly_user_by_id((int) $r['user_id']); ?>
      <tr>
        <td><?= e(time_ago((string) $r['created_at'])) ?></td>
        <td><?= e($u['email'] ?? ('User #' . (int) $r['user_id'])) ?><br><span class="muted"><?= e($r['phone']) ?></span></td>
        <td><b><?= e(cardly_format_npr((int) $r['amount_paisa'])) ?></b><br><span class="muted"><?= (int) $r['period_months'] ?> month<?= (int) $r['period_months'] === 1 ? '' : 's' ?></span></td>
        <td><?= e($methods[$r['method']] ?? $r['method']) ?><br>ID: <?= e($r['txn_ref']) ?>
          <?php if (!empty($r['duplicate_of'])): ?><br><span class="cx-warn">⚠ Same ID as request #<?= (int) $r['duplicate_of'] ?></span><?php endif; ?></td>
        <td><?php if (!empty($r['proof_path'])): ?><a href="cardly-proof.php?id=<?= (int) $r['id'] ?>" target="_blank" rel="noopener"><img class="cx-proof" src="cardly-proof.php?id=<?= (int) $r['id'] ?>" alt="Payment screenshot"></a><?php else: ?><span class="muted">None</span><?php endif; ?></td>
        <td>
          <?php if ($r['status'] === 'pending'): ?>
          <form method="post" style="display:inline"><?= csrf_field() ?><input type="hidden" name="do" value="approve"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><button class="btn btn--primary btn--sm">Approve</button></form>
          <form method="post" class="mt-2" style="display:flex;gap:6px"><?= csrf_field() ?><input type="hidden" name="do" value="reject"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><input class="input" name="reason" placeholder="Reason (required)" required style="min-width:160px"><button class="btn btn--ghost btn--sm">Reject</button></form>
          <?php else: ?>
          <?= e(ucfirst((string) $r['status'])) ?> <?= e($fmtDate($r['reviewed_at'] ?? null)) ?><?php if (!empty($r['admin_note'])): ?><br><span class="muted"><?= e($r['admin_note']) ?></span><?php endif; ?>
          <?php endif; ?>
        </td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
<?php endif; endif; ?>

<?php if ($tab === 'plans'):
    $q = trim((string) ($_GET['q'] ?? ''));
    $found = $q !== '' ? cardly_user_by_email($q) : null; ?>
  <form method="get" class="cx-form" style="grid-template-columns:1fr auto">
    <input type="hidden" name="tab" value="plans">
    <input class="input" type="email" name="q" value="<?= eattr($q) ?>" placeholder="Customer email" required>
    <button class="btn btn--primary">Find</button>
  </form>
  <?php if ($q !== '' && !$found): ?><p class="muted mt-4">No account with that email.</p><?php endif; ?>
  <?php if ($found): $ent = cardly_user_entitlements($found); ?>
  <div class="widget mt-4" style="border-radius:16px">
    <p><b><?= e($found['name']) ?></b> · <?= e($found['email']) ?></p>
    <p>Plan: <b><?= e(ucfirst($ent['plan'])) ?></b><?= $ent['plan'] === 'pro' ? ' until ' . e($fmtDate($ent['expiresAt'])) : '' ?></p>
    <form method="post" class="cx-form mt-4"><?= csrf_field() ?>
      <input type="hidden" name="do" value="grant"><input type="hidden" name="user_id" value="<?= (int) $found['id'] ?>">
      <label>Months <input class="input" type="number" name="months" min="1" max="36" value="1" required></label>
      <label>Note <input class="input" name="note" maxlength="200" placeholder="e.g. Paid in cash"></label>
      <button class="btn btn--primary">Grant Pro</button>
    </form>
  </div>
  <?php endif; ?>
  <h2 class="mt-6" style="font-size:18px">Active Pro accounts</h2>
  <?php $subs = cardly_billing_rows("SELECT user_id, MAX(expires_at) AS expires_at FROM cardly_subscriptions WHERE status = 'active' AND expires_at > ? GROUP BY user_id ORDER BY expires_at ASC LIMIT 200", [$now]); ?>
  <?php if (!$subs): ?><p class="muted">None yet.</p><?php else: ?>
  <table class="cx-table"><thead><tr><th>Customer</th><th>Pro until</th></tr></thead><tbody>
    <?php foreach ($subs as $s): $u = cardly_user_by_id((int) $s['user_id']); ?>
    <tr><td><?= e($u['email'] ?? ('User #' . (int) $s['user_id'])) ?></td><td><?= e($fmtDate($s['expires_at'])) ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>
  <?php endif; ?>
<?php endif; ?>

<?php if ($tab === 'settings'): ?>
  <form method="post" enctype="multipart/form-data" class="cx-form"><?= csrf_field() ?>
    <input type="hidden" name="do" value="settings">
    <label>Payment instructions (shown on the upgrade page)
      <textarea class="input" name="pay_note" rows="6" placeholder="eSewa ID: 98XXXXXXXX&#10;Bank: … Account name: … Account no: …"><?= e(cardly_setting_get('pay_note')) ?></textarea></label>
    <label>Email me new payment requests at
      <input class="input" type="email" name="notify_email" value="<?= eattr(cardly_setting_get('notify_email')) ?>"></label>
    <?php for ($i = 1; $i <= 3; $i++): $f = basename(cardly_setting_get('pay_qr_' . $i)); ?>
    <fieldset style="border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:12px">
      <legend>QR code <?= $i ?></legend>
      <?php if ($f !== '' && is_file(UPLOADS_PATH . '/cardly/paymedia/' . $f)): ?>
        <img src="<?= eattr(url('uploads/cardly/paymedia/' . $f)) ?>" alt="" style="width:120px;height:120px;object-fit:contain;display:block;margin-bottom:8px">
        <label><input type="checkbox" name="pay_qr_<?= $i ?>_remove" value="1"> Remove</label>
      <?php endif; ?>
      <input class="input" type="file" name="pay_qr_<?= $i ?>" accept="image/jpeg,image/png,image/webp">
      <input class="input mt-2" name="pay_qr_<?= $i ?>_label" value="<?= eattr(cardly_setting_get('pay_qr_' . $i . '_label')) ?>" placeholder="Label, e.g. eSewa" maxlength="60">
    </fieldset>
    <?php endfor; ?>
    <button class="btn btn--primary">Save payment settings</button>
  </form>
<?php endif; ?>

<?php if ($tab === 'numbers'):
    $n = cardly_billing_numbers($now);
    $pdo = cardly_billing_pdo();
    $count = static function (string $sql) use ($pdo): int {
        try { return (int) $pdo->query($sql)->fetchColumn(); } catch (Throwable $e) { return 0; }
    };
    $signups30 = $count("SELECT COUNT(*) FROM cardly_users WHERE created_at >= (UTC_TIMESTAMP() - INTERVAL 30 DAY)");
    $published = $count('SELECT COUNT(*) FROM cardly_cards WHERE published = 1'); ?>
  <div>
    <span class="cx-stat"><b><?= (int) $n['activePro'] ?></b>Active Pro</span>
    <span class="cx-stat"><b><?= (int) $n['pendingRequests'] ?></b>Waiting for you</span>
    <span class="cx-stat"><b><?= $signups30 ?></b>Sign-ups, last 30 days</span>
    <span class="cx-stat"><b><?= $published ?></b>Published cards</span>
    <?php $act = cardly_activation_numbers($now); ?>
    <span class="cx-stat"><b><?= (int) $act['activated'] ?> of <?= (int) $act['published'] ?></b>Activated (last 30 days)</span>
  </div>
  <h2 class="mt-6" style="font-size:18px">Revenue (confirmed payments)</h2>
  <table class="cx-table"><thead><tr><th>Month</th><th>Amount</th></tr></thead><tbody>
    <?php foreach ($n['revenueByMonth'] as $m => $paisa): ?>
    <tr><td><?= e(gmdate('F Y', (int) strtotime($m . '-01 UTC'))) ?></td><td><?= e(cardly_format_npr((int) $paisa)) ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>
  <h2 class="mt-6" style="font-size:18px">Templates in use</h2>
  <?php if (!$n['templateUsage']): ?><p class="muted">No cards yet.</p><?php else: $free = cardly_free_templates(); ?>
  <table class="cx-table"><thead><tr><th>Template</th><th>Cards</th><th>Plan</th></tr></thead><tbody>
    <?php foreach ($n['templateUsage'] as $t => $c): ?>
    <tr><td><?= e($t) ?></td><td><?= (int) $c ?></td><td><?= in_array($t, $free, true) ? 'Free' : 'Pro' ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>
  <?php endif; ?>

  <?php
  // CDY-001 — Pro funnel and payment-queue health (read-only).
  $fDays = cardly_funnel_days($_GET['days'] ?? '30');
  $fLog = cardly_funnel_log_counts($fDays);
  $fPay = cardly_payment_funnel($now, $fDays);
  $fSteps = cardly_funnel_steps($fLog, $fPay);
  $periodLabel = static fn($m): string => ((int) $m === 12) ? 'Yearly (12 months)' : ((int) $m === 1 ? 'Monthly (1 month)' : (int) $m . ' months');
  ?>
  <h2 class="mt-6" style="font-size:18px" id="funnel">Pro funnel</h2>
  <nav class="cx-tabs" aria-label="Funnel window">
    <?php foreach ([7, 30] as $d): ?>
    <a href="?tab=numbers&amp;days=<?= $d ?>#funnel" class="<?= $fDays === $d ? 'is-on' : '' ?>">Last <?= $d ?> days</a>
    <?php endforeach; ?>
  </nav>
  <p class="muted" style="font-size:13px">Last <?= (int) $fDays ?> days including today (UTC). Steps marked “approximate” come from the anonymous page logs (no user id; the upsell beacon is not signed in), so they are totals per window, not people followed through the steps. Requests and approvals are requests submitted in the window, with their status today.</p>
  <table class="cx-table"><thead><tr><th>Step</th><th>Count</th><th>From the step before</th></tr></thead><tbody>
    <?php foreach ($fSteps as $st): ?>
    <tr><td><?= e($st['label']) ?><?= $st['approximate'] ? ' <span class="muted">(approximate)</span>' : '' ?></td><td><?= (int) $st['count'] ?></td><td><?= e($st['rate'] === '' ? '' : $st['rate']) ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>

  <h3 class="mt-4" style="font-size:15px">Upsell sheets by feature <span class="muted">(approximate)</span></h3>
  <?php if (!$fLog['upsell']): ?><p class="muted">None in this window.</p><?php else: ?>
  <table class="cx-table"><thead><tr><th>Feature</th><th>Sheets shown</th></tr></thead><tbody>
    <?php foreach ($fLog['upsell'] as $feat => $c): ?>
    <tr><td><?= e((string) $feat) ?></td><td><?= (int) $c ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>
  <?php endif; ?>

  <h3 class="mt-4" style="font-size:15px">Payment requests</h3>
  <div>
    <span class="cx-stat"><b><?= (int) $fPay['byStatus']['approved'] ?></b>Approved</span>
    <span class="cx-stat"><b><?= (int) $fPay['byStatus']['rejected'] ?></b>Rejected</span>
    <span class="cx-stat"><b><?= (int) $fPay['byStatus']['pending'] ?></b>Pending</span>
    <span class="cx-stat"><b><?= (int) $fPay['duplicates'] ?></b>Duplicate-flagged</span>
  </div>
  <?php if (!$fPay['requests']): ?><p class="muted">No requests in this window.</p><?php else: ?>
  <table class="cx-table"><thead><tr><th>By method</th><th>Requests</th></tr></thead><tbody>
    <?php foreach ($fPay['byMethod'] as $m => $c): ?>
    <tr><td><?= e($methods[$m] ?? (string) $m) ?></td><td><?= (int) $c ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>
  <table class="cx-table mt-4"><thead><tr><th>By period</th><th>Requests</th></tr></thead><tbody>
    <?php foreach ($fPay['byPeriod'] as $m => $c): ?>
    <tr><td><?= e($periodLabel($m)) ?></td><td><?= (int) $c ?></td></tr>
    <?php endforeach; ?>
  </tbody></table>
  <?php endif; ?>

  <h3 class="mt-4" style="font-size:15px">Payment queue health</h3>
  <div>
    <span class="cx-stat"><b><?= e(cardly_funnel_hours($fPay['reviewHoursMedian'])) ?></b>Median request → review (<?= (int) $fPay['reviewed'] ?> reviewed)</span>
    <span class="cx-stat"><b><?= e(cardly_funnel_hours($fPay['reviewHoursMax'])) ?></b>Longest request → review</span>
    <span class="cx-stat"><b class="<?= ($fPay['oldestPendingHours'] ?? 0) >= 24 ? 'cx-warn' : '' ?>"><?= e(cardly_funnel_hours($fPay['oldestPendingHours'])) ?></b>Oldest pending request (all time)</span>
  </div>
<?php endif;
admin_foot();

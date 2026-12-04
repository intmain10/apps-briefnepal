<?php
/**
 * Cardly daily job — emails "Your Cardly Pro ends soon" reminders 7 days,
 * 1 day and on the day a Pro period ends. Command line only.
 *
 * Set up once in Hostinger hPanel → Advanced → Cron Jobs, daily (e.g. 09:00):
 *   php /home/<account>/public_html/apps/cardly-cron.php
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Forbidden';
    exit;
}

require_once __DIR__ . '/includes/cardly_auth.php';
require_once __DIR__ . '/includes/cardly_billing.php';

$subjects = [
    '7d' => 'Your Cardly Pro ends in 7 days',
    '1d' => 'Your Cardly Pro ends tomorrow',
    '0d' => 'Your Cardly Pro ends today',
];

$sent = 0;
foreach (cardly_due_reminders(gmdate('Y-m-d H:i:s')) as $due) {
    $sub = $due['sub'];
    $user = cardly_user_by_id((int) $sub['user_id']);
    if ($user && !empty($user['email'])) {
        $end = gmdate('j F Y', (int) strtotime((string) $sub['expires_at'] . ' UTC'));
        cardly_mail(
            (string) $user['email'],
            $subjects[$due['milestone']],
            '<p>Hi ' . e((string) ($user['name'] ?? '')) . ',</p>'
            . '<p>Your Cardly Pro ends on <b>' . e($end) . '</b>. Your cards stay live after that, but Pro features stop: extra cards become read-only and Pro templates, exports and hidden branding switch off for new changes.</p>'
            . '<p><a href="' . eattr(cardly_link('upgrade')) . '" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#6366f1;color:#fff;text-decoration:none;font-weight:700">Renew Pro</a></p>'
        );
        $sent++;
    }
    cardly_mark_reminded((int) $sub['id'], $due['milestone']);
}

echo $sent . ' reminder' . ($sent === 1 ? '' : 's') . PHP_EOL;

<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/includes/cardly.php';
require_once $root . '/includes/cardly_billing.php';
require_once __DIR__ . '/support/billing_db.php';

return [
    '7-day reminder is due' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
        $due = cardly_due_reminders('2027-01-25 08:00:00');
        assert_same([1, '7d'], [count($due), $due[0]['milestone'] ?? null]); },
    'reminders are not sent twice' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
        $due = cardly_due_reminders('2027-01-25 08:00:00');
        cardly_mark_reminded((int) $due[0]['sub']['id'], '7d');
        assert_same([], cardly_due_reminders('2027-01-25 09:00:00')); },
    'expiry-day reminder is due on the last day' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 15:00:00');
        assert_same('0d', cardly_due_reminders('2027-02-01 08:00:00')[0]['milestone'] ?? null); },
    'no reminder when time was already extended' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
        cardly_grant(7, 1, 'b', null, '2027-01-10 00:00:00');
        assert_same([], cardly_due_reminders('2027-01-25 08:00:00')); },
    'no reminder in between milestones' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
        assert_same([], cardly_due_reminders('2027-01-20 08:00:00')); },
];

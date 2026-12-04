<?php
/**
 * CDY-001 — admin Numbers: Pro funnel and payment-queue health.
 * Every expected figure below is a hand count of the fixture data.
 */
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/includes/cardly.php';
require_once $root . '/includes/cardly_billing.php';
require_once $root . '/includes/analytics.php';
require_once __DIR__ . '/support/billing_db.php';

const FUNNEL_NOW = '2027-03-10 12:00:00';

/** Temp log dir with fixture lines. Window for days=7 is 2027-03-04 .. 2027-03-10. */
function funnel_fixture_logs(): string
{
    $dir = sys_get_temp_dir() . '/cdy001_' . bin2hex(random_bytes(4));
    mkdir($dir);
    $c = 'cardly.briefnepal.com';
    $a = 'apps.briefnepal.com';
    $files = [
        // Today.
        '2027-03-10' => [
            "09:00:00\t$a\t/upgrade\tupsell:template",
            "09:01:00\t$c\t/upgrade",                      // /upgrade view
            "09:02:00\t$c\t/upgrade\trequest:1",
            "09:03:00\t$c\t/upgrade?from=sheet",           // query string: still /upgrade (logger strips it, be safe)
            "09:04:00\t$a\t/upgrade",                      // NOT the Cardly host → not counted
            "09:05:00\t$c\t/ram-sharma-k3x9",              // other page
            "09:06:00\t$c\t/upgrade\tuse:something",       // other event, not a view
            "broken line",
        ],
        // Day 7 of the 7-day window (edge, included).
        '2027-03-04' => [
            "10:00:00\t$c\t/upgrade\tupsell:branding",
            "10:00:01\t$c\t/upgrade\tupsell:template",
            "10:00:02\t$c\t/upgrade",
            "10:00:03\t$c\t/upgrade\trequest:12",
        ],
        // Day 8 — outside 7, inside 30.
        '2027-03-03' => [
            "11:00:00\t$c\t/upgrade\tupsell:export",
            "11:00:01\t$c\t/upgrade",
            "11:00:02\t$c\t/upgrade",
        ],
        // Day 30 (edge of the 30-day window, included).
        '2027-02-09' => [
            "12:00:00\t$c\t/upgrade\tupsell:card_limit",
        ],
        // Day 31 — outside both.
        '2027-02-08' => [
            "12:00:00\t$c\t/upgrade\tupsell:template",
            "12:00:01\t$c\t/upgrade",
        ],
    ];
    foreach ($files as $d => $lines) {
        file_put_contents("$dir/$d.log", implode("\n", $lines) . "\n");
    }
    return $dir;
}

/** Payment requests fixture (inserted directly so timestamps are exact). */
function funnel_fixture_requests(): void
{
    $pdo = billing_test_db();
    $ins = $pdo->prepare("INSERT INTO cardly_payment_requests (user_id, plan, period_months, amount_paisa, method, txn_ref, phone, proof_path, status, admin_note, duplicate_of, created_at, reviewed_at)
        VALUES (?, 'pro', ?, 0, ?, ?, '98', NULL, ?, NULL, ?, ?, ?)");
    $rows = [
        // user, months, method, ref, status, dup, created, reviewed
        [1, 1,  'esewa',  'A', 'approved', null, '2027-03-09 10:00:00', '2027-03-09 12:00:00'], // 2 h
        [2, 12, 'khalti', 'B', 'approved', null, '2027-03-08 00:00:00', '2027-03-08 10:00:00'], // 10 h
        [3, 1,  'bank',   'C', 'rejected', null, '2027-03-04 00:00:00', '2027-03-04 04:00:00'], // 4 h (day 7 edge)
        [4, 1,  'esewa',  'A', 'pending',  1,    '2027-03-10 06:00:00', null],                  // dup, pending 6 h
        [5, 12, 'esewa',  'D', 'pending',  null, '2027-03-09 00:00:00', null],                  // pending 36 h
        // Outside 7 days, inside 30:
        [6, 1,  'khalti', 'E', 'approved', null, '2027-03-03 23:00:00', '2027-03-05 23:00:00'], // 48 h
        [7, 1,  'bank',   'F', 'pending',  null, '2027-02-20 12:00:00', null],                  // oldest pending: 18 days
        // Outside 30 days:
        [8, 1,  'esewa',  'G', 'approved', null, '2027-01-01 00:00:00', '2027-01-03 00:00:00'],
    ];
    foreach ($rows as $r) {
        $ins->execute([$r[0], $r[1], $r[2], $r[3], $r[4], $r[5], $r[6], $r[7]]);
    }
}

return [
    'funnel days: 7 and 30 accepted, anything else is 30' => fn() => assert_same(
        [7, 30, 30, 30, 30, 30],
        [cardly_funnel_days('7'), cardly_funnel_days('30'), cardly_funnel_days('90'), cardly_funnel_days(''), cardly_funnel_days(null), cardly_funnel_days('7abc')]
    ),

    'log counts: 7-day window by hand' => function () {
        $c = cardly_funnel_log_counts(7, funnel_fixture_logs(), FUNNEL_NOW);
        assert_same(['branding' => 1, 'template' => 2], $c['upsell'], 'upsell by feature');
        assert_same(3, $c['upsellTotal'], 'upsell total');
        assert_same(3, $c['upgradeViews'], '/upgrade views on the Cardly host');
        assert_same(['1' => 1, '12' => 1], $c['requestEvents'], 'request events');
    },

    'log counts: 30-day window by hand' => function () {
        $c = cardly_funnel_log_counts(30, funnel_fixture_logs(), FUNNEL_NOW);
        assert_same(['branding' => 1, 'card_limit' => 1, 'export' => 1, 'template' => 2], $c['upsell']);
        assert_same(5, $c['upsellTotal']);
        assert_same(5, $c['upgradeViews']);
    },

    'log counts: empty directory gives zeros' => function () {
        $dir = sys_get_temp_dir() . '/cdy001_empty_' . bin2hex(random_bytes(4));
        mkdir($dir);
        assert_same(['upsell' => [], 'upsellTotal' => 0, 'upgradeViews' => 0, 'requestEvents' => []],
            cardly_funnel_log_counts(30, $dir, FUNNEL_NOW));
    },

    'payment funnel: 7-day window by hand' => function () {
        funnel_fixture_requests();
        $p = cardly_payment_funnel(FUNNEL_NOW, 7);
        assert_same(5, $p['requests'], 'requests');
        assert_same(['bank' => 1, 'esewa' => 3, 'khalti' => 1], $p['byMethod'], 'by method');
        assert_same(['1' => 3, '12' => 2], $p['byPeriod'], 'by period');
        assert_same(['approved' => 2, 'rejected' => 1, 'pending' => 2], $p['byStatus'], 'by status');
        assert_same(1, $p['duplicates'], 'duplicate-flagged');
        assert_same(3, $p['reviewed'], 'reviewed');
        assert_same(4.0, $p['reviewHoursMedian'], 'median of 2, 4, 10');
        assert_same(10.0, $p['reviewHoursMax'], 'longest');
        // Oldest pending is queue-wide, not windowed: 2027-02-20 12:00 → 18 days.
        assert_same(432.0, $p['oldestPendingHours'], 'oldest pending age');
    },

    'payment funnel: 30-day window, even count median' => function () {
        funnel_fixture_requests();
        $p = cardly_payment_funnel(FUNNEL_NOW, 30);
        assert_same(7, $p['requests']);
        assert_same(['approved' => 3, 'rejected' => 1, 'pending' => 3], $p['byStatus']);
        assert_same(4, $p['reviewed']);
        assert_same(7.0, $p['reviewHoursMedian'], 'median of 2, 4, 10, 48');
        assert_same(48.0, $p['reviewHoursMax']);
    },

    'payment funnel: no requests gives zeros and nulls' => function () {
        billing_test_db();
        $p = cardly_payment_funnel(FUNNEL_NOW, 7);
        assert_same([0, [], [], ['approved' => 0, 'rejected' => 0, 'pending' => 0], 0, 0, null, null, null],
            [$p['requests'], $p['byMethod'], $p['byPeriod'], $p['byStatus'], $p['duplicates'], $p['reviewed'],
             $p['reviewHoursMedian'], $p['reviewHoursMax'], $p['oldestPendingHours']]);
    },

    'payment funnel: without a database gives zeros and nulls' => function () {
        unset($GLOBALS['CARDLY_BILLING_TEST_PDO']);
        assert_same(null, cardly_billing_pdo(), 'test needs no MySQL');
        $p = cardly_payment_funnel(FUNNEL_NOW, 30);
        assert_same([0, null, null], [$p['requests'], $p['reviewHoursMedian'], $p['oldestPendingHours']]);
    },

    'payment funnel writes nothing' => function () {
        funnel_fixture_requests();
        $pdo = $GLOBALS['CARDLY_BILLING_TEST_PDO'];
        $before = $pdo->query('SELECT COUNT(*) FROM cardly_payment_requests')->fetchColumn() . '/' . $pdo->query('SELECT COUNT(*) FROM cardly_subscriptions')->fetchColumn();
        cardly_payment_funnel(FUNNEL_NOW, 30);
        $after = $pdo->query('SELECT COUNT(*) FROM cardly_payment_requests')->fetchColumn() . '/' . $pdo->query('SELECT COUNT(*) FROM cardly_subscriptions')->fetchColumn();
        assert_same($before, $after);
    },

    'conversion rate shows a dash when the step before is 0' => fn() => assert_same(
        ['—', '0%', '50%', '33.3%', '150%'],
        [cardly_funnel_rate(3, 0), cardly_funnel_rate(0, 4), cardly_funnel_rate(1, 2), cardly_funnel_rate(1, 3), cardly_funnel_rate(3, 2)]
    ),

    'funnel steps: sheets → /upgrade → requests → approved, by hand (7 days)' => function () {
        funnel_fixture_requests();
        $steps = cardly_funnel_steps(cardly_funnel_log_counts(7, funnel_fixture_logs(), FUNNEL_NOW), cardly_payment_funnel(FUNNEL_NOW, 7));
        assert_same([
            ['label' => 'Upsell sheets shown', 'count' => 3, 'rate' => '', 'approximate' => true],
            ['label' => '/upgrade page views', 'count' => 3, 'rate' => '100%', 'approximate' => true],
            ['label' => 'Payment requests', 'count' => 5, 'rate' => '166.7%', 'approximate' => false],
            ['label' => 'Approved', 'count' => 2, 'rate' => '40%', 'approximate' => false],
        ], $steps);
    },

    'funnel steps: empty data shows dashes, not errors' => function () {
        billing_test_db();
        $dir = sys_get_temp_dir() . '/cdy001_empty_' . bin2hex(random_bytes(4));
        mkdir($dir);
        $steps = cardly_funnel_steps(cardly_funnel_log_counts(7, $dir, FUNNEL_NOW), cardly_payment_funnel(FUNNEL_NOW, 7));
        assert_same(['', '—', '—', '—'], array_column($steps, 'rate'));
        assert_same([0, 0, 0, 0], array_column($steps, 'count'));
    },

    'hours format: one decimal, dash for none' => fn() => assert_same(
        ['—', '0 h', '4 h', '7.5 h', '432 h (18 days)'],
        [cardly_funnel_hours(null), cardly_funnel_hours(0.0), cardly_funnel_hours(4.0), cardly_funnel_hours(7.5), cardly_funnel_hours(432.0)]
    ),
];

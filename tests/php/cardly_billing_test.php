<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/includes/cardly.php';
require_once $root . '/includes/cardly_billing.php';
require_once __DIR__ . '/support/billing_db.php';

$pick = static fn(array $e, array $keys) => array_map(static fn($k) => $e[$k], $keys);

return [
    'free when there is no subscription' => fn() => assert_same(['free', 1, ['png'], false],
        $pick(cardly_entitlements(null, '2027-01-01 00:00:00'), ['plan', 'maxCards', 'formats', 'hideBranding'])),
    'pro while active' => fn() => assert_same(['pro', 5, true], $pick(
        cardly_entitlements(['plan' => 'pro', 'status' => 'active', 'expires_at' => '2027-02-01 00:00:00'], '2027-01-01 00:00:00'),
        ['plan', 'maxCards', 'hideBranding'])),
    'pro ends exactly at expiry' => fn() => assert_same('free',
        cardly_entitlements(['plan' => 'pro', 'status' => 'active', 'expires_at' => '2027-01-01 00:00:00'], '2027-01-01 00:00:00')['plan']),
    'days left rounds up' => fn() => assert_same(2,
        cardly_entitlements(['plan' => 'pro', 'status' => 'active', 'expires_at' => '2027-01-02 12:00:00'], '2027-01-01 00:00:00')['daysLeft']),
    'free gets six core templates' => fn() => assert_same(cardly_free_templates(), cardly_entitlements(null, '2027-01-01 00:00:00')['templates']),
    'pro gets all twelve templates' => fn() => assert_same(12, count(
        cardly_entitlements(['plan' => 'pro', 'status' => 'active', 'expires_at' => '2027-02-01 00:00:00'], '2027-01-01 00:00:00')['templates'])),
    'card without createdAt is legacy' => fn() => assert_same(true, cardly_card_is_legacy([])),
    'card created after launch is not legacy' => fn() => assert_same(false, cardly_card_is_legacy(['createdAt' => '2030-01-01T00:00:00+00:00'])),
    'legacy card keeps every format and the branding switch on free' => fn() => assert_same([['png', 'jpeg', 'pdf', 'svg'], true, 'all'],
        $pick(cardly_card_entitlements(cardly_entitlements(null, '2027-01-01 00:00:00'), ['createdAt' => '2020-01-01T00:00:00+00:00']),
            ['formats', 'hideBranding', 'dimensions'])),
    'prices are Rs 299 and Rs 2,499' => fn() => assert_same([29900, 249900], [cardly_prices()[1]['paisa'], cardly_prices()[12]['paisa']]),
    'approving a request grants the paid period' => function () { billing_test_db();
        $r = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
        $s = cardly_approve_request($r['id'], '2027-01-01 00:00:00');
        assert_same('2027-02-01 00:00:00', $s['expires_at']); },
    'approving twice adds one period' => function () { billing_test_db();
        $r = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
        cardly_approve_request($r['id'], '2027-01-01 00:00:00');
        assert_same(null, cardly_approve_request($r['id'], '2027-01-01 00:00:00')); },
    'buying while active stacks time' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
        assert_same('2028-02-01 00:00:00', cardly_grant(7, 12, 'b', null, '2027-01-10 00:00:00')['expires_at']); },
    'renewal after expiry starts from now' => function () { billing_test_db();
        cardly_grant(7, 1, 'a', null, '2027-01-01 00:00:00');
        assert_same('2027-04-01 00:00:00', cardly_grant(7, 1, 'b', null, '2027-03-01 00:00:00')['expires_at']); },
    'only one pending request per user' => function () { billing_test_db();
        cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
        assert_same('pending_exists', cardly_create_request(7, 12, 'bank', 'TX2', '98', null, '2027-01-01 00:00:00')['error']); },
    'request rejects an unknown period' => function () { billing_test_db();
        assert_same('bad_period', cardly_create_request(7, 3, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00')['error']); },
    'a reused transaction id is flagged' => function () { billing_test_db();
        $a = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-01 00:00:00');
        cardly_reject_request($a['id'], 'unclear', '2027-01-01 00:00:00');
        cardly_create_request(8, 1, 'esewa', 'TX1', '98', null, '2027-01-02 00:00:00');
        assert_same($a['id'], (int) cardly_pending_request(8)['duplicate_of']); },
    'user entitlements come from the stored subscription' => function () { billing_test_db();
        cardly_grant(7, 12, 'a', null, gmdate('Y-m-d H:i:s'));
        assert_same(['pro', 'free'], [cardly_user_entitlements(['id' => 7])['plan'], cardly_user_entitlements(['id' => 8])['plan']]); },
    'settings round-trip' => function () { billing_test_db();
        cardly_setting_set('pay_note', 'Bank: NIC Asia'); cardly_setting_set('pay_note', 'Bank: Global IME');
        assert_same('Bank: Global IME', cardly_setting_get('pay_note')); },
    'proof upload rejects non-images' => function () {
        $tmp = tempnam(sys_get_temp_dir(), 'prf');
        file_put_contents($tmp, '<?php echo 1;');
        $r = cardly_store_proof(['tmp_name' => $tmp, 'error' => UPLOAD_ERR_OK, 'size' => filesize($tmp), 'name' => 'x.png']);
        @unlink($tmp);
        assert_same(null, $r);
    },
    'proofs dir denies web access' => function () {
        $tmp = tempnam(sys_get_temp_dir(), 'prf');
        $im = imagecreatetruecolor(1, 1);
        imagepng($im, $tmp);
        $name = cardly_store_proof(['tmp_name' => $tmp, 'error' => UPLOAD_ERR_OK, 'size' => filesize($tmp), 'name' => 'p.png']);
        @unlink($tmp);
        $dir = UPLOADS_PATH . '/cardly/proofs';
        if ($name) { @unlink($dir . '/' . $name); }
        assert_same([true, true], [is_string($name) && (bool) preg_match('/^[a-f0-9]{32}\.png$/', $name),
            str_contains((string) @file_get_contents($dir . '/.htaccess'), 'Require all denied')]);
    },
    'numbers count active pro and revenue' => function () { billing_test_db();
        $a = cardly_create_request(7, 1, 'esewa', 'TX1', '98', null, '2027-01-02 00:00:00');
        $b = cardly_create_request(8, 12, 'bank', 'TX2', '98', null, '2027-01-03 00:00:00');
        cardly_approve_request($a['id'], '2027-01-04 00:00:00');
        cardly_approve_request($b['id'], '2027-01-05 00:00:00');
        $n = cardly_billing_numbers('2027-01-15 00:00:00');
        assert_same([2, 279800, 0], [$n['activePro'], $n['revenueByMonth']['2027-01'], $n['pendingRequests']]); },
    'activated when shared within 7 days' => fn() => assert_same([true, false], [
        cardly_is_activated(['firstPublishedAt' => '2027-01-01T10:00:00+00:00'], ['2027-01-06']),
        cardly_is_activated(['firstPublishedAt' => '2027-01-01T10:00:00+00:00'], ['2027-01-09'])]),
    'upgrade is a reserved card link' => fn() => assert_same(true, in_array('upgrade', cardly_reserved(), true)),
];

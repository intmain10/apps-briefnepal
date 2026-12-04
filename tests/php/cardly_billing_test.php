<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/includes/cardly.php';
require_once $root . '/includes/cardly_billing.php';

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
];

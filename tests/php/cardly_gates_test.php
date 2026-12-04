<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/includes/cardly_billing.php';

$free = static fn(string $now = '2030-02-01 00:00:00') => cardly_entitlements(null, $now);

return [
    'free user cannot create a second card' => fn() => assert_same(false, cardly_can_create_card($free(), 1)),
    'free user can create a first card' => fn() => assert_same(true, cardly_can_create_card($free(), 0)),
    'pro user can create a fifth card' => fn() => assert_same(true, cardly_can_create_card(
        cardly_entitlements(['plan' => 'pro', 'status' => 'active', 'expires_at' => '2031-01-01 00:00:00'], '2030-01-01 00:00:00'), 4)),
    'free user cannot switch a new card to a pro template' => function () use ($free) {
        $new = ['createdAt' => '2030-01-01T00:00:00+00:00', 'template' => 'minimal'];
        $r = cardly_apply_card_gates($free(), $new, ['template' => 'luxury', 'hideBranding' => true] + $new);
        assert_same(['minimal', false, 'template'], [$r['card']['template'], $r['card']['hideBranding'], $r['blocked']]);
    },
    'free user keeps a pro template the card already has' => function () use ($free) {
        $new = ['createdAt' => '2030-01-01T00:00:00+00:00', 'template' => 'luxury'];
        $r = cardly_apply_card_gates($free(), $new, ['name' => 'X'] + $new);
        assert_same(['luxury', null], [$r['card']['template'], $r['blocked']]);
    },
    'legacy card keeps its pro template and hidden branding on free' => function () use ($free) {
        $old = ['createdAt' => '2020-01-01T00:00:00+00:00', 'template' => 'luxury'];
        $r = cardly_apply_card_gates($free(), $old, ['template' => 'bento', 'hideBranding' => true] + $old);
        assert_same(['bento', true, null], [$r['card']['template'], $r['card']['hideBranding'], $r['blocked']]);
    },
    'free layout cannot hide branding on a new card' => fn() => assert_same(false,
        cardly_gate_layout($free(), ['createdAt' => '2030-01-01T00:00:00+00:00'], ['globalStyle' => ['hideBranding' => true]])['globalStyle']['hideBranding']),
    'expired pro: extra new cards become read-only' => function () {
        $ent = cardly_entitlements(['plan' => 'pro', 'status' => 'active', 'expires_at' => '2030-01-01 00:00:00'], '2030-02-01 00:00:00');
        $a = ['slug' => 'a', 'createdAt' => '2029-01-01T00:00:00+00:00'];
        $b = ['slug' => 'b', 'createdAt' => '2029-06-01T00:00:00+00:00'];
        assert_same([true, false], [cardly_card_editable($ent, $a, [$a, $b]), cardly_card_editable($ent, $b, [$a, $b])]);
    },
    'legacy cards stay editable on free' => function () use ($free) {
        $a = ['slug' => 'a', 'createdAt' => '2030-01-01T00:00:00+00:00'];
        $old = ['slug' => 'old', 'createdAt' => '2020-01-01T00:00:00+00:00'];
        assert_same(true, cardly_card_editable($free(), $old, [$a, $old]));
    },
    'new card template falls back to a free one' => fn() => assert_same(['glass', 'minimal'],
        [cardly_allowed_new_template(cardly_entitlements(null, '2030-01-01 00:00:00'), 'luxury'),
         cardly_allowed_new_template(cardly_entitlements(null, '2030-01-01 00:00:00'), 'minimal')]),
    'expired pro card shows branding again' => function () use ($free) {
        $card = ['createdAt' => '2030-01-01T00:00:00+00:00', 'hideBranding' => true];
        [$c, $l] = cardly_enforce_branding(cardly_card_entitlements($free(), $card), $card, ['globalStyle' => ['hideBranding' => true]]);
        assert_same([false, false], [$c['hideBranding'], $l['globalStyle']['hideBranding']]);
    },
    'legacy card keeps hidden branding on free' => function () use ($free) {
        $card = ['createdAt' => '2020-01-01T00:00:00+00:00', 'hideBranding' => true];
        [$c, $l] = cardly_enforce_branding(cardly_card_entitlements($free(), $card), $card, ['globalStyle' => ['hideBranding' => true]]);
        assert_same([true, true], [$c['hideBranding'], $l['globalStyle']['hideBranding']]);
    },
];

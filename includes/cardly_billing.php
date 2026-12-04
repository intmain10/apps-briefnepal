<?php
/**
 * Cardly — plans, prices, entitlements and manual (pay & confirm) billing.
 *
 * Every plan gate asks cardly_entitlements() / cardly_card_entitlements().
 * Timestamps are UTC 'Y-m-d H:i:s' strings computed in PHP so the storage SQL
 * stays portable (tests run it on SQLite).
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/cardly.php';

/** The 6 templates included in the Free plan. */
function cardly_free_templates(): array
{
    return ['minimal', 'corporate', 'glass', 'classic', 'executive', 'creator'];
}

/** The 12 flagship template keys (legacy aliases excluded). */
function cardly_flagship_templates(): array
{
    return array_keys(array_filter(cardly_templates(), static fn($t) => empty($t['legacy'])));
}

/** Pro prices by period in months. Amounts in paisa (NPR × 100). */
function cardly_prices(): array
{
    return [
        1  => ['months' => 1,  'paisa' => 29900,  'label' => '1 month'],
        12 => ['months' => 12, 'paisa' => 249900, 'label' => '12 months'],
    ];
}

/** "Rs 2,499" from paisa. */
function cardly_format_npr(int $paisa): string
{
    return 'Rs ' . number_format(intdiv($paisa, 100));
}

/** Cards created before plans launched keep everything they have (grandfathered). */
function cardly_card_is_legacy(array $card): bool
{
    $created = strtotime((string) ($card['createdAt'] ?? ''));
    if ($created === false || ($card['createdAt'] ?? '') === '') {
        return true;
    }
    return $created < (int) strtotime(CARDLY_PLANS_LAUNCH);
}

/**
 * Effective plan features for an account.
 * $sub: the latest active subscription row (plan, status, expires_at) or null.
 */
function cardly_entitlements(?array $sub, string $nowUtc): array
{
    $isPro = $sub !== null
        && ($sub['status'] ?? '') === 'active'
        && ($sub['plan'] ?? '') === 'pro'
        && strtotime((string) $sub['expires_at'] . ' UTC') > strtotime($nowUtc . ' UTC');

    if (!$isPro) {
        return [
            'plan' => 'free', 'maxCards' => 1, 'templates' => cardly_free_templates(),
            'formats' => ['png'], 'dimensions' => ['mobile_9_16'], 'hideBranding' => false,
            'expiresAt' => null, 'daysLeft' => null,
        ];
    }
    $exp = (string) $sub['expires_at'];
    return [
        'plan' => 'pro', 'maxCards' => 5, 'templates' => cardly_flagship_templates(),
        'formats' => ['png', 'jpeg', 'pdf', 'svg'], 'dimensions' => 'all', 'hideBranding' => true,
        'expiresAt' => $exp,
        'daysLeft' => (int) ceil((strtotime($exp . ' UTC') - strtotime($nowUtc . ' UTC')) / 86400),
    ];
}

/** Entitlements for one card: a legacy card keeps every template, format and the branding switch. */
function cardly_card_entitlements(array $ent, array $card): array
{
    if (!cardly_card_is_legacy($card)) {
        return $ent;
    }
    return array_merge($ent, [
        'templates' => array_keys(cardly_templates()),
        'formats' => ['png', 'jpeg', 'pdf', 'svg'], 'dimensions' => 'all', 'hideBranding' => true,
    ]);
}

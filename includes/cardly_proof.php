<?php
/**
 * Cardly — real social proof for the landing page.
 *
 * Everything here comes from Cardly's own data. Numbers are never made up:
 * a number is shown only once it passes a minimum, so early small numbers are
 * left off rather than inflated. Views are not used, because crawlers count
 * as views; QR scans and "Save contact" taps need a real person.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/cardly.php';
require_once __DIR__ . '/analytics.php';

/** Minimums before a number is shown on the landing page. */
function cardly_proof_minimums(): array
{
    return ['published' => 50, 'qr_scans' => 25, 'saves' => 25];
}

/**
 * Live platform numbers, cached for an hour so the landing page stays fast.
 *
 * @return array{published:int, qr_scans:int, saves:int}
 */
function cardly_proof_stats(): array
{
    $cacheDir = UPLOADS_PATH . '/cardly/cache';
    $cacheFile = $cacheDir . '/landing-proof.json';
    $cached = is_file($cacheFile) ? json_decode((string) @file_get_contents($cacheFile), true) : null;
    if (is_array($cached) && (int) ($cached['at'] ?? 0) > time() - 3600) {
        return ['published' => (int) $cached['published'], 'qr_scans' => (int) $cached['qr_scans'], 'saves' => (int) $cached['saves']];
    }

    $published = 0;
    $db = cardly_db();
    if ($db) {
        try {
            $published = (int) ($db->select('SELECT COUNT(*) AS n FROM cardly_cards WHERE published = 1')[0]['n'] ?? 0);
        } catch (Throwable $e) {
            $published = 0;
        }
    } else {
        $published = count(cardly_published_cards());
    }
    $totals = cardly_platform_analytics(30)['totals'] ?? [];
    $stats = [
        'published' => $published,
        'qr_scans'  => (int) ($totals['qr_scans'] ?? 0),
        'saves'     => (int) ($totals['save_attempts'] ?? 0),
    ];

    if (!is_dir($cacheDir)) {
        @mkdir($cacheDir, 0775, true);
    }
    @file_put_contents($cacheFile, json_encode($stats + ['at' => time()]), LOCK_EX);
    return $stats;
}

/**
 * The numbers that pass their minimum, ready to show.
 *
 * @param array{published:int, qr_scans:int, saves:int} $stats
 * @return list<array{value:string, label:string}>
 */
function cardly_proof_visible_stats(array $stats): array
{
    $min = cardly_proof_minimums();
    $labels = [
        'published' => 'cards published on Cardly',
        'qr_scans'  => 'QR code scans in the last 30 days',
        'saves'     => '“Save contact” taps in the last 30 days',
    ];
    $out = [];
    foreach ($labels as $key => $label) {
        $n = (int) ($stats[$key] ?? 0);
        if ($n >= $min[$key]) {
            $out[] = ['value' => number_format($n), 'label' => $label];
        }
    }
    return $out;
}

/**
 * Real cards to feature: only cards whose owners listed them in Discover
 * (cardly_published_cards() already applies that opt-in). Cards with a photo
 * and a tagline come first.
 *
 * @param list<array<string,string>> $published
 * @return list<array<string,string>>
 */
function cardly_proof_featured(array $published, int $limit = 8): array
{
    $score = static fn(array $c): int => (trim($c['photo'] ?? '') !== '' ? 2 : 0) + (trim($c['tagline'] ?? '') !== '' ? 1 : 0);
    $ranked = $published;
    usort($ranked, static fn($a, $b) => $score($b) <=> $score($a));
    return array_slice($ranked, 0, $limit);
}

/**
 * Real quotes from real users, added by the owner in cardly_testimonials.php.
 * Entries missing a quote or a name are skipped.
 *
 * @return list<array{quote:string, name:string, role:string, slug:string}>
 */
function cardly_proof_testimonials(): array
{
    $file = __DIR__ . '/cardly_testimonials.php';
    $raw = is_file($file) ? require $file : [];
    $out = [];
    foreach (is_array($raw) ? $raw : [] as $t) {
        $quote = trim((string) ($t['quote'] ?? ''));
        $name = trim((string) ($t['name'] ?? ''));
        if ($quote === '' || $name === '') {
            continue;
        }
        $slug = (string) ($t['slug'] ?? '');
        $out[] = [
            'quote' => $quote,
            'name'  => $name,
            'role'  => trim((string) ($t['role'] ?? '')),
            'slug'  => cardly_slug_valid($slug) ? $slug : '',
        ];
    }
    return $out;
}

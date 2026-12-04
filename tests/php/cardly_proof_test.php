<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/cardly_proof.php';

return [
    'proof numbers below their minimum are hidden, never padded' => function (): void {
        $min = cardly_proof_minimums();
        $shown = cardly_proof_visible_stats([
            'published' => $min['published'] - 1,
            'qr_scans'  => $min['qr_scans'],
            'saves'     => 0,
        ]);
        assert_same(1, count($shown));
        assert_same((string) $min['qr_scans'], $shown[0]['value']);
        assert_same('QR code scans in the last 30 days', $shown[0]['label']);
    },

    'proof numbers are the real counts, formatted' => function (): void {
        $shown = cardly_proof_visible_stats(['published' => 1234, 'qr_scans' => 0, 'saves' => 0]);
        assert_same([['value' => '1,234', 'label' => 'cards published on Cardly']], $shown);
    },

    'featured cards put photo and tagline first and respect the limit' => function (): void {
        $cards = [
            ['slug' => 'a', 'name' => 'A', 'photo' => '', 'tagline' => ''],
            ['slug' => 'b', 'name' => 'B', 'photo' => '/p.jpg', 'tagline' => 'Designer'],
            ['slug' => 'c', 'name' => 'C', 'photo' => '', 'tagline' => 'Writer'],
            ['slug' => 'd', 'name' => 'D', 'photo' => '/q.jpg', 'tagline' => ''],
        ];
        $out = cardly_proof_featured($cards, 3);
        assert_same(['b', 'd', 'c'], array_column($out, 'slug'));
    },

    'testimonials file ships empty, so no quotes show until real ones are added' => function (): void {
        assert_same([], cardly_proof_testimonials());
    },
];

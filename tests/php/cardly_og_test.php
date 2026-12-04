<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
require_once $root . '/includes/cardly.php';
require_once $root . '/includes/cardly_og.php';

return [
    'share image lists only the features the card really has' => function (): void {
        assert_same(['Save contact', 'Call', 'Email'], cardly_og_features([
            'contact' => ['phone' => '+977 98', 'email' => 'a@b.c', 'whatsapp' => '', 'website' => ''],
        ]));
    },
    'share image features are capped at five' => function (): void {
        $f = cardly_og_features([
            'contact' => ['phone' => '1', 'email' => 'a@b.c', 'whatsapp' => '1', 'website' => 'https://x.y'],
            'portfolio' => 'https://p', 'links' => [['url' => 'https://l']],
        ]);
        assert_same(5, count($f));
        assert_same('Save contact', $f[0]);
    },
    'share image renders at 1200x630 with the new design version' => function (): void {
        assert_same(5, CARDLY_OG_VERSION);
        $dest = sys_get_temp_dir() . '/cardly-og-test-' . getmypid() . '/og.jpg';
        $ok = cardly_og_render('og-test-card', [
            'name' => 'Shushant Kumar Singh', 'tagline' => 'Product Architect | AI & SaaS',
            'template' => 'default', 'contact' => ['phone' => '1', 'email' => 'a@b.c'],
            'socials' => ['linkedin' => 'x', 'github' => 'y'],
        ], $dest);
        assert_same(true, $ok);
        [$w, $h] = getimagesize($dest);
        assert_same([1200, 630], [$w, $h]);
        @unlink($dest);
        @rmdir(dirname($dest));
    },
];

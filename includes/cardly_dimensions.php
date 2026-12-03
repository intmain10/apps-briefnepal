<?php
/**
 * Cardly 2.0 — Multi-Dimensional Card System ("Cardly Dimensions").
 *
 * Maintains strict separation between Shared Profile Data (`cardly_cards.data`)
 * and Layout / Visual Configurations (`cardly_card_layouts` + JSON fallback).
 * Every dimension has its own purpose-built default composition, alignment,
 * element visibility, and block ordering.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

/** DDL for the separate Cardly Dimensions layout table. */
const CARDLY_LAYOUTS_SQL = <<<SQL
CREATE TABLE IF NOT EXISTS cardly_card_layouts (
  card_slug       VARCHAR(30) NOT NULL,
  default_dim     VARCHAR(24) NOT NULL DEFAULT 'mobile_9_16',
  theme_preset    VARCHAR(32) NOT NULL DEFAULT 'glassmorphism',
  global_style    LONGTEXT    NOT NULL,
  dimensions_json LONGTEXT    NOT NULL,
  draft_json      LONGTEXT    NULL,
  updated_at      DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (card_slug),
  KEY idx_default_dim (default_dim)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;

/**
 * Official Cardly Dimensions catalog with exact aspect ratios and native
 * export resolutions.
 *
 * @return array<string,array<string,mixed>>
 */
function cardly_dimensions_catalog(): array
{
    return [
        'classic_16_10' => [
            'id'     => 'classic_16_10',
            'name'   => 'Classic Business Card',
            'short'  => 'Classic',
            'ratio'  => '16:10',
            'width'  => 1600,
            'height' => 1000,
            'dual'   => false,
            'desc'   => 'Executive horizontal card proportioned for print & desktop embeds.',
        ],
        'square_1_1' => [
            'id'     => 'square_1_1',
            'name'   => 'Square',
            'short'  => 'Square',
            'ratio'  => '1:1',
            'width'  => 1080,
            'height' => 1080,
            'dual'   => false,
            'desc'   => 'Balanced Bento square for social posts, Slack/Teams & quick shares.',
        ],
        'portrait_4_5' => [
            'id'     => 'portrait_4_5',
            'name'   => 'Portrait',
            'short'  => 'Portrait',
            'ratio'  => '4:5',
            'width'  => 1080,
            'height' => 1350,
            'dual'   => false,
            'desc'   => 'Editorial 4:5 vertical card optimized for LinkedIn & Instagram feeds.',
        ],
        'mobile_9_16' => [
            'id'     => 'mobile_9_16',
            'name'   => 'Full-screen Mobile',
            'short'  => 'Mobile',
            'ratio'  => '9:16',
            'width'  => 1080,
            'height' => 1920,
            'dual'   => false,
            'desc'   => 'Immersive full-screen mobile identity & Story-ready layout.',
        ],
        'landscape_16_9' => [
            'id'     => 'landscape_16_9',
            'name'   => 'Landscape',
            'short'  => 'Landscape',
            'ratio'  => '16:9',
            'width'  => 1920,
            'height' => 1080,
            'dual'   => false,
            'desc'   => 'Widescreen showcase for keynote slides, video calls & banners.',
        ],
        'dual_16_10' => [
            'id'     => 'dual_16_10',
            'name'   => 'Dual-sided 3D Card',
            'short'  => 'Dual 3D',
            'ratio'  => '16:10',
            'width'  => 1600,
            'height' => 1000,
            'dual'   => true,
            'desc'   => 'Interactive 3D tactile card with dedicated Front & Back faces.',
        ],
    ];
}

/**
 * Architectural theme presets (independent of color template accents).
 *
 * @return array<string,array<string,string>>
 */
function cardly_theme_presets(): array
{
    return [
        'glassmorphism' => [
            'name' => 'Glassmorphism',
            'desc' => 'Frosted translucent layers over ambient radial light.',
        ],
        'minimal' => [
            'name' => 'Minimal',
            'desc' => 'Clean Swiss architectural paper surface with crisp hairlines.',
        ],
        'corporate' => [
            'name' => 'Corporate',
            'desc' => 'Structured executive hierarchy with authoritative brand band.',
        ],
        'luxury' => [
            'name' => 'Luxury',
            'desc' => 'Obsidian & metallic framing with editorial serif accents.',
        ],
        'modern' => [
            'name' => 'Modern Bento',
            'desc' => 'Modular Bento tiles, bold display type, and high-contrast pills.',
        ],
    ];
}

/**
 * Curated font families supported across browser CSS and Canvas/SVG exports.
 *
 * @return array<string,array<string,string>>
 */
function cardly_font_presets(): array
{
    return [
        'jakarta'  => ['name' => 'Plus Jakarta Sans', 'css' => "'Plus Jakarta Sans', -apple-system, sans-serif"],
        'clash'    => ['name' => 'Clash Display',     'css' => "'Clash Display', 'Plus Jakarta Sans', sans-serif"],
        'satoshi'  => ['name' => 'Satoshi',           'css' => "'Satoshi', -apple-system, sans-serif"],
        'playfair' => ['name' => 'Playfair Editorial','css' => "Georgia, 'Playfair Display', serif"],
        'mono'     => ['name' => 'JetBrains / SF Mono','css' => "ui-monospace, 'SF Mono', Menlo, monospace"],
    ];
}

/**
 * Default per-dimension configuration for a single dimension key.
 *
 * @return array<string,mixed>
 */
function cardly_default_dimension_config(string $dim): array
{
    $defaults = [
        'classic_16_10' => [
            'align'     => 'split',
            'typeScale' => 1.0,
            'photoPos'  => 'left',
            'logoPos'   => 'top-right',
            'logoScale' => 1.0,
            'blocks'    => ['identity', 'bio', 'contact', 'socials', 'qr'],
            'offsets'   => new stdClass(),
            'show'      => ['qr' => true, 'bio' => true, 'socials' => true, 'contact' => true, 'skills' => false, 'logo' => true, 'badge' => true, 'portfolio' => true],
        ],
        'square_1_1' => [
            'align'     => 'center',
            'typeScale' => 1.0,
            'photoPos'  => 'center',
            'logoPos'   => 'top-right',
            'logoScale' => 1.0,
            'blocks'    => ['identity', 'bio', 'skills', 'socials', 'qr'],
            'offsets'   => new stdClass(),
            'show'      => ['qr' => true, 'bio' => true, 'socials' => true, 'contact' => true, 'skills' => true, 'logo' => true, 'badge' => true, 'portfolio' => true],
        ],
        'portrait_4_5' => [
            'align'     => 'center',
            'typeScale' => 1.0,
            'photoPos'  => 'center',
            'logoPos'   => 'top-right',
            'logoScale' => 1.0,
            'blocks'    => ['identity', 'bio', 'cta', 'skills', 'socials', 'contact', 'qr'],
            'offsets'   => new stdClass(),
            'show'      => ['qr' => true, 'bio' => true, 'socials' => true, 'contact' => true, 'skills' => true, 'logo' => true, 'badge' => true, 'portfolio' => true],
        ],
        'mobile_9_16' => [
            'align'     => 'left',
            'typeScale' => 1.0,
            'photoPos'  => 'left',
            'logoPos'   => 'top-right',
            'logoScale' => 1.0,
            'blocks'    => ['identity', 'bio', 'socials', 'cta', 'contact', 'links', 'skills', 'gallery', 'qr'],
            'offsets'   => new stdClass(),
            'show'      => ['qr' => true, 'bio' => true, 'socials' => true, 'contact' => true, 'skills' => true, 'logo' => true, 'badge' => true, 'portfolio' => true],
        ],
        'landscape_16_9' => [
            'id'        => 'landscape_16_9',
            'align'     => 'split',
            'typeScale' => 1.0,
            'photoPos'  => 'left',
            'logoPos'   => 'top-left',
            'logoScale' => 1.0,
            'blocks'    => ['identity', 'bio', 'skills', 'contact', 'socials', 'qr'],
            'offsets'   => new stdClass(),
            'show'      => ['qr' => true, 'bio' => true, 'socials' => true, 'contact' => true, 'skills' => true, 'logo' => true, 'badge' => true, 'portfolio' => true],
        ],
        'dual_16_10' => [
            'align'       => 'split',
            'typeScale'   => 1.0,
            'photoPos'    => 'left',
            'logoPos'     => 'top-right',
            'logoScale'   => 1.0,
            'frontAlign'  => 'left',
            'backAlign'   => 'split',
            'blocks'      => ['identity', 'branding'],
            'backBlocks'  => ['contact', 'portfolio', 'socials', 'qr'],
            'offsets'     => new stdClass(),
            'show'        => ['qr' => true, 'bio' => false, 'socials' => true, 'contact' => true, 'skills' => false, 'logo' => true, 'badge' => true, 'portfolio' => true],
        ],
    ];
    return $defaults[$dim] ?? $defaults['classic_16_10'];
}

/**
 * Complete default layout configuration for a card.
 *
 * @return array<string,mixed>
 */
function cardly_default_layout(array $card = []): array
{
    $dims = [];
    foreach (array_keys(cardly_dimensions_catalog()) as $dimKey) {
        $dims[$dimKey] = cardly_default_dimension_config($dimKey);
    }
    return [
        'defaultDimension' => 'mobile_9_16',
        'themePreset'      => 'glassmorphism',
        'globalStyle'      => [
            'fontFamily'     => 'jakarta',
            'surfaceMode'    => 'auto',      // auto | dark | light
            'bgMode'         => 'theme',     // theme | solid | gradient | image
            'bgSolid'        => '#0b1220',
            'bgGradFrom'     => '',          // '' = inherit template accent 1
            'bgGradTo'       => '',          // '' = inherit template accent 2
            'bgGradAngle'    => 135,
            'bgImageOpacity' => 45,
            'accentColor'    => '',          // '' = inherit template accent 1
            'textColor'      => '',          // '' = theme auto contrast
            'borderStyle'    => 'subtle',    // none | subtle | crisp | double | glow
            'borderRadius'   => 24,
            'spacing'        => 'comfortable', // compact | comfortable | spacious
            'avatarShape'    => 'circle',    // circle | rounded | squircle
        ],
        'dimensions'       => $dims,
    ];
}

/** Validate a #rrggbb hex string, or return $fallback. */
function cardly_clean_hex(string $val, string $fallback = ''): string
{
    $val = trim($val);
    if ($val === '') {
        return $fallback;
    }
    if (preg_match('/^#([0-9a-fA-F]{3})$/', $val, $m)) {
        $h = $m[1];
        return '#' . strtolower($h[0] . $h[0] . $h[1] . $h[1] . $h[2] . $h[2]);
    }
    if (preg_match('/^#[0-9a-fA-F]{6}$/', $val)) {
        return strtolower($val);
    }
    return $fallback;
}

/**
 * Sanitize and normalize a raw layout configuration against allowed enums,
 * bounds, and block keys. Guarantees safe output for storage and rendering.
 *
 * @param array<string,mixed> $raw
 * @return array<string,mixed>
 */
function cardly_sanitize_layout(array $raw, array $card = []): array
{
    $base = cardly_default_layout($card);
    $cat  = cardly_dimensions_catalog();
    $themes = cardly_theme_presets();
    $fonts  = cardly_font_presets();

    $defDim = (string) ($raw['defaultDimension'] ?? $base['defaultDimension']);
    if (!isset($cat[$defDim])) {
        $defDim = 'mobile_9_16';
    }

    $theme = (string) ($raw['themePreset'] ?? $base['themePreset']);
    if (!isset($themes[$theme])) {
        $theme = 'glassmorphism';
    }

    $inG = is_array($raw['globalStyle'] ?? null) ? $raw['globalStyle'] : [];
    $font = (string) ($inG['fontFamily'] ?? 'jakarta');
    if (!isset($fonts[$font])) {
        $font = 'jakarta';
    }
    $surfaceMode = in_array($inG['surfaceMode'] ?? '', ['auto', 'dark', 'light'], true) ? $inG['surfaceMode'] : 'auto';
    $bgMode = in_array($inG['bgMode'] ?? '', ['theme', 'solid', 'gradient', 'image'], true) ? $inG['bgMode'] : 'theme';
    $borderStyle = in_array($inG['borderStyle'] ?? '', ['none', 'subtle', 'crisp', 'double', 'glow'], true) ? $inG['borderStyle'] : 'subtle';
    $spacing = in_array($inG['spacing'] ?? '', ['compact', 'comfortable', 'spacious'], true) ? $inG['spacing'] : 'comfortable';
    $avatarShape = in_array($inG['avatarShape'] ?? '', ['circle', 'rounded', 'squircle'], true) ? $inG['avatarShape'] : 'circle';

    $globalStyle = [
        'fontFamily'     => $font,
        'surfaceMode'    => $surfaceMode,
        'bgMode'         => $bgMode,
        'bgSolid'        => cardly_clean_hex((string) ($inG['bgSolid'] ?? ''), '#0b1220'),
        'bgGradFrom'     => cardly_clean_hex((string) ($inG['bgGradFrom'] ?? ''), ''),
        'bgGradTo'       => cardly_clean_hex((string) ($inG['bgGradTo'] ?? ''), ''),
        'bgGradAngle'    => max(0, min(360, (int) ($inG['bgGradAngle'] ?? 135))),
        'bgImageOpacity' => max(0, min(90, (int) ($inG['bgImageOpacity'] ?? 45))),
        'accentColor'    => cardly_clean_hex((string) ($inG['accentColor'] ?? ''), ''),
        'textColor'      => cardly_clean_hex((string) ($inG['textColor'] ?? ''), ''),
        'borderStyle'    => $borderStyle,
        'borderRadius'   => max(0, min(44, (int) ($inG['borderRadius'] ?? 24))),
        'spacing'        => $spacing,
        'avatarShape'    => $avatarShape,
    ];

    $allowedBlocks = ['identity', 'branding', 'bio', 'cta', 'contact', 'portfolio', 'links', 'socials', 'skills', 'gallery', 'qr'];
    $inDims = is_array($raw['dimensions'] ?? null) ? $raw['dimensions'] : [];
    $cleanDims = [];

    foreach (array_keys($cat) as $dimKey) {
        $dBase = cardly_default_dimension_config($dimKey);
        $dIn   = is_array($inDims[$dimKey] ?? null) ? $inDims[$dimKey] : [];

        $align = in_array($dIn['align'] ?? '', ['left', 'center', 'split'], true) ? $dIn['align'] : $dBase['align'];
        $photoPos = in_array($dIn['photoPos'] ?? '', ['left', 'center', 'right', 'top-left', 'hidden'], true) ? $dIn['photoPos'] : $dBase['photoPos'];
        $logoPos  = in_array($dIn['logoPos'] ?? '', ['top-right', 'top-left', 'bottom-left', 'inline', 'hidden'], true) ? $dIn['logoPos'] : $dBase['logoPos'];
        $typeScale = round(max(0.80, min(1.25, (float) ($dIn['typeScale'] ?? $dBase['typeScale']))), 2);
        $logoScale = round(max(0.65, min(1.50, (float) ($dIn['logoScale'] ?? $dBase['logoScale']))), 2);

        $blocks = [];
        if (is_array($dIn['blocks'] ?? null)) {
            foreach ($dIn['blocks'] as $bk) {
                $bk = (string) $bk;
                if (in_array($bk, $allowedBlocks, true) && !in_array($bk, $blocks, true)) {
                    $blocks[] = $bk;
                }
            }
        }
        // Ensure no default blocks are lost when reordering; append missing defaults.
        foreach ($dBase['blocks'] as $defBk) {
            if (!in_array($defBk, $blocks, true)) {
                $blocks[] = $defBk;
            }
        }

        // Per-block nudge/drag offsets bounded safely within [-40, 40] (% of canvas).
        $offsets = [];
        if (is_array($dIn['offsets'] ?? null)) {
            foreach ($dIn['offsets'] as $bk => $xy) {
                if (in_array((string) $bk, $allowedBlocks, true) && is_array($xy)) {
                    $ox = round(max(-40.0, min(40.0, (float) ($xy['x'] ?? 0))), 2);
                    $oy = round(max(-40.0, min(40.0, (float) ($xy['y'] ?? 0))), 2);
                    if ($ox != 0.0 || $oy != 0.0) {
                        $offsets[(string) $bk] = ['x' => $ox, 'y' => $oy];
                    }
                }
            }
        }

        $show = $dBase['show'];
        if (is_array($dIn['show'] ?? null)) {
            foreach (array_keys($show) as $sk) {
                if (array_key_exists($sk, $dIn['show'])) {
                    $show[$sk] = (bool) $dIn['show'][$sk];
                }
            }
        }

        $entry = [
            'align'     => $align,
            'typeScale' => $typeScale,
            'photoPos'  => $photoPos,
            'logoPos'   => $logoPos,
            'logoScale' => $logoScale,
            'blocks'    => $blocks,
            'offsets'   => (object) $offsets,
            'show'      => $show,
        ];

        if ($dimKey === 'dual_16_10') {
            $entry['frontAlign'] = in_array($dIn['frontAlign'] ?? '', ['left', 'center', 'split'], true)
                ? $dIn['frontAlign'] : ($dBase['frontAlign'] ?? 'left');
            $entry['backAlign'] = in_array($dIn['backAlign'] ?? '', ['split', 'center', 'left'], true)
                ? $dIn['backAlign'] : ($dBase['backAlign'] ?? 'split');
            $backBlocks = [];
            if (is_array($dIn['backBlocks'] ?? null)) {
                foreach ($dIn['backBlocks'] as $bk) {
                    $bk = (string) $bk;
                    if (in_array($bk, $allowedBlocks, true) && !in_array($bk, $backBlocks, true)) {
                        $backBlocks[] = $bk;
                    }
                }
            }
            foreach ($dBase['backBlocks'] as $defBk) {
                if (!in_array($defBk, $backBlocks, true)) {
                    $backBlocks[] = $defBk;
                }
            }
            $entry['backBlocks'] = $backBlocks;
        }

        $cleanDims[$dimKey] = $entry;
    }

    return [
        'defaultDimension' => $defDim,
        'themePreset'      => $theme,
        'globalStyle'      => $globalStyle,
        'dimensions'       => $cleanDims,
    ];
}

/* ====================== Layout Storage (DB + File Fallback) ====================== */

function cardly_layout_dir(): string
{
    $dir = UPLOADS_PATH . '/cardly/layouts';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
        @file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    return $dir;
}

function cardly_layout_path(string $slug): string
{
    return cardly_layout_dir() . '/' . $slug . '.json';
}

function cardly_draft_path(string $slug): string
{
    return cardly_layout_dir() . '/' . $slug . '.draft.json';
}

/** Load layout configuration for a card (never returns null; falls back to defaults). */
function cardly_load_layout(string $slug, array $card = []): array
{
    if (!cardly_slug_valid($slug)) {
        return cardly_default_layout($card);
    }
    $db = cardly_db();
    if ($db) {
        try {
            $row = $db->selectOne(
                'SELECT default_dim, theme_preset, global_style, dimensions_json FROM cardly_card_layouts WHERE card_slug = ?',
                [$slug]
            );
            if ($row) {
                return cardly_sanitize_layout([
                    'defaultDimension' => $row['default_dim'],
                    'themePreset'      => $row['theme_preset'],
                    'globalStyle'      => json_decode((string) $row['global_style'], true) ?: [],
                    'dimensions'       => json_decode((string) $row['dimensions_json'], true) ?: [],
                ], $card);
            }
        } catch (Throwable $e) {
            // Fall through to file or default.
        }
    }
    $f = cardly_layout_path($slug);
    if (is_file($f)) {
        $decoded = json_decode((string) @file_get_contents($f), true);
        if (is_array($decoded)) {
            return cardly_sanitize_layout($decoded, $card);
        }
    }
    return cardly_default_layout($card);
}

/** Save sanitized layout configuration for a card. */
function cardly_save_layout(string $slug, array $rawLayout, array $card = [], bool $clearDraft = true): array
{
    $clean = cardly_sanitize_layout($rawLayout, $card);
    if (!cardly_slug_valid($slug)) {
        return $clean;
    }
    $globalJson = json_encode($clean['globalStyle'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';
    $dimsJson   = json_encode($clean['dimensions'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';

    $db = cardly_db();
    if ($db) {
        try {
            if ($clearDraft) {
                $db->execute(
                    'INSERT INTO cardly_card_layouts (card_slug, default_dim, theme_preset, global_style, dimensions_json, draft_json, updated_at)
                     VALUES (?, ?, ?, ?, ?, NULL, NOW())
                     ON DUPLICATE KEY UPDATE
                       default_dim = VALUES(default_dim),
                       theme_preset = VALUES(theme_preset),
                       global_style = VALUES(global_style),
                       dimensions_json = VALUES(dimensions_json),
                       draft_json = NULL,
                       updated_at = NOW()',
                    [$slug, $clean['defaultDimension'], $clean['themePreset'], $globalJson, $dimsJson]
                );
            } else {
                $db->execute(
                    'INSERT INTO cardly_card_layouts (card_slug, default_dim, theme_preset, global_style, dimensions_json, updated_at)
                     VALUES (?, ?, ?, ?, ?, NOW())
                     ON DUPLICATE KEY UPDATE
                       default_dim = VALUES(default_dim),
                       theme_preset = VALUES(theme_preset),
                       global_style = VALUES(global_style),
                       dimensions_json = VALUES(dimensions_json),
                       updated_at = NOW()',
                    [$slug, $clean['defaultDimension'], $clean['themePreset'], $globalJson, $dimsJson]
                );
            }
        } catch (Throwable $e) {
            // File mirror below still persists.
        }
    }

    @file_put_contents(
        cardly_layout_path($slug),
        json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT),
        LOCK_EX
    );
    if ($clearDraft) {
        @unlink(cardly_draft_path($slug));
    }
    return $clean;
}

/** Reset a single dimension (or all dimensions if null) back to defaults. */
function cardly_reset_layout(string $slug, ?string $dimension = null, array $card = []): array
{
    $defaults = cardly_default_layout($card);
    if ($dimension !== null && isset($defaults['dimensions'][$dimension])) {
        $current = cardly_load_layout($slug, $card);
        $current['dimensions'][$dimension] = $defaults['dimensions'][$dimension];
        return cardly_save_layout($slug, $current, $card, false);
    }
    return cardly_save_layout($slug, $defaults, $card, true);
}

/** Save an automatic editor draft (profile + layout) without publishing to live visitors. */
function cardly_save_draft(string $slug, array $profileDraft, array $layoutDraft): bool
{
    if (!cardly_slug_valid($slug)) {
        return false;
    }
    $payload = [
        'savedAt' => date('c'),
        'card'    => $profileDraft,
        'layout'  => cardly_sanitize_layout($layoutDraft),
    ];
    $json = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }
    $okDb = false;
    $db = cardly_db();
    if ($db) {
        try {
            $existing = cardly_load_layout($slug);
            $gJson = json_encode($existing['globalStyle'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';
            $dJson = json_encode($existing['dimensions'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';
            $db->execute(
                'INSERT INTO cardly_card_layouts (card_slug, default_dim, theme_preset, global_style, dimensions_json, draft_json, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())
                 ON DUPLICATE KEY UPDATE draft_json = VALUES(draft_json), updated_at = NOW()',
                [$slug, $existing['defaultDimension'], $existing['themePreset'], $gJson, $dJson, $json]
            );
            $okDb = true;
        } catch (Throwable $e) {
            $okDb = false;
        }
    }
    $okFile = (bool) @file_put_contents(cardly_draft_path($slug), $json, LOCK_EX);
    return $okDb || $okFile;
}

/** Load a saved editor draft if one exists, or null. */
function cardly_load_draft(string $slug): ?array
{
    if (!cardly_slug_valid($slug)) {
        return null;
    }
    $db = cardly_db();
    if ($db) {
        try {
            $row = $db->selectOne('SELECT draft_json FROM cardly_card_layouts WHERE card_slug = ?', [$slug]);
            if ($row && !empty($row['draft_json'])) {
                $d = json_decode((string) $row['draft_json'], true);
                if (is_array($d) && isset($d['card'], $d['layout'])) {
                    return $d;
                }
            }
        } catch (Throwable $e) {
        }
    }
    $f = cardly_draft_path($slug);
    if (is_file($f)) {
        $d = json_decode((string) @file_get_contents($f), true);
        if (is_array($d) && isset($d['card'], $d['layout'])) {
            return $d;
        }
    }
    return null;
}

/** Discard any saved draft for a card. */
function cardly_clear_draft(string $slug): void
{
    if (!cardly_slug_valid($slug)) {
        return;
    }
    $db = cardly_db();
    if ($db) {
        try {
            $db->execute('UPDATE cardly_card_layouts SET draft_json = NULL WHERE card_slug = ?', [$slug]);
        } catch (Throwable $e) {
        }
    }
    @unlink(cardly_draft_path($slug));
}

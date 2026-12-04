<?php
/**
 * Core helper functions — security, SEO, rendering and data access.
 *
 * This file is included on every page (via header.php). It bootstraps the
 * config, database and tool registry, and exposes small reusable helpers.
 *
 * @package Toolzy
 */

declare(strict_types=1);

require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/tools.php';

/* =========================================================================
 * Output escaping / security
 * ====================================================================== */

/**
 * Escape a value for safe HTML output (XSS protection).
 * Accepts any scalar (string, int, float, bool) or null — cast is intentional
 * so callers can pass counts/dates without tripping strict_types.
 *
 * @param string|int|float|bool|null $value
 */
function e($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Escape for use inside an HTML attribute.
 * @param string|int|float|bool|null $value
 */
function eattr($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Encode data as JSON safe for embedding in HTML (JSON-LD, data-*). */
function json_html($data): string
{
    return json_encode(
        $data,
        JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
    ) ?: '{}';
}

/* =========================================================================
 * CSRF protection
 * ====================================================================== */

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . eattr(csrf_token()) . '">';
}

function csrf_verify(?string $token): bool
{
    return is_string($token)
        && !empty($_SESSION['csrf_token'])
        && hash_equals($_SESSION['csrf_token'], $token);
}

/* =========================================================================
 * URL / string helpers
 * ====================================================================== */

/** Convert an arbitrary string into a URL-friendly slug. */
function slugify(string $text): string
{
    $text = trim($text);
    $text = preg_replace('~[^\pL\d]+~u', '-', $text) ?? $text;
    $text = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text) ?: $text;
    $text = preg_replace('~[^-\w]+~', '', $text) ?? $text;
    $text = strtolower(trim($text, '-'));
    $text = preg_replace('~-+~', '-', $text) ?? $text;
    return $text === '' ? 'n-a' : $text;
}

/** Build an absolute URL from a path. */
function url(string $path = ''): string
{
    return SITE_URL . '/' . ltrim($path, '/');
}

/**
 * Build a Cardly URL. When CARDLY_DOMAIN is set, Cardly lives on its own domain
 * with short paths (cardly.example.com/<slug>); otherwise it falls back to the
 * legacy /cardly/<slug> path on the main host.
 *   cardly_link()            → landing
 *   cardly_link('new')       → builder
 *   cardly_link($slug)       → a card
 *   cardly_link($slug.'/edit')
 */
function cardly_link(string $path = ''): string
{
    $path = ltrim($path, '/');
    if (defined('CARDLY_DOMAIN') && CARDLY_DOMAIN !== '') {
        return 'https://' . CARDLY_DOMAIN . '/' . $path;
    }
    return url('cardly' . ($path !== '' ? '/' . $path : ''));
}

/** Page <title> on the Cardly domain: "<label> · Cardly" (Cardly brand only). */
function cardly_title(string $label): string
{
    return $label . ' · Cardly';
}

/** A card's public link for display, without the scheme (cardly.briefnepal.com/<slug>). */
function cardly_display_link(string $slug): string
{
    return (string) preg_replace('#^https?://#', '', cardly_link($slug));
}

/** Is the current request being served on the dedicated Cardly domain? */
function cardly_is_host(): bool
{
    return defined('CARDLY_DOMAIN') && CARDLY_DOMAIN !== ''
        && strcasecmp($_SERVER['HTTP_HOST'] ?? '', CARDLY_DOMAIN) === 0;
}

/** Redirect helper. */
function redirect(string $path): void
{
    header('Location: ' . (str_starts_with($path, 'http') ? $path : url($path)));
    exit;
}

/** Get client IP (best effort, proxy aware). */
function client_ip(): string
{
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $key) {
        if (!empty($_SERVER[$key])) {
            $ip = explode(',', $_SERVER[$key])[0];
            return trim($ip);
        }
    }
    return '0.0.0.0';
}

/** Human readable relative time. */
function time_ago(string $datetime): string
{
    $ts = strtotime($datetime);
    if ($ts === false) {
        return '';
    }
    $diff = time() - $ts;
    if ($diff < 60) return 'just now';
    $units = [31536000 => 'year', 2592000 => 'month', 604800 => 'week', 86400 => 'day', 3600 => 'hour', 60 => 'minute'];
    foreach ($units as $secs => $label) {
        if ($diff >= $secs) {
            $n = floor($diff / $secs);
            return $n . ' ' . $label . ($n > 1 ? 's' : '') . ' ago';
        }
    }
    return 'just now';
}

/* =========================================================================
 * Settings (DB backed, with in-code fallback)
 * ====================================================================== */

function get_setting(string $key, ?string $default = null): ?string
{
    static $cache = null;
    if ($cache === null) {
        $cache = [];
        $db = Database::getInstance();
        if ($db->isConnected()) {
            try {
                foreach ($db->select('SELECT setting_key, setting_value FROM settings') as $row) {
                    $cache[$row['setting_key']] = $row['setting_value'];
                }
            } catch (Throwable $e) {
                // Table `settings` may not exist yet; fall back to defaults.
            }
        }
    }
    return $cache[$key] ?? $default;
}

/* =========================================================================
 * Rate limiting (session + file based, works on shared hosting)
 * ====================================================================== */

function rate_limit(string $bucket, int $max = RATE_LIMIT_MAX, int $window = RATE_LIMIT_WINDOW): bool
{
    $key = 'rl_' . $bucket;
    $now = time();
    $data = $_SESSION[$key] ?? ['count' => 0, 'start' => $now];
    if ($now - $data['start'] > $window) {
        $data = ['count' => 0, 'start' => $now];
    }
    $data['count']++;
    $_SESSION[$key] = $data;
    return $data['count'] <= $max;
}

/**
 * Persistent, per-IP rate limiter (survives cookie-dropping bots, unlike the
 * session limiter above). Returns true if the request is allowed. Fails OPEN
 * on any filesystem error so a disk issue can never lock users out.
 */
function rate_limit_ip(string $bucket, int $max, int $window): bool
{
    $dir = UPLOADS_PATH . '/ratelimit';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
        @file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    security_ensure_uploads_htaccess();
    $file = $dir . '/' . hash('sha256', $bucket . '|' . client_ip()) . '.txt';
    $now = time();
    $fp = @fopen($file, 'c+');
    if (!$fp) {
        return true; // fail open
    }
    @flock($fp, LOCK_EX);
    $raw = trim((string) stream_get_contents($fp));
    $count = 0;
    $start = $now;
    if ($raw !== '' && preg_match('/^(\d+):(\d+)$/', $raw, $m)) {
        $count = (int) $m[1];
        $start = (int) $m[2];
    }
    if ($now - $start > $window) {
        $count = 0;
        $start = $now;
    }
    $count++;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, $count . ':' . $start);
    @flock($fp, LOCK_UN);
    fclose($fp);
    // Occasional cleanup of stale buckets.
    if (mt_rand(1, 60) === 1) {
        foreach (glob($dir . '/*.txt') ?: [] as $old) {
            if (@filemtime($old) < $now - 86400) {
                @unlink($old);
            }
        }
    }
    return $count <= $max;
}

/**
 * Make the uploads directory refuse to execute code (defense-in-depth against
 * a malicious upload ever being served as a script on shared hosting). Written
 * once, lazily — uploads/ is not part of the deploy so it must be created at
 * runtime.
 */
function security_ensure_uploads_htaccess(): void
{
    $f = UPLOADS_PATH . '/.htaccess';
    if (is_file($f)) {
        return;
    }
    if (!is_dir(UPLOADS_PATH)) {
        @mkdir(UPLOADS_PATH, 0775, true);
    }
    @file_put_contents($f, <<<'HT'
# Uploaded files must never execute as code.
<IfModule mod_php.c>
php_flag engine off
</IfModule>
<IfModule mod_php7.c>
php_flag engine off
</IfModule>
RemoveHandler .php .phtml .php3 .php4 .php5 .php7 .phps .pht .cgi .pl .py .jsp .asp .aspx .sh .lua
RemoveType .php .phtml .php3 .php4 .php5 .php7 .phps .pht
<FilesMatch "(?i)\.(php[0-9]?|phtml|phps|pht|cgi|pl|py|jsp|asp|aspx|sh|lua|htaccess)$">
  Require all denied
</FilesMatch>
Options -ExecCGI -Indexes
<IfModule mod_headers.c>
Header set X-Content-Type-Options "nosniff"
</IfModule>
HT);
}

/* =========================================================================
 * JSON API response helpers
 * ====================================================================== */

function json_response($data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $status = 400): never
{
    json_response(['ok' => false, 'error' => $message], $status);
}

/* =========================================================================
 * Auth (admin sessions)
 * ====================================================================== */

function is_admin(): bool
{
    return !empty($_SESSION['admin_id']);
}

function require_admin(): void
{
    if (!is_admin()) {
        redirect('admin/login.php');
    }
}

/* =========================================================================
 * Favorites & recent tools (cookie/session based, no login required)
 * ====================================================================== */

function record_recent_tool(string $slug): void
{
    $recent = $_SESSION['recent_tools'] ?? [];
    $recent = array_values(array_filter($recent, fn($s) => $s !== $slug));
    array_unshift($recent, $slug);
    $_SESSION['recent_tools'] = array_slice($recent, 0, 12);
}

/* =========================================================================
 * Reusable render helpers (cards)
 * ====================================================================== */

/** Render a single tool card (supports Bento span modifiers via $extraClass). */
function render_tool_card(array $tool, string $extraClass = ''): string
{
    $cat = omnitools_categories()[$tool['category']] ?? ['name' => 'Tool', 'color' => 'var(--accent)', 'icon' => 'grid'];
    $badge = '';
    foreach (['popular' => 'Popular', 'trending' => 'Trending', 'new' => 'New'] as $flag => $label) {
        if (in_array($flag, $tool['flags'], true)) {
            $badge = '<span class="tool-card__badge badge-' . $flag . '">' . $label . '</span>';
            break;
        }
    }
    $cls = trim('tool-card reveal-item ' . $extraClass);
    return '<a class="' . eattr($cls) . '" href="' . eattr(url($tool['slug'])) . '" style="--cat-color:' . eattr($cat['color']) . '">'
        . '<div class="tool-card__top">'
        . '<span class="tool-card__icon" style="background:' . eattr($cat['color']) . '">' . icon_svg($cat['icon']) . '</span>'
        . $badge
        . '</div>'
        . '<div class="tool-card__body">'
        . '<div class="tool-card__title">' . e($tool['name']) . '</div>'
        . '<div class="tool-card__desc">' . e($tool['desc']) . '</div>'
        . '</div>'
        . '<div class="tool-card__foot">'
        . '<span class="tool-card__cat">' . e($cat['name']) . '</span>'
        . '<span class="tool-card__arrow" aria-hidden="true">' . icon_svg('arrow', 'icon icon-sm') . '</span>'
        . '</div>'
        . '</a>';
}

/**
 * Compact tool/category index for client-side rendering (recently used,
 * favourites). Kept small: category colour + icon SVG, and per-tool name/desc.
 *
 * @return array<string,mixed>
 */
function omnitools_client_index(): array
{
    $cats = [];
    foreach (omnitools_categories() as $slug => $c) {
        $cats[$slug] = ['name' => $c['name'], 'color' => $c['color'], 'icon' => icon_svg($c['icon'])];
    }
    $tools = [];
    foreach (omnitools_tools() as $t) {
        $tools[$t['slug']] = ['name' => $t['name'], 'desc' => $t['desc'], 'cat' => $t['category']];
    }
    return ['cats' => $cats, 'tools' => $tools];
}

/** Render a sleek, scannable category card. */
function render_category_card(string $slug, array $cat, string $extraClass = ''): string
{
    $count = count(tools_in_category($slug));
    $cls = trim('cat-card reveal-item ' . $extraClass);
    return '<a class="' . eattr($cls) . '" href="' . eattr(url('category/' . $slug)) . '" style="--cat-color:' . eattr($cat['color']) . '">'
        . '<span class="cat-card__icon" style="background:' . eattr($cat['color']) . '">' . icon_svg($cat['icon']) . '</span>'
        . '<div class="cat-card__info">'
        . '<div class="cat-card__name">' . e($cat['name']) . '</div>'
        . '<div class="cat-card__count">' . $count . ' tools</div>'
        . '</div>'
        . '<span class="cat-card__arrow" aria-hidden="true">' . icon_svg('arrow', 'icon icon-sm') . '</span>'
        . '</a>';
}

/** Log a search query for admin analytics (best effort). */
function log_search(string $query): void
{
    $query = trim(mb_substr($query, 0, 190));
    if ($query === '') {
        return;
    }
    $db = Database::getInstance();
    if ($db->isConnected()) {
        try {
            $db->execute(
                'INSERT INTO search_logs (query, ip_hash, created_at) VALUES (?, ?, NOW())',
                [$query, substr(hash('sha256', client_ip() . APP_SECRET), 0, 32)]
            );
        } catch (Throwable $e) {
            // Analytics must never break the request.
        }
    }
}

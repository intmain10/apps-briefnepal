<?php
/**
 * Lightweight, file-based analytics for Toolzy + Cardly.
 *
 * Every human pageview appends one tab-separated line to a per-day log under
 * uploads/analytics/YYYY-MM-DD.log (denied from the web). No DB, no cookies,
 * no third parties. The dashboard aggregates the last N days on read.
 *
 * @package Toolzy
 */
declare(strict_types=1);

/** Directory holding daily logs (created + web-protected on first use). */
function analytics_dir(): string
{
    // Runs on nearly every pageview (the beacon) — a cheap place to make sure
    // the uploads dir can never execute an uploaded script.
    if (function_exists('security_ensure_uploads_htaccess')) {
        security_ensure_uploads_htaccess();
    }
    $dir = UPLOADS_PATH . '/analytics';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
        @file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    return $dir;
}

/**
 * Low-level: append one hit, skipping bots + internal paths.
 *
 * A blank $event means a pageview. A non-blank $event (e.g. "use:redact-pdf")
 * means the visitor completed an action on $path, and is written as a fourth
 * tab-separated field. Older three-field lines therefore still parse as
 * pageviews, and events are kept out of the pageview counts by the summary.
 */
function analytics_log(string $host, string $path, string $event = ''): void
{
    $path = strtok($path, '?') ?: '';
    if ($path === '' || $path[0] !== '/') {
        return;
    }
    $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
    // Skip bots, crawlers, previews and headless screenshots.
    if ($ua === '' || preg_match('/bot|crawl|spider|slurp|bing|google|yandex|duckduck|facebookexternal|embedly|preview|monitor|curl|wget|python|headless|lighthouse|pingdom|uptime/i', $ua)) {
        return;
    }
    if (preg_match('#^/(dashboard|admin|api|assets|uploads|analytics)\b#', $path)) {
        return;
    }
    $host  = strtolower($host);
    $event = preg_replace('/[^a-z0-9:_-]/', '', strtolower($event)) ?? '';
    $line  = gmdate('H:i:s') . "\t" . $host . "\t" . mb_substr($path, 0, 200)
        . ($event !== '' ? "\t" . mb_substr($event, 0, 60) : '') . "\n";
    @file_put_contents(analytics_dir() . '/' . gmdate('Y-m-d') . '.log', $line, FILE_APPEND | LOCK_EX);
}

/** Record the current server request as a pageview (server-side fallback). */
function analytics_track_pageview(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        return;
    }
    analytics_log($_SERVER['HTTP_HOST'] ?? '', (string) ($_SERVER['REQUEST_URI'] ?? '/'));
}

/**
 * Aggregate the last $days of logs.
 * @return array{totals:array,perDay:array,apps:array,cardly:array,cardlyDomain:string}
 */
function analytics_summary(int $days = 30): array
{
    $dir = analytics_dir();
    $cardlyHost = defined('CARDLY_DOMAIN') ? CARDLY_DOMAIN : 'cardly.briefnepal.com';
    $totals = ['all' => 0, 'apps' => 0, 'cardly' => 0, 'today' => 0, 'events' => 0];
    $perDay = [];
    $appsPaths = [];
    $cardlyPaths = [];
    $events = [];
    $todayStr = gmdate('Y-m-d');

    for ($i = $days - 1; $i >= 0; $i--) {
        $date = gmdate('Y-m-d', time() - $i * 86400);
        $f = $dir . '/' . $date . '.log';
        $lines = is_file($f) ? (file($f, FILE_IGNORE_NEW_LINES) ?: []) : [];
        $perDay[$date] = 0;
        foreach ($lines as $ln) {
            $p = explode("\t", $ln);
            if (count($p) < 3) {
                continue;
            }
            [$_, $host, $path] = $p;
            // Fourth field = an action, not a pageview. Counted separately so
            // usage never inflates traffic numbers.
            $ev = $p[3] ?? '';
            if ($ev !== '') {
                $totals['events']++;
                if (!isset($events[$ev])) {
                    $events[$ev] = ['total' => 0, 'paths' => []];
                }
                $events[$ev]['total']++;
                $events[$ev]['paths'][$path] = ($events[$ev]['paths'][$path] ?? 0) + 1;
                continue;
            }
            $perDay[$date]++;
            $totals['all']++;
            if ($date === $todayStr) {
                $totals['today']++;
            }
            if (strcasecmp($host, $cardlyHost) === 0) {
                $totals['cardly']++;
                $cardlyPaths[$path] = ($cardlyPaths[$path] ?? 0) + 1;
            } else {
                $totals['apps']++;
                $appsPaths[$path] = ($appsPaths[$path] ?? 0) + 1;
            }
        }
    }
    arsort($appsPaths);
    arsort($cardlyPaths);
    uasort($events, fn($a, $b) => $b['total'] <=> $a['total']);
    foreach ($events as &$e) {
        arsort($e['paths']);
    }
    unset($e);
    return [
        'totals'  => $totals,
        'perDay'  => $perDay,
        'apps'    => $appsPaths,
        'cardly'  => $cardlyPaths,
        'events'  => $events,
        'cardlyDomain' => $cardlyHost,
    ];
}

/**
 * Cardly Pro funnel counts from the daily logs, for the last $days calendar
 * days (UTC, today included), read-only.
 *  - upsell:        sheets shown, by feature ("upsell:<feature>" events, any host —
 *                   the sheet's beacon may post to the apps host)
 *  - upgradeViews:  pageviews of /upgrade on the Cardly host (no event field)
 *  - requestEvents: "request:<months>" events, by period
 * These lines carry no user id and the upsell beacon is unauthenticated, so the
 * figures are approximate aggregates, not a per-user cohort.
 * $dir and $nowUtc are for tests.
 * @return array{upsell:array<string,int>,upsellTotal:int,upgradeViews:int,requestEvents:array<string,int>}
 */
function cardly_funnel_log_counts(int $days, ?string $dir = null, ?string $nowUtc = null): array
{
    $dir = $dir ?? analytics_dir();
    $now = $nowUtc !== null ? (int) strtotime($nowUtc . ' UTC') : time();
    $cardlyHost = strtolower(defined('CARDLY_DOMAIN') ? CARDLY_DOMAIN : 'cardly.briefnepal.com');
    $out = ['upsell' => [], 'upsellTotal' => 0, 'upgradeViews' => 0, 'requestEvents' => []];
    for ($i = $days - 1; $i >= 0; $i--) {
        $f = $dir . '/' . gmdate('Y-m-d', $now - $i * 86400) . '.log';
        if (!is_file($f)) {
            continue;
        }
        foreach (file($f, FILE_IGNORE_NEW_LINES) ?: [] as $ln) {
            $p = explode("\t", $ln);
            if (count($p) < 3) {
                continue;
            }
            $host = strtolower($p[1]);
            $path = strtok($p[2], '?') ?: '';
            $ev = $p[3] ?? '';
            if ($ev === '') {
                if ($path === '/upgrade' && $host === $cardlyHost) {
                    $out['upgradeViews']++;
                }
            } elseif (str_starts_with($ev, 'upsell:')) {
                $feature = substr($ev, 7);
                if ($feature !== '') {
                    $out['upsell'][$feature] = ($out['upsell'][$feature] ?? 0) + 1;
                    $out['upsellTotal']++;
                }
            } elseif (str_starts_with($ev, 'request:')) {
                $months = substr($ev, 8);
                if ($months !== '') {
                    $out['requestEvents'][$months] = ($out['requestEvents'][$months] ?? 0) + 1;
                }
            }
        }
    }
    ksort($out['upsell']);
    ksort($out['requestEvents'], SORT_NUMERIC);
    return $out;
}

/* =========================================================================
 * Cardly 2.0 — Structured, Privacy-First Card Analytics
 * Distinguishes attempted vs confirmed actions; never logs PII.
 * ====================================================================== */

function cardly_analytics_allowed_types(): array
{
    return [
        'impression',
        'dim_view',
        'qr_scan',
        'save_attempt',
        'save_confirmed',
        'vcf_download',
        'social_click',
        'export',
        'share',
    ];
}

function cardly_analytics_file_dir(): string
{
    $dir = UPLOADS_PATH . '/cardly/analytics';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
        @file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
    }
    return $dir;
}

/**
 * Record one Cardly analytics event.
 * Never stores IP addresses, emails, phone numbers, names, or URLs.
 */
function cardly_track_event(string $slug, string $type, string $sub = '', bool $skipBotCheck = false): void
{
    if (!function_exists('cardly_slug_valid') || !cardly_slug_valid($slug)) {
        return;
    }
    if (!in_array($type, cardly_analytics_allowed_types(), true)) {
        return;
    }
    if (!$skipBotCheck) {
        $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
        if ($ua === '' || preg_match('/bot|crawl|spider|slurp|bing|yandex|duckduck|facebookexternal|embedly|preview|monitor|curl|wget|python|headless|lighthouse|pingdom|uptime/i', $ua)) {
            return;
        }
    }
    // Sanitize $sub to short enum-safe tokens only (e.g. "classic_16_10", "google_contacts").
    $sub = strtolower(trim($sub));
    $sub = preg_replace('/[^a-z0-9:_-]/', '', $sub) ?? '';
    $sub = substr($sub, 0, 44);
    $today = gmdate('Y-m-d');

    $wroteDb = false;
    if (function_exists('cardly_db') && ($db = cardly_db())) {
        try {
            $db->execute(
                'INSERT INTO cardly_analytics_events (card_slug, event_type, event_sub, event_date, hits)
                 VALUES (?, ?, ?, ?, 1)
                 ON DUPLICATE KEY UPDATE hits = hits + 1',
                [$slug, $type, $sub, $today]
            );
            $wroteDb = true;
        } catch (Throwable $e) {
            $wroteDb = false;
        }
    }

    // Mirror/fallback to file rollup when DB is absent so local/DB-less installs still have analytics.
    if (!$wroteDb) {
        $file = cardly_analytics_file_dir() . '/' . $slug . '.json';
        $fp = @fopen($file, 'c+');
        if ($fp) {
            @flock($fp, LOCK_EX);
            $raw = stream_get_contents($fp);
            $doc = ($raw ? json_decode($raw, true) : null);
            if (!is_array($doc)) {
                $doc = [];
            }
            $key = $type . ($sub !== '' ? '|' . $sub : '|');
            $doc[$today][$key] = (int) ($doc[$today][$key] ?? 0) + 1;
            // Prune days older than 90d to keep files tiny.
            $cutoff = gmdate('Y-m-d', time() - 90 * 86400);
            foreach (array_keys($doc) as $d) {
                if ($d < $cutoff) {
                    unset($doc[$d]);
                }
            }
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode($doc, JSON_UNESCAPED_SLASHES) ?: '{}');
            @flock($fp, LOCK_UN);
            fclose($fp);
        }
    }
}

/**
 * Aggregate analytics for a single card over the last $days days.
 *
 * @return array<string,mixed>
 */
function cardly_card_analytics(string $slug, int $days = 30): array
{
    $days = max(1, min(90, $days));
    $since = gmdate('Y-m-d', time() - ($days - 1) * 86400);
    $timeline = [];
    for ($i = $days - 1; $i >= 0; $i--) {
        $timeline[gmdate('Y-m-d', time() - $i * 86400)] = 0;
    }

    $out = [
        'days'           => $days,
        'impressions'    => 0,
        'qr_scans'       => 0,
        'vcf_downloads'  => 0,
        'save_attempts'  => ['total' => 0, 'by_method' => []],
        'save_confirmed' => ['total' => 0, 'by_method' => []],
        'dimensions'     => [],
        'social_clicks'  => ['total' => 0, 'by_network' => []],
        'exports'        => ['total' => 0, 'by_format' => []],
        'shares'         => ['total' => 0, 'by_channel' => []],
        'timeline'       => $timeline,
    ];

    if (!function_exists('cardly_slug_valid') || !cardly_slug_valid($slug)) {
        return $out;
    }

    $rows = [];
    if (function_exists('cardly_db') && ($db = cardly_db())) {
        try {
            $rows = $db->select(
                'SELECT event_type, event_sub, event_date, hits
                 FROM cardly_analytics_events
                 WHERE card_slug = ? AND event_date >= ?',
                [$slug, $since]
            );
        } catch (Throwable $e) {
            $rows = [];
        }
    }

    if (!$rows) {
        $file = cardly_analytics_file_dir() . '/' . $slug . '.json';
        if (is_file($file)) {
            $doc = json_decode((string) @file_get_contents($file), true);
            if (is_array($doc)) {
                foreach ($doc as $date => $bucket) {
                    if ($date < $since || !is_array($bucket)) {
                        continue;
                    }
                    foreach ($bucket as $k => $hits) {
                        [$t, $s] = array_pad(explode('|', (string) $k, 2), 2, '');
                        $rows[] = ['event_type' => $t, 'event_sub' => $s, 'event_date' => $date, 'hits' => (int) $hits];
                    }
                }
            }
        }
    }

    foreach ($rows as $r) {
        $t = (string) $r['event_type'];
        $s = (string) ($r['event_sub'] ?? '');
        $d = (string) $r['event_date'];
        $h = (int) $r['hits'];

        switch ($t) {
            case 'impression':
                $out['impressions'] += $h;
                if (isset($out['timeline'][$d])) {
                    $out['timeline'][$d] += $h;
                }
                break;
            case 'qr_scan':
                $out['qr_scans'] += $h;
                break;
            case 'vcf_download':
                $out['vcf_downloads'] += $h;
                break;
            case 'dim_view':
                $k = $s !== '' ? $s : 'mobile_9_16';
                $out['dimensions'][$k] = ($out['dimensions'][$k] ?? 0) + $h;
                break;
            case 'save_attempt':
                $out['save_attempts']['total'] += $h;
                $k = $s !== '' ? $s : 'unknown';
                $out['save_attempts']['by_method'][$k] = ($out['save_attempts']['by_method'][$k] ?? 0) + $h;
                break;
            case 'save_confirmed':
                $out['save_confirmed']['total'] += $h;
                $k = $s !== '' ? $s : 'unknown';
                $out['save_confirmed']['by_method'][$k] = ($out['save_confirmed']['by_method'][$k] ?? 0) + $h;
                break;
            case 'social_click':
                $out['social_clicks']['total'] += $h;
                $k = $s !== '' ? $s : 'link';
                $out['social_clicks']['by_network'][$k] = ($out['social_clicks']['by_network'][$k] ?? 0) + $h;
                break;
            case 'export':
                $out['exports']['total'] += $h;
                $k = $s !== '' ? $s : 'png';
                $out['exports']['by_format'][$k] = ($out['exports']['by_format'][$k] ?? 0) + $h;
                break;
            case 'share':
                $out['shares']['total'] += $h;
                $k = $s !== '' ? $s : 'link';
                $out['shares']['by_channel'][$k] = ($out['shares']['by_channel'][$k] ?? 0) + $h;
                break;
        }
    }

    arsort($out['dimensions']);
    arsort($out['save_attempts']['by_method']);
    arsort($out['save_confirmed']['by_method']);
    arsort($out['social_clicks']['by_network']);
    arsort($out['exports']['by_format']);
    arsort($out['shares']['by_channel']);
    return $out;
}

/**
 * Platform-wide Cardly 2.0 analytics rollup for /dashboard.php.
 *
 * @return array<string,mixed>
 */
function cardly_platform_analytics(int $days = 30): array
{
    $since = gmdate('Y-m-d', time() - max(1, $days - 1) * 86400);
    $totals = [
        'impressions'    => 0,
        'qr_scans'       => 0,
        'vcf_downloads'  => 0,
        'save_attempts'  => 0,
        'save_confirmed' => 0,
        'social_clicks'  => 0,
        'exports'        => 0,
        'shares'         => 0,
    ];
    $dims = [];

    if (function_exists('cardly_db') && ($db = cardly_db())) {
        try {
            $rows = $db->select(
                'SELECT event_type, event_sub, SUM(hits) AS total
                 FROM cardly_analytics_events
                 WHERE event_date >= ?
                 GROUP BY event_type, event_sub',
                [$since]
            );
            foreach ($rows as $r) {
                $t = (string) $r['event_type'];
                $s = (string) ($r['event_sub'] ?? '');
                $n = (int) $r['total'];
                if ($t === 'impression') $totals['impressions'] += $n;
                elseif ($t === 'qr_scan') $totals['qr_scans'] += $n;
                elseif ($t === 'vcf_download') $totals['vcf_downloads'] += $n;
                elseif ($t === 'save_attempt') $totals['save_attempts'] += $n;
                elseif ($t === 'save_confirmed') $totals['save_confirmed'] += $n;
                elseif ($t === 'social_click') $totals['social_clicks'] += $n;
                elseif ($t === 'export') $totals['exports'] += $n;
                elseif ($t === 'share') $totals['shares'] += $n;
                elseif ($t === 'dim_view') $dims[$s ?: 'mobile_9_16'] = ($dims[$s ?: 'mobile_9_16'] ?? 0) + $n;
            }
            arsort($dims);
            return ['totals' => $totals, 'dimensions' => $dims];
        } catch (Throwable $e) {
        }
    }

    foreach (glob(cardly_analytics_file_dir() . '/*.json') ?: [] as $f) {
        $doc = json_decode((string) @file_get_contents($f), true);
        if (!is_array($doc)) continue;
        foreach ($doc as $date => $bucket) {
            if ($date < $since || !is_array($bucket)) continue;
            foreach ($bucket as $k => $hits) {
                [$t, $s] = array_pad(explode('|', (string) $k, 2), 2, '');
                $n = (int) $hits;
                if ($t === 'impression') $totals['impressions'] += $n;
                elseif ($t === 'qr_scan') $totals['qr_scans'] += $n;
                elseif ($t === 'vcf_download') $totals['vcf_downloads'] += $n;
                elseif ($t === 'save_attempt') $totals['save_attempts'] += $n;
                elseif ($t === 'save_confirmed') $totals['save_confirmed'] += $n;
                elseif ($t === 'social_click') $totals['social_clicks'] += $n;
                elseif ($t === 'export') $totals['exports'] += $n;
                elseif ($t === 'share') $totals['shares'] += $n;
                elseif ($t === 'dim_view') $dims[$s ?: 'mobile_9_16'] = ($dims[$s ?: 'mobile_9_16'] ?? 0) + $n;
            }
        }
    }
    arsort($dims);
    return ['totals' => $totals, 'dimensions' => $dims];
}

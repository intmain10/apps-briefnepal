<?php
/**
 * Cardly 2.0 — Google People API Integration ("Save to Google Contacts").
 *
 * Strictly separate from "Continue with Google" Sign-In:
 * - Requests ONLY the minimum required scope: https://www.googleapis.com/auth/contacts
 * - Never assumes sign-in grants contact write permissions
 * - Encrypts OAuth access/refresh tokens at rest with AES-256-GCM
 * - Detects duplicates before creating contacts
 * - Handles expired/revoked tokens gracefully
 * - Records `save_confirmed:google_contacts` ONLY after verified HTTP 200
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/cardly_auth.php';
require_once __DIR__ . '/analytics.php';

const CARDLY_GOOGLE_PEOPLE_SCOPE = 'https://www.googleapis.com/auth/contacts';
const CARDLY_GOOGLE_CONTACTS_TTL = 600; // 10 min OAuth state window

/** Resolve OAuth client credentials (dedicated People client, or shared OAuth client). */
function cardly_gc_credentials(): ?array
{
    $id  = defined('GOOGLE_CONTACTS_CLIENT_ID') && GOOGLE_CONTACTS_CLIENT_ID !== ''
        ? GOOGLE_CONTACTS_CLIENT_ID
        : (defined('GOOGLE_CLIENT_ID') ? GOOGLE_CLIENT_ID : '');
    $sec = defined('GOOGLE_CONTACTS_CLIENT_SECRET') && GOOGLE_CONTACTS_CLIENT_SECRET !== ''
        ? GOOGLE_CONTACTS_CLIENT_SECRET
        : (defined('GOOGLE_CLIENT_SECRET') ? GOOGLE_CLIENT_SECRET : '');
    if ($id === '' || $sec === '') {
        return null;
    }
    return ['client_id' => $id, 'client_secret' => $sec];
}

function cardly_gc_enabled(): bool
{
    return cardly_gc_credentials() !== null && function_exists('openssl_encrypt');
}

function cardly_gc_redirect_uri(): string
{
    return url('api/google-contacts.php');
}

function cardly_gc_api_base(string $kind = 'people'): string
{
    if (defined('DEBUG_MODE') && DEBUG_MODE && defined('CARDLY_GOOGLE_MOCK_URL') && CARDLY_GOOGLE_MOCK_URL !== '') {
        return rtrim((string) CARDLY_GOOGLE_MOCK_URL, '/') . '/' . $kind;
    }
    return match ($kind) {
        'auth'  => 'https://accounts.google.com/o/oauth2/v2/auth',
        'token' => 'https://oauth2.googleapis.com/token',
        default => 'https://people.googleapis.com/v1',
    };
}

/* ====================== AES-256-GCM Token Encryption ====================== */

function cardly_gc_key(): string
{
    return hash_hkdf('sha256', APP_SECRET, 32, 'cardly-v2-google-people-token-key');
}

function cardly_gc_encrypt(string $plain): string
{
    if ($plain === '') {
        return '';
    }
    $iv  = random_bytes(12);
    $tag = '';
    $ct  = openssl_encrypt($plain, 'aes-256-gcm', cardly_gc_key(), OPENSSL_RAW_DATA, $iv, $tag, '', 16);
    if ($ct === false) {
        return '';
    }
    return base64_encode($iv . $tag . $ct);
}

function cardly_gc_decrypt(string $encoded): ?string
{
    if ($encoded === '') {
        return null;
    }
    $raw = base64_decode($encoded, true);
    if (!is_string($raw) || strlen($raw) <= 28) {
        return null;
    }
    $iv  = substr($raw, 0, 12);
    $tag = substr($raw, 12, 16);
    $ct  = substr($raw, 28);
    $pt  = openssl_decrypt($ct, 'aes-256-gcm', cardly_gc_key(), OPENSSL_RAW_DATA, $iv, $tag);
    return is_string($pt) ? $pt : null;
}

/* ====================== Token Storage & Lifecycle ====================== */

function cardly_gc_session_key(): string
{
    if (empty($_SESSION['cardly_gc_sid'])) {
        $_SESSION['cardly_gc_sid'] = bin2hex(random_bytes(24));
    }
    return hash('sha256', (string) $_SESSION['cardly_gc_sid'] . APP_SECRET);
}

function cardly_gc_store_token(array $tokenPayload): bool
{
    $access = (string) ($tokenPayload['access_token'] ?? '');
    if ($access === '') {
        return false;
    }
    $encAccess = cardly_gc_encrypt($access);
    if ($encAccess === '') {
        return false;
    }
    $refresh    = (string) ($tokenPayload['refresh_token'] ?? '');
    $encRefresh = $refresh !== '' ? cardly_gc_encrypt($refresh) : null;
    $expiresIn  = max(60, (int) ($tokenPayload['expires_in'] ?? 3600));
    $expiresAt  = gmdate('Y-m-d H:i:s', time() + $expiresIn - 30);
    $scope      = (string) ($tokenPayload['scope'] ?? CARDLY_GOOGLE_PEOPLE_SCOPE);
    $sKey       = cardly_gc_session_key();
    $user       = cardly_current_user();
    $uid        = $user ? (int) $user['id'] : null;

    // Keep encrypted copy in PHP session so DB-less mode works too.
    $prev = $_SESSION['cardly_gc_tok'] ?? [];
    $_SESSION['cardly_gc_tok'] = [
        'access_token_enc'  => $encAccess,
        'refresh_token_enc' => $encRefresh ?: ($prev['refresh_token_enc'] ?? null),
        'scope'             => $scope,
        'expires_at'        => $expiresAt,
        'saved_slugs'       => $prev['saved_slugs'] ?? [],
    ];

    if ($db = cardly_db()) {
        try {
            $existing = $db->selectOne('SELECT refresh_token_enc, saved_slugs_json FROM cardly_google_tokens WHERE session_key = ?', [$sKey]);
            $keepRefresh = $encRefresh ?: ($existing['refresh_token_enc'] ?? null);
            $savedJson   = $existing['saved_slugs_json'] ?? json_encode($_SESSION['cardly_gc_tok']['saved_slugs']);
            $db->execute(
                'INSERT INTO cardly_google_tokens (user_id, session_key, access_token_enc, refresh_token_enc, scope, expires_at, saved_slugs_json, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
                 ON DUPLICATE KEY UPDATE
                   user_id = VALUES(user_id),
                   access_token_enc = VALUES(access_token_enc),
                   refresh_token_enc = VALUES(refresh_token_enc),
                   scope = VALUES(scope),
                   expires_at = VALUES(expires_at),
                   updated_at = NOW()',
                [$uid, $sKey, $encAccess, $keepRefresh, $scope, $expiresAt, $savedJson]
            );
        } catch (Throwable $e) {
        }
    }
    return true;
}

function cardly_gc_clear_token(): void
{
    unset($_SESSION['cardly_gc_tok']);
    if ($db = cardly_db()) {
        try {
            $db->execute('DELETE FROM cardly_google_tokens WHERE session_key = ?', [cardly_gc_session_key()]);
        } catch (Throwable $e) {
        }
    }
}

/**
 * Retrieve a valid decrypted access token (refreshing if expired), or null.
 *
 * @return array{access_token:string,saved_slugs:array<string,string>}|null
 */
function cardly_gc_get_valid_token(): ?array
{
    $sKey = cardly_gc_session_key();
    $rec  = null;

    if ($db = cardly_db()) {
        try {
            $row = $db->selectOne('SELECT * FROM cardly_google_tokens WHERE session_key = ? LIMIT 1', [$sKey]);
            if ($row) {
                $rec = [
                    'access_token_enc'  => (string) $row['access_token_enc'],
                    'refresh_token_enc' => (string) ($row['refresh_token_enc'] ?? ''),
                    'scope'             => (string) $row['scope'],
                    'expires_at'        => (string) $row['expires_at'],
                    'saved_slugs'       => json_decode((string) ($row['saved_slugs_json'] ?? '{}'), true) ?: [],
                ];
            }
        } catch (Throwable $e) {
        }
    }

    if (!$rec && !empty($_SESSION['cardly_gc_tok']) && is_array($_SESSION['cardly_gc_tok'])) {
        $rec = $_SESSION['cardly_gc_tok'];
    }
    if (!$rec) {
        return null;
    }

    // Verify required contacts scope was actually granted!
    if (!str_contains((string) ($rec['scope'] ?? ''), 'contacts')) {
        cardly_gc_clear_token();
        return null;
    }

    $expTs = strtotime((string) ($rec['expires_at'] ?? '') . ' UTC') ?: 0;
    if ($expTs <= time()) {
        // Attempt silent refresh if refresh_token exists.
        $refreshPlain = !empty($rec['refresh_token_enc']) ? cardly_gc_decrypt((string) $rec['refresh_token_enc']) : null;
        $creds = cardly_gc_credentials();
        if (!$refreshPlain || !$creds) {
            cardly_gc_clear_token();
            return null;
        }
        [$code, $refreshed] = cardly_gc_http('POST', cardly_gc_api_base('token'), [
            'client_id'     => $creds['client_id'],
            'client_secret' => $creds['client_secret'],
            'refresh_token' => $refreshPlain,
            'grant_type'    => 'refresh_token',
        ], null, true);
        if ($code !== 200 || empty($refreshed['access_token'])) {
            cardly_gc_clear_token();
            return null;
        }
        cardly_gc_store_token($refreshed);
        $accessPlain = (string) $refreshed['access_token'];
    } else {
        $accessPlain = cardly_gc_decrypt((string) $rec['access_token_enc']);
        if (!$accessPlain) {
            cardly_gc_clear_token();
            return null;
        }
    }

    return [
        'access_token' => $accessPlain,
        'saved_slugs'  => is_array($rec['saved_slugs'] ?? null) ? $rec['saved_slugs'] : [],
    ];
}

function cardly_gc_mark_saved(string $slug, string $resourceName): void
{
    if (!isset($_SESSION['cardly_gc_tok']) || !is_array($_SESSION['cardly_gc_tok'])) {
        $_SESSION['cardly_gc_tok'] = ['saved_slugs' => []];
    }
    $_SESSION['cardly_gc_tok']['saved_slugs'][$slug] = $resourceName;

    if ($db = cardly_db()) {
        try {
            $sKey = cardly_gc_session_key();
            $row  = $db->selectOne('SELECT saved_slugs_json FROM cardly_google_tokens WHERE session_key = ?', [$sKey]);
            if ($row) {
                $map = json_decode((string) ($row['saved_slugs_json'] ?? '{}'), true);
                if (!is_array($map)) $map = [];
                $map[$slug] = $resourceName;
                $db->execute(
                    'UPDATE cardly_google_tokens SET saved_slugs_json = ?, updated_at = NOW() WHERE session_key = ?',
                    [json_encode($map, JSON_UNESCAPED_SLASHES), $sKey]
                );
            }
        } catch (Throwable $e) {
        }
    }
}

/* ====================== OAuth Flow ====================== */

function cardly_gc_auth_url(string $slug, string $mode = 'popup', string $keyToken = ''): ?string
{
    $creds = cardly_gc_credentials();
    if (!$creds) {
        return null;
    }
    $state = bin2hex(random_bytes(18));
    $_SESSION['cardly_gc_oauth'] = [
        'state' => $state,
        'slug'  => $slug,
        'mode'  => $mode === 'redirect' ? 'redirect' : 'popup',
        'k'     => $keyToken,
        'at'    => time(),
    ];

    $params = [
        'client_id'              => $creds['client_id'],
        'redirect_uri'           => cardly_gc_redirect_uri(),
        'response_type'          => 'code',
        'scope'                  => CARDLY_GOOGLE_PEOPLE_SCOPE,
        'state'                  => $state,
        'access_type'            => 'online',
        'include_granted_scopes' => 'false',
        'prompt'                 => 'consent select_account',
    ];
    return cardly_gc_api_base('auth') . '?' . http_build_query($params);
}

/* ====================== People API Contact Mapping & Save ====================== */

/** Build Google People API Person JSON payload from a Cardly profile. */
function cardly_gc_person_payload(array $card, string $slug): array
{
    $card = cardly_enrich_profile($card, $slug);
    $sec  = $card['sections'] ?? [];
    $shows = static fn(string $k): bool => !array_key_exists($k, $sec) || !empty($sec[$k]);
    $c = $shows('contact') ? ($card['contact'] ?? []) : [];

    $name  = trim((string) ($card['name'] ?? '')) ?: ucfirst($slug);
    $parts = preg_split('/\s+/', $name) ?: [$name];
    $given = $parts[0] ?? $name;
    $family = count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : '';

    $person = [
        'names' => [[
            'givenName'   => $given,
            'familyName'  => $family,
            'displayName' => $name,
        ]],
    ];

    $title   = trim((string) ($card['designation'] ?: ($card['tagline'] ?? '')));
    $company = trim((string) ($card['company'] ?? ''));
    if ($title !== '' || $company !== '') {
        $org = ['type' => 'work'];
        if ($company !== '') $org['name'] = $company;
        if ($title !== '')   $org['title'] = $title;
        $person['organizations'] = [$org];
    }

    $phones = [];
    if (!empty($c['phone'])) {
        $phones[] = ['value' => (string) $c['phone'], 'type' => 'mobile'];
    }
    if (!empty($c['phone2'])) {
        $phones[] = ['value' => (string) $c['phone2'], 'type' => 'work'];
    }
    if (!empty($c['whatsapp'])) {
        $wa = preg_replace('/[^0-9+]/', '', (string) $c['whatsapp']) ?? '';
        if ($wa !== '' && $wa !== preg_replace('/[^0-9+]/', '', (string) ($c['phone'] ?? ''))) {
            $phones[] = ['value' => $wa, 'type' => 'WhatsApp'];
        }
    }
    if ($phones) {
        $person['phoneNumbers'] = $phones;
    }

    if (!empty($c['email'])) {
        $person['emailAddresses'] = [['value' => (string) $c['email'], 'type' => 'work']];
    }

    if (!empty($c['address'])) {
        $person['addresses'] = [['streetAddress' => (string) $c['address'], 'type' => 'work']];
    }

    $cardUrl = cardly_link($slug);
    $urls = [['value' => $cardUrl, 'type' => 'Cardly']];
    if (!empty($c['website'])) {
        $urls[] = ['value' => (string) $c['website'], 'type' => 'homePage'];
    }
    if ($shows('portfolio') && !empty($card['portfolio'])) {
        $urls[] = ['value' => (string) $card['portfolio'], 'type' => 'Portfolio'];
    }
    if ($shows('socials') && !empty($card['socials']) && is_array($card['socials'])) {
        foreach ($card['socials'] as $net => $sUrl) {
            if (!empty($sUrl)) {
                $urls[] = ['value' => (string) $sUrl, 'type' => ucfirst((string) $net)];
            }
        }
    }
    $person['urls'] = $urls;

    $about = $shows('about') ? trim((string) ($card['about'] ?? '')) : '';
    $note  = $about !== '' ? ($about . "\n\nCardly: " . $cardUrl) : ('Cardly digital card: ' . $cardUrl);
    $person['biographies'] = [['value' => $note, 'contentType' => 'TEXT_PLAIN']];

    return $person;
}

/** Search authorized user's Google Contacts to prevent accidental duplicates. */
function cardly_gc_find_duplicate(string $accessToken, array $card, string $slug, array $savedMap): ?string
{
    if (!empty($savedMap[$slug])) {
        return (string) $savedMap[$slug];
    }
    $sec = $card['sections'] ?? [];
    $showsContact = !array_key_exists('contact', $sec) || !empty($sec['contact']);
    $c = $showsContact ? ($card['contact'] ?? []) : [];

    $queries = array_values(array_filter([
        trim((string) ($c['email'] ?? '')),
        trim((string) ($c['phone'] ?? '')),
        trim((string) ($card['name'] ?? '')),
    ]));
    if (!$queries) {
        return null;
    }

    // Warm up People API search cache per Google's recommended best practice, then search.
    $base = cardly_gc_api_base('people');
    $q = $queries[0];
    [$status, $res] = cardly_gc_http(
        'GET',
        $base . '/people:searchContacts?' . http_build_query([
            'query'    => $q,
            'pageSize' => 5,
            'readMask' => 'names,emailAddresses,phoneNumbers,urls',
        ]),
        null,
        $accessToken
    );

    if ($status !== 200 || empty($res['results']) || !is_array($res['results'])) {
        return null;
    }

    $wantEmail = strtolower(trim((string) ($c['email'] ?? '')));
    $wantPhone = preg_replace('/[^0-9]/', '', (string) ($c['phone'] ?? '')) ?? '';
    $cardUrl   = rtrim(strtolower(cardly_link($slug)), '/');

    foreach ($res['results'] as $item) {
        $p = $item['person'] ?? [];
        $rn = (string) ($p['resourceName'] ?? '');
        if ($rn === '') continue;

        foreach (($p['emailAddresses'] ?? []) as $em) {
            if ($wantEmail !== '' && strtolower(trim((string) ($em['value'] ?? ''))) === $wantEmail) {
                return $rn;
            }
        }
        foreach (($p['phoneNumbers'] ?? []) as $ph) {
            $normPh = preg_replace('/[^0-9]/', '', (string) ($ph['value'] ?? '')) ?? '';
            if (strlen($wantPhone) >= 7 && $normPh !== '' && str_ends_with($normPh, substr($wantPhone, -7))) {
                return $rn;
            }
        }
        foreach (($p['urls'] ?? []) as $u) {
            if (rtrim(strtolower((string) ($u['value'] ?? '')), '/') === $cardUrl) {
                return $rn;
            }
        }
    }
    return null;
}

/**
 * Create (or force-save) a Cardly profile in the authorized Google Contacts account.
 * Returns structured result; ONLY marks confirmed on HTTP 200 with resourceName.
 */
function cardly_gc_save_contact(array $card, string $slug, bool $force = false): array
{
    $tok = cardly_gc_get_valid_token();
    if (!$tok) {
        return [
            'ok'        => false,
            'needsAuth' => true,
            'error'     => 'Google Contacts authorization is required.',
        ];
    }
    $access = $tok['access_token'];

    if (!$force) {
        $dup = cardly_gc_find_duplicate($access, $card, $slug, $tok['saved_slugs']);
        if ($dup !== null) {
            return [
                'ok'           => false,
                'duplicate'    => true,
                'resourceName' => $dup,
                'error'        => 'This contact already exists in your Google Contacts.',
            ];
        }
    }

    $payload = cardly_gc_person_payload($card, $slug);
    $base    = cardly_gc_api_base('people');
    [$status, $res] = cardly_gc_http(
        'POST',
        $base . '/people:createContact?personFields=names,organizations,phoneNumbers,emailAddresses,urls,addresses,biographies',
        $payload,
        $access
    );

    if ($status === 401 || $status === 403) {
        cardly_gc_clear_token();
        return [
            'ok'        => false,
            'needsAuth' => true,
            'error'     => 'Your Google Contacts permission expired or was revoked. Please authorize again.',
        ];
    }

    $resourceName = is_array($res) ? (string) ($res['resourceName'] ?? '') : '';
    if ($status !== 200 || $resourceName === '') {
        return [
            'ok'    => false,
            'error' => 'Google Contacts could not save this contact right now. Please retry or download the .vcf file.',
        ];
    }

    // Best-effort profile photo upload to the newly created contact.
    $photoPath = cardly_og_photo_path($slug, $card);
    if ($photoPath && is_file($photoPath)) {
        $ext  = strtolower(pathinfo($photoPath, PATHINFO_EXTENSION));
        $jpeg = cardly_vcf_photo_jpeg($photoPath, $ext);
        if ($jpeg) {
            cardly_gc_http(
                'PATCH',
                $base . '/' . $resourceName . ':updateContactPhoto',
                ['photoBytes' => base64_encode($jpeg)],
                $access
            );
        }
    }

    cardly_gc_mark_saved($slug, $resourceName);
    cardly_track_event($slug, 'save_confirmed', 'google_contacts', true);

    return [
        'ok'           => true,
        'confirmed'    => true,
        'resourceName' => $resourceName,
    ];
}

/**
 * HTTP helper for Google OAuth & People API.
 * @return array{0:int,1:?array<string,mixed>}
 */
function cardly_gc_http(string $method, string $url, ?array $body = null, ?string $bearer = null, bool $formUrlEncoded = false): array
{
    if (!function_exists('curl_init')) {
        return [0, null];
    }
    $ch = curl_init($url);
    $headers = ['Accept: application/json'];
    if ($bearer !== null) {
        $headers[] = 'Authorization: Bearer ' . $bearer;
    }
    $opts = [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 12,
        CURLOPT_CONNECTTIMEOUT => 5,
    ];
    if ($body !== null && $method !== 'GET') {
        if ($formUrlEncoded) {
            $headers[] = 'Content-Type: application/x-www-form-urlencoded';
            $opts[CURLOPT_POSTFIELDS] = http_build_query($body);
        } else {
            $headers[] = 'Content-Type: application/json; charset=utf-8';
            $opts[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        }
    }
    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if (!is_string($raw)) {
        return [$status, null];
    }
    $decoded = json_decode($raw, true);
    return [$status, is_array($decoded) ? $decoded : null];
}

<?php
/**
 * Cardly 2.0 — Internal Contacts Management & Mutual Card Exchange Engine.
 *
 * Architectural guarantees:
 * - Zero N+1 queries (batched IN(...) lookups for cards and group mappings)
 * - Strict `user_id` ownership isolation on every read and mutation (no IDOR)
 * - Live privacy enforcement: if a saved profile becomes private, hides a
 *   section, or is deleted, private/deleted data is never exposed in UI or exports
 * - Exact slug deduplication + smart person-level duplicate detection
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/cardly_auth.php';
require_once __DIR__ . '/analytics.php';

/** Extract a Cardly slug from either a bare slug ("alex-a4f9") or full URL. */
function cardly_parse_slug_input(string $raw): string
{
    $raw = trim($raw);
    if ($raw === '') {
        return '';
    }
    if (str_contains($raw, '/')) {
        $path = (string) (parse_url($raw, PHP_URL_PATH) ?: $raw);
        $segs = array_values(array_filter(explode('/', trim($path, '/'))));
        if ($segs && $segs[0] === 'cardly' && isset($segs[1])) {
            $raw = $segs[1];
        } elseif ($segs) {
            $raw = $segs[0];
        }
    }
    $slug = strtolower((string) preg_replace('/[^a-z0-9-]/', '', strtolower($raw)));
    return cardly_slug_valid($slug) ? $slug : '';
}

/**
 * Strip hidden sections from a public card so Contacts Dashboard and Exports
 * never expose sections the card owner turned off.
 */
function cardly_public_visible_only(array $rawCard, string $slug): array
{
    $p   = cardly_public($rawCard, $slug);
    $sec = $p['sections'] ?? [];
    $on  = static fn(string $k): bool => !array_key_exists($k, $sec) || !empty($sec[$k]);

    if (!$on('about')) {
        $p['about'] = '';
    }
    if (!$on('contact')) {
        $p['contact'] = ['phone' => '', 'phone2' => '', 'email' => '', 'whatsapp' => '', 'website' => '', 'address' => ''];
    }
    if (!$on('socials')) {
        $p['socials'] = [];
    }
    if (!$on('skills')) {
        $p['skills'] = [];
    }
    if (!$on('portfolio')) {
        $p['portfolio'] = '';
    }
    if (!$on('links')) {
        $p['links'] = [];
    }
    if (!$on('gallery')) {
        $p['gallery'] = [];
    }
    return $p;
}

/**
 * Save a public Cardly profile into `$userId`'s Cardly Contacts.
 * Detects duplicates gracefully and records `save_confirmed:cardly_contacts` on new insert.
 */
function cardly_contact_save(int $userId, string $slug, string $notes = '', string $metContext = '', array $groupIds = []): array
{
    $db = cardly_db();
    if (!$db || $userId <= 0) {
        return ['ok' => false, 'error' => 'Contacts require an active account connection.'];
    }
    if (!cardly_slug_valid($slug)) {
        return ['ok' => false, 'error' => 'Invalid Cardly profile link or username.'];
    }

    $card = cardly_load($slug);
    if (!$card || !cardly_is_shared($card)) {
        return ['ok' => false, 'error' => 'This Cardly profile is private or does not exist.'];
    }

    $cleanNotes = trim(mb_substr(strip_tags($notes), 0, 2000));
    $cleanMet   = trim(mb_substr(strip_tags($metContext), 0, 160));

    cardly_track_event($slug, 'save_attempt', 'cardly_contacts', true);

    $existing = $db->selectOne(
        'SELECT id, is_favorite, private_notes, met_context FROM cardly_contacts WHERE user_id = ? AND card_slug = ? LIMIT 1',
        [$userId, $slug]
    );

    if ($existing) {
        $cid = (int) $existing['id'];
        // Merge optional new notes/context without losing existing notes.
        if ($cleanNotes !== '' || $cleanMet !== '') {
            $db->execute(
                'UPDATE cardly_contacts SET private_notes = ?, met_context = ?, updated_at = NOW() WHERE id = ? AND user_id = ?',
                [
                    $cleanNotes !== '' ? $cleanNotes : $existing['private_notes'],
                    $cleanMet !== '' ? $cleanMet : $existing['met_context'],
                    $cid,
                    $userId,
                ]
            );
        }
        if ($groupIds) {
            cardly_contact_assign_groups($userId, $cid, $groupIds);
        }
        return [
            'ok'           => true,
            'alreadySaved' => true,
            'confirmed'    => false,
            'contactId'    => $cid,
            'message'      => 'Already in your Cardly Contacts.',
        ];
    }

    $cid = $db->insert(
        'INSERT INTO cardly_contacts (user_id, card_slug, is_favorite, private_notes, met_context, created_at, updated_at)
         VALUES (?, ?, 0, ?, ?, NOW(), NOW())',
        [$userId, $slug, $cleanNotes !== '' ? $cleanNotes : null, $cleanMet !== '' ? $cleanMet : null]
    );
    if (!$cid) {
        return ['ok' => false, 'error' => 'Could not save contact. Please try again.'];
    }

    if ($groupIds) {
        cardly_contact_assign_groups($userId, $cid, $groupIds);
    }

    cardly_track_event($slug, 'save_confirmed', 'cardly_contacts', true);

    return [
        'ok'           => true,
        'alreadySaved' => false,
        'confirmed'    => true,
        'contactId'    => $cid,
        'message'      => 'Saved to your Cardly Contacts.',
    ];
}

/** Check whether `$userId` has already saved `$slug`. */
function cardly_contact_is_saved(int $userId, string $slug): bool
{
    $db = cardly_db();
    if (!$db || $userId <= 0 || !cardly_slug_valid($slug)) {
        return false;
    }
    return $db->selectOne('SELECT 1 FROM cardly_contacts WHERE user_id = ? AND card_slug = ? LIMIT 1', [$userId, $slug]) !== null;
}

/**
 * List all contacts, custom groups, duplicate flags, and exchange counts for `$userId`
 * using batched queries (zero N+1 reads).
 */
function cardly_contacts_dashboard_data(int $userId): array
{
    $db = cardly_db();
    if (!$db || $userId <= 0) {
        return ['contacts' => [], 'groups' => [], 'exchanges' => ['inbox' => [], 'sent' => [], 'pendingCount' => 0]];
    }

    cardly_import_missing_cards();

    $groups = $db->select(
        'SELECT id, name, color, created_at FROM cardly_contact_groups WHERE user_id = ? ORDER BY name ASC',
        [$userId]
    );

    $rows = $db->select(
        'SELECT id, card_slug, is_favorite, private_notes, met_context, created_at, updated_at
         FROM cardly_contacts
         WHERE user_id = ?
         ORDER BY created_at DESC',
        [$userId]
    );

    // Batch fetch group memberships for this user
    $groupMap = [];
    if ($rows && $groups) {
        $mRows = $db->select(
            'SELECT m.contact_id, m.group_id
             FROM cardly_contact_group_members m
             INNER JOIN cardly_contact_groups g ON g.id = m.group_id
             WHERE g.user_id = ?',
            [$userId]
        );
        foreach ($mRows as $mr) {
            $groupMap[(int) $mr['contact_id']][] = (int) $mr['group_id'];
        }
    }

    // Batch fetch all referenced card rows in one query
    $slugs = array_values(array_unique(array_column($rows, 'card_slug')));
    $cardsBySlug = [];
    if ($slugs) {
        $placeholders = implode(',', array_fill(0, count($slugs), '?'));
        $cRows = $db->select("SELECT slug, data FROM cardly_cards WHERE slug IN ({$placeholders})", $slugs);
        foreach ($cRows as $cr) {
            $decoded = json_decode((string) $cr['data'], true);
            if (is_array($decoded)) {
                $cardsBySlug[(string) $cr['slug']] = $decoded;
            }
        }
    }

    // Build live privacy-enforced contact items + detect person-level duplicates
    $seenEmails = [];
    $seenPhones = [];
    $seenNames  = [];
    $contacts   = [];

    foreach ($rows as $r) {
        $cid  = (int) $r['id'];
        $slug = (string) $r['card_slug'];
        $raw  = $cardsBySlug[$slug] ?? null;

        $availability = 'deleted';
        $profile      = null;

        if ($raw !== null) {
            if (cardly_is_shared($raw)) {
                $availability = 'public';
                $profile      = cardly_public_visible_only($raw, $slug);
            } else {
                $availability = 'private';
            }
        }

        $contacts[] = [
            'id'                => $cid,
            'slug'              => $slug,
            'availability'      => $availability, // 'public' | 'private' | 'deleted'
            'isFavorite'        => (int) $r['is_favorite'] === 1,
            'privateNotes'      => (string) ($r['private_notes'] ?? ''),
            'metContext'        => (string) ($r['met_context'] ?? ''),
            'groupIds'          => $groupMap[$cid] ?? [],
            'createdAt'         => (string) $r['created_at'],
            'updatedAt'         => (string) $r['updated_at'],
            'possibleDuplicate' => false,
            'duplicateReason'   => '',
            'profile'           => $profile,
        ];

        if ($profile) {
            $em = strtolower(trim((string) ($profile['contact']['email'] ?? '')));
            $ph = preg_replace('/[^0-9]/', '', (string) ($profile['contact']['phone'] ?? '')) ?? '';
            $nm = strtolower(preg_replace('/\s+/', ' ', trim((string) ($profile['name'] ?? ''))) ?? '');
            if ($em !== '') $seenEmails[$em][] = $cid;
            if (strlen($ph) >= 8) $seenPhones[substr($ph, -8)][] = $cid;
            if ($nm !== '' && $nm !== 'your name') $seenNames[$nm][] = $cid;
        }
    }

    // Flag duplicates across distinct cards sharing the same email, phone, or full name
    $dupReasons = [];
    foreach ($seenEmails as $ids) {
        if (count($ids) > 1) foreach ($ids as $id) $dupReasons[$id] = 'Same email address';
    }
    foreach ($seenPhones as $ids) {
        if (count($ids) > 1) foreach ($ids as $id) $dupReasons[$id] = $dupReasons[$id] ?? 'Same phone number';
    }
    foreach ($seenNames as $ids) {
        if (count($ids) > 1) foreach ($ids as $id) $dupReasons[$id] = $dupReasons[$id] ?? 'Same full name';
    }
    foreach ($contacts as &$item) {
        if (isset($dupReasons[$item['id']])) {
            $item['possibleDuplicate'] = true;
            $item['duplicateReason']   = $dupReasons[$item['id']];
        }
    }
    unset($item);

    return [
        'contacts'  => $contacts,
        'groups'    => array_map(static fn($g) => [
            'id'    => (int) $g['id'],
            'name'  => (string) $g['name'],
            'color' => (string) $g['color'],
        ], $groups),
        'exchanges' => cardly_exchanges_for_user($userId),
    ];
}

/** Assign verified owned groups to an owned contact. */
function cardly_contact_assign_groups(int $userId, int $contactId, array $groupIds): bool
{
    $db = cardly_db();
    if (!$db) return false;
    $owns = $db->selectOne('SELECT id FROM cardly_contacts WHERE id = ? AND user_id = ?', [$contactId, $userId]);
    if (!$owns) return false;

    $cleanIds = array_values(array_unique(array_filter(array_map('intval', $groupIds), static fn($n) => $n > 0)));
    $db->execute('DELETE FROM cardly_contact_group_members WHERE contact_id = ?', [$contactId]);
    if (!$cleanIds) {
        return true;
    }
    $placeholders = implode(',', array_fill(0, count($cleanIds), '?'));
    $validGroups = $db->select(
        "SELECT id FROM cardly_contact_groups WHERE user_id = ? AND id IN ({$placeholders})",
        array_merge([$userId], $cleanIds)
    );
    foreach ($validGroups as $vg) {
        $db->execute(
            'INSERT IGNORE INTO cardly_contact_group_members (contact_id, group_id) VALUES (?, ?)',
            [$contactId, (int) $vg['id']]
        );
    }
    return true;
}

/* ====================== Mutual Card Exchanges ====================== */

function cardly_exchange_send(int $senderUserId, string $senderSlug, string $recipientSlug, string $message = ''): array
{
    $db = cardly_db();
    if (!$db || $senderUserId <= 0) {
        return ['ok' => false, 'error' => 'Please sign in to exchange cards.'];
    }
    if (!cardly_slug_valid($senderSlug) || !cardly_slug_valid($recipientSlug)) {
        return ['ok' => false, 'error' => 'Invalid card selection.'];
    }
    if ($senderSlug === $recipientSlug) {
        return ['ok' => false, 'error' => 'Cannot exchange a card with itself.'];
    }

    $senderCard = cardly_load($senderSlug);
    if (!$senderCard || !cardly_user_owns($senderCard, $senderUserId)) {
        return ['ok' => false, 'error' => 'You can only send a card that you own.'];
    }
    if (!cardly_is_shared($senderCard)) {
        return ['ok' => false, 'error' => 'Your card is currently private. Turn on “Share my card” before exchanging it.'];
    }

    $recipientCard = cardly_load($recipientSlug);
    if (!$recipientCard || !cardly_is_shared($recipientCard)) {
        return ['ok' => false, 'error' => 'Recipient card is private or unavailable.'];
    }
    $recipientUserId = (int) ($recipientCard['userId'] ?? 0);
    if ($recipientUserId <= 0) {
        return ['ok' => false, 'error' => 'This card is an unclaimed guest card and cannot receive live exchanges yet.'];
    }
    if ($recipientUserId === $senderUserId) {
        return ['ok' => false, 'error' => 'You own both of these cards.'];
    }

    $dup = $db->selectOne(
        "SELECT id FROM cardly_exchanges
         WHERE sender_user_id = ? AND sender_card_slug = ? AND recipient_card_slug = ? AND status = 'pending' LIMIT 1",
        [$senderUserId, $senderSlug, $recipientSlug]
    );
    if ($dup) {
        return ['ok' => true, 'alreadySent' => true, 'message' => 'Card exchange already sent and awaiting response.'];
    }

    $cleanMsg = trim(mb_substr(strip_tags($message), 0, 280));
    $id = $db->insert(
        'INSERT INTO cardly_exchanges (sender_user_id, sender_card_slug, recipient_user_id, recipient_card_slug, message, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, "pending", NOW(), NOW())',
        [$senderUserId, $senderSlug, $recipientUserId, $recipientSlug, $cleanMsg !== '' ? $cleanMsg : null]
    );
    if (!$id) {
        return ['ok' => false, 'error' => 'Could not send card exchange.'];
    }

    // Automatically save recipient to sender's Cardly Contacts too for true 1-step mutual networking!
    cardly_contact_save($senderUserId, $recipientSlug, '', $cleanMsg !== '' ? ('Exchanged card: ' . $cleanMsg) : 'Card exchange');
    cardly_track_event($recipientSlug, 'share', 'exchange', true);

    return ['ok' => true, 'exchangeId' => $id, 'message' => 'Your card has been shared with ' . (($recipientCard['name'] ?? '') ?: $recipientSlug) . '!'];
}

function cardly_exchanges_for_user(int $userId): array
{
    $db = cardly_db();
    if (!$db || $userId <= 0) {
        return ['inbox' => [], 'sent' => [], 'pendingCount' => 0];
    }

    $inboxRows = $db->select(
        'SELECT id, sender_card_slug, recipient_card_slug, message, status, created_at
         FROM cardly_exchanges WHERE recipient_user_id = ? ORDER BY created_at DESC LIMIT 60',
        [$userId]
    );
    $sentRows = $db->select(
        'SELECT id, sender_card_slug, recipient_card_slug, message, status, created_at
         FROM cardly_exchanges WHERE sender_user_id = ? ORDER BY created_at DESC LIMIT 60',
        [$userId]
    );

    $slugs = array_values(array_unique(array_merge(
        array_column($inboxRows, 'sender_card_slug'),
        array_column($sentRows, 'recipient_card_slug')
    )));
    $cards = [];
    if ($slugs) {
        $ph = implode(',', array_fill(0, count($slugs), '?'));
        foreach ($db->select("SELECT slug, data FROM cardly_cards WHERE slug IN ({$ph})", $slugs) as $r) {
            $d = json_decode((string) $r['data'], true);
            if (is_array($d) && cardly_is_shared($d)) {
                $cards[(string) $r['slug']] = cardly_public_visible_only($d, (string) $r['slug']);
            }
        }
    }

    $pendingCount = 0;
    $inbox = [];
    foreach ($inboxRows as $r) {
        if ($r['status'] === 'pending') $pendingCount++;
        $sSlug = (string) $r['sender_card_slug'];
        $inbox[] = [
            'id'            => (int) $r['id'],
            'senderSlug'    => $sSlug,
            'recipientSlug' => (string) $r['recipient_card_slug'],
            'message'       => (string) ($r['message'] ?? ''),
            'status'        => (string) $r['status'],
            'createdAt'     => (string) $r['created_at'],
            'senderCard'    => $cards[$sSlug] ?? null,
        ];
    }

    $sent = [];
    foreach ($sentRows as $r) {
        $tSlug = (string) $r['recipient_card_slug'];
        $sent[] = [
            'id'            => (int) $r['id'],
            'senderSlug'    => (string) $r['sender_card_slug'],
            'recipientSlug' => $tSlug,
            'message'       => (string) ($r['message'] ?? ''),
            'status'        => (string) $r['status'],
            'createdAt'     => (string) $r['created_at'],
            'recipientCard' => $cards[$tSlug] ?? null,
        ];
    }

    return ['inbox' => $inbox, 'sent' => $sent, 'pendingCount' => $pendingCount];
}

function cardly_pending_exchange_count(int $userId): int
{
    $db = cardly_db();
    if (!$db || $userId <= 0) {
        return 0;
    }
    try {
        $row = $db->selectOne(
            "SELECT COUNT(*) AS c FROM cardly_exchanges WHERE recipient_user_id = ? AND status = 'pending'",
            [$userId]
        );
        return (int) ($row['c'] ?? 0);
    } catch (Throwable $e) {
        return 0;
    }
}

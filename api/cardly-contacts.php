<?php
/**
 * Cardly 2.0 — Authenticated Contacts Dashboard & Card Exchange API.
 *
 * Every endpoint enforces session authentication, CSRF verification, rate
 * limiting, and strict `user_id` row ownership.
 *
 * @package Toolzy\Cardly
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/cardly_contacts.php';

header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Robots-Tag: noindex, nofollow');

$user = cardly_current_user();
if (!$user) {
    json_error('Please sign in to access Cardly Contacts.', 401);
}
$uid = (int) $user['id'];
$db  = cardly_db();
if (!$db) {
    json_error('Database unavailable.', 503);
}

$action = (string) ($_GET['action'] ?? $_POST['action'] ?? '');

/* ------------------------------------------- GET: Export Contacts (VCF/CSV) */
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'export') {
    if (!csrf_verify($_GET['csrf_token'] ?? null)) {
        json_error('Invalid session token. Please refresh and try again.', 403);
    }
    if (!rate_limit_ip('cardly_contacts_export', 20, 600)) {
        json_error('Too many exports. Please wait a moment.', 429);
    }
    $format = strtolower((string) ($_GET['format'] ?? 'vcf'));
    $data   = cardly_contacts_dashboard_data($uid);
    $items  = $data['contacts'] ?? [];

    if ($format === 'csv') {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="cardly-contacts-' . gmdate('Y-m-d') . '.csv"');
        $out = fopen('php://output', 'wb');
        fputcsv($out, ['Name', 'Designation', 'Company', 'Email', 'Phone', 'Secondary Phone', 'Website', 'Cardly URL', 'Favorite', 'Where We Met', 'Private Notes', 'Saved At']);
        foreach ($items as $it) {
            // Respect live privacy: private or deleted cards never export profile details!
            $p = $it['availability'] === 'public' ? ($it['profile'] ?? null) : null;
            fputcsv($out, [
                $p ? ($p['name'] ?? '') : ('[' . ucfirst($it['availability']) . ' Card: ' . $it['slug'] . ']'),
                $p ? ($p['designation'] ?? '') : '',
                $p ? ($p['company'] ?? '') : '',
                $p ? ($p['contact']['email'] ?? '') : '',
                $p ? ($p['contact']['phone'] ?? '') : '',
                $p ? ($p['contact']['phone2'] ?? '') : '',
                $p ? ($p['contact']['website'] ?? '') : '',
                cardly_link($it['slug']),
                $it['isFavorite'] ? 'Yes' : 'No',
                $it['metContext'] ?? '',
                $it['privateNotes'] ?? '',
                $it['createdAt'] ?? '',
            ]);
        }
        fclose($out);
        exit;
    }

    // Default: Multi-contact VCF 3.0 bundle (only currently shared public cards)
    header('Content-Type: text/vcard; charset=utf-8');
    header('Content-Disposition: attachment; filename="cardly-contacts-' . gmdate('Y-m-d') . '.vcf"');
    $vcards = [];
    foreach ($items as $it) {
        if ($it['availability'] !== 'public') {
            continue;
        }
        $raw = cardly_load($it['slug']);
        if (!$raw || !cardly_is_shared($raw)) {
            continue;
        }
        $raw['slug'] = $it['slug'];
        if (!empty($it['privateNotes'])) {
            $raw['about'] = trim(($raw['about'] ?? '') . "\n\nPrivate note: " . $it['privateNotes']);
            $raw['sections']['about'] = true;
        }
        $vcards[] = cardly_vcf($raw);
    }
    echo implode("\r\n", $vcards);
    exit;
}

/* --------------------------------------------------- POST: Mutating Actions */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed.', 405);
}
if (!csrf_verify($_POST['csrf_token'] ?? null)) {
    json_error('Session expired. Please refresh and try again.', 403);
}
if (!rate_limit('cardly_contacts_api', 180, 600) || !rate_limit_ip('cardly_contacts_api', 240, 600)) {
    json_error('Too many requests. Please slow down.', 429);
}

if ($action === 'list') {
    json_response(['ok' => true] + cardly_contacts_dashboard_data($uid));
}

if ($action === 'save') {
    $slug = cardly_parse_slug_input((string) ($_POST['slug'] ?? ''));
    if ($slug === '') {
        json_error('Please enter a valid Cardly link or username.');
    }
    $notes = (string) ($_POST['notes'] ?? '');
    $met   = (string) ($_POST['metContext'] ?? '');
    $gids  = json_decode((string) ($_POST['groupIds'] ?? '[]'), true);
    $res   = cardly_contact_save($uid, $slug, $notes, $met, is_array($gids) ? $gids : []);
    json_response($res, $res['ok'] ? 200 : 400);
}

if ($action === 'toggle_favorite') {
    $id  = (int) ($_POST['id'] ?? 0);
    $row = $db->selectOne('SELECT id, is_favorite FROM cardly_contacts WHERE id = ? AND user_id = ?', [$id, $uid]);
    if (!$row) {
        json_error('Contact not found.', 404);
    }
    $next = (int) $row['is_favorite'] === 1 ? 0 : 1;
    $db->execute('UPDATE cardly_contacts SET is_favorite = ?, updated_at = NOW() WHERE id = ? AND user_id = ?', [$next, $id, $uid]);
    json_response(['ok' => true, 'isFavorite' => $next === 1]);
}

if ($action === 'update_notes') {
    $id  = (int) ($_POST['id'] ?? 0);
    $row = $db->selectOne('SELECT id FROM cardly_contacts WHERE id = ? AND user_id = ?', [$id, $uid]);
    if (!$row) {
        json_error('Contact not found.', 404);
    }
    $notes = trim(mb_substr(strip_tags((string) ($_POST['privateNotes'] ?? '')), 0, 2000));
    $met   = trim(mb_substr(strip_tags((string) ($_POST['metContext'] ?? '')), 0, 160));
    $db->execute(
        'UPDATE cardly_contacts SET private_notes = ?, met_context = ?, updated_at = NOW() WHERE id = ? AND user_id = ?',
        [$notes !== '' ? $notes : null, $met !== '' ? $met : null, $id, $uid]
    );
    if (isset($_POST['groupIds'])) {
        $gids = json_decode((string) $_POST['groupIds'], true);
        if (is_array($gids)) {
            cardly_contact_assign_groups($uid, $id, $gids);
        }
    }
    json_response(['ok' => true]);
}

if ($action === 'delete') {
    $ids = [];
    if (!empty($_POST['ids'])) {
        $parsed = json_decode((string) $_POST['ids'], true);
        if (is_array($parsed)) $ids = array_values(array_filter(array_map('intval', $parsed), static fn($n) => $n > 0));
    } elseif (!empty($_POST['id'])) {
        $ids = [(int) $_POST['id']];
    }
    if (!$ids) {
        json_error('No contact selected.');
    }
    $ph = implode(',', array_fill(0, count($ids), '?'));
    // Clean group memberships strictly for contacts owned by $uid
    $owned = $db->select("SELECT id FROM cardly_contacts WHERE user_id = ? AND id IN ({$ph})", array_merge([$uid], $ids));
    $ownedIds = array_map(static fn($r) => (int) $r['id'], $owned);
    if ($ownedIds) {
        $oph = implode(',', array_fill(0, count($ownedIds), '?'));
        $db->execute("DELETE FROM cardly_contact_group_members WHERE contact_id IN ({$oph})", $ownedIds);
        $db->execute("DELETE FROM cardly_contacts WHERE user_id = ? AND id IN ({$oph})", array_merge([$uid], $ownedIds));
    }
    json_response(['ok' => true, 'deleted' => count($ownedIds)]);
}

if ($action === 'merge_duplicate') {
    $keepId = (int) ($_POST['keepId'] ?? 0);
    $dropId = (int) ($_POST['dropId'] ?? 0);
    if ($keepId <= 0 || $dropId <= 0 || $keepId === $dropId) {
        json_error('Invalid duplicate selection.');
    }
    $keep = $db->selectOne('SELECT * FROM cardly_contacts WHERE id = ? AND user_id = ?', [$keepId, $uid]);
    $drop = $db->selectOne('SELECT * FROM cardly_contacts WHERE id = ? AND user_id = ?', [$dropId, $uid]);
    if (!$keep || !$drop) {
        json_error('Contacts not found.', 404);
    }
    $mergedNotes = trim(implode("\n", array_filter([
        trim((string) ($keep['private_notes'] ?? '')),
        trim((string) ($drop['private_notes'] ?? '')),
    ])));
    $fav = ((int) $keep['is_favorite'] === 1 || (int) $drop['is_favorite'] === 1) ? 1 : 0;
    $db->execute(
        'UPDATE cardly_contacts SET is_favorite = ?, private_notes = ?, updated_at = NOW() WHERE id = ? AND user_id = ?',
        [$fav, $mergedNotes !== '' ? mb_substr($mergedNotes, 0, 2000) : null, $keepId, $uid]
    );
    // Transfer group memberships
    $dropGroups = $db->select('SELECT group_id FROM cardly_contact_group_members WHERE contact_id = ?', [$dropId]);
    foreach ($dropGroups as $dg) {
        $db->execute('INSERT IGNORE INTO cardly_contact_group_members (contact_id, group_id) VALUES (?, ?)', [$keepId, (int) $dg['group_id']]);
    }
    $db->execute('DELETE FROM cardly_contact_group_members WHERE contact_id = ?', [$dropId]);
    $db->execute('DELETE FROM cardly_contacts WHERE id = ? AND user_id = ?', [$dropId, $uid]);
    json_response(['ok' => true]);
}

/* ----------------------------------------------------------- Custom Groups */
if ($action === 'create_group') {
    $name  = trim(mb_substr(strip_tags((string) ($_POST['name'] ?? '')), 0, 50));
    $color = cardly_clean_hex((string) ($_POST['color'] ?? ''), '#2563eb');
    if ($name === '') {
        json_error('Please enter a group name.');
    }
    $dup = $db->selectOne('SELECT id FROM cardly_contact_groups WHERE user_id = ? AND LOWER(name) = LOWER(?)', [$uid, $name]);
    if ($dup) {
        json_error('A group with that name already exists.');
    }
    $gid = $db->insert(
        'INSERT INTO cardly_contact_groups (user_id, name, color, created_at) VALUES (?, ?, ?, NOW())',
        [$uid, $name, $color]
    );
    json_response(['ok' => true, 'group' => ['id' => $gid, 'name' => $name, 'color' => $color]]);
}

if ($action === 'delete_group') {
    $gid = (int) ($_POST['groupId'] ?? 0);
    $grp = $db->selectOne('SELECT id FROM cardly_contact_groups WHERE id = ? AND user_id = ?', [$gid, $uid]);
    if (!$grp) {
        json_error('Group not found.', 404);
    }
    $db->execute('DELETE FROM cardly_contact_group_members WHERE group_id = ?', [$gid]);
    $db->execute('DELETE FROM cardly_contact_groups WHERE id = ? AND user_id = ?', [$gid, $uid]);
    json_response(['ok' => true]);
}

/* ----------------------------------------------------- Mutual Card Exchange */
if ($action === 'exchange_send') {
    $senderSlug    = cardly_parse_slug_input((string) ($_POST['senderSlug'] ?? ''));
    $recipientSlug = cardly_parse_slug_input((string) ($_POST['recipientSlug'] ?? ''));
    $message       = (string) ($_POST['message'] ?? '');
    $res = cardly_exchange_send($uid, $senderSlug, $recipientSlug, $message);
    json_response($res, $res['ok'] ? 200 : 400);
}

if ($action === 'exchange_respond') {
    $exId     = (int) ($_POST['exchangeId'] ?? 0);
    $decision = (string) ($_POST['decision'] ?? '');
    if (!in_array($decision, ['accepted', 'declined'], true)) {
        json_error('Invalid decision.');
    }
    $ex = $db->selectOne(
        'SELECT * FROM cardly_exchanges WHERE id = ? AND recipient_user_id = ? LIMIT 1',
        [$exId, $uid]
    );
    if (!$ex) {
        json_error('Exchange request not found.', 404);
    }
    $db->execute(
        'UPDATE cardly_exchanges SET status = ?, updated_at = NOW() WHERE id = ? AND recipient_user_id = ?',
        [$decision, $exId, $uid]
    );
    if ($decision === 'accepted') {
        $note = trim((string) ($ex['message'] ?? ''));
        cardly_contact_save($uid, (string) $ex['sender_card_slug'], '', $note !== '' ? ('Card exchange: ' . $note) : 'Mutual card exchange');
    }
    json_response(['ok' => true, 'status' => $decision]);
}

json_error('Unknown action.', 400);

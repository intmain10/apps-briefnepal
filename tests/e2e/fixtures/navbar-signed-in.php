<?php
/**
 * DEV ONLY — renders the real Cardly page header (navbar.php + real CSS) in its
 * worst case: accounts on, signed in, with a pending-exchange badge. Account
 * functions are stubbed so no database is needed.
 */
declare(strict_types=1);

function cardly_accounts_enabled(): bool { return true; }
function cardly_current_user(): ?array { return ['id' => 1, 'name' => 'Audit Test', 'email' => 'audit@example.com']; }
function cardly_pending_exchange_count(int $userId): int { return 3; }

$root = dirname(__DIR__, 3);
require_once $root . '/config.php';
require_once $root . '/includes/functions.php';

$page = ['title' => 'Navbar fixture · Cardly', 'is_cardly' => true, 'noindex' => true];
require $root . '/includes/header.php';
echo '<p style="padding:20px">Navbar fixture</p>';
require $root . '/includes/footer.php';

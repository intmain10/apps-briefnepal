<?php
/**
 * Admin — show one payment screenshot. The file path comes only from the
 * request's database row, never from the query string.
 * @package Toolzy\Admin
 */
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
require_admin();
require_once __DIR__ . '/../includes/cardly_billing.php';

$id = (int) ($_GET['id'] ?? 0);
$row = $id > 0 ? cardly_billing_row('SELECT proof_path FROM cardly_payment_requests WHERE id = ?', [$id]) : null;
$name = $row ? basename((string) $row['proof_path']) : '';
$path = $name !== '' ? cardly_proofs_dir() . '/' . $name : '';
$info = ($path !== '' && is_file($path)) ? @getimagesize($path) : false;
$mime = $info ? (string) ($info['mime'] ?? '') : '';

if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not found';
    exit;
}

header('Content-Type: ' . $mime);
header('Content-Length: ' . (string) filesize($path));
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, no-store');
header('Content-Security-Policy: default-src \'none\'');
readfile($path);

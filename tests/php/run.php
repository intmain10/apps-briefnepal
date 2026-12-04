<?php
/**
 * DEV ONLY — tiny PHP test runner. Each tests/php/*_test.php returns
 * an array of `name => callable`; a callable throws on failure.
 *   php tests/php/run.php
 */
declare(strict_types=1);

$_SERVER['HTTP_HOST'] = $_SERVER['HTTP_HOST'] ?? 'cardly.briefnepal.com';
$root = dirname(__DIR__, 2);
require_once $root . '/config.php';
require_once $root . '/includes/functions.php';

function assert_same(mixed $expected, mixed $actual, string $msg = ''): void
{
    if ($expected !== $actual) {
        throw new RuntimeException(($msg ? "$msg: " : '') . 'expected ' . var_export($expected, true) . ', got ' . var_export($actual, true));
    }
}

$failed = 0;
$passed = 0;
foreach (glob(__DIR__ . '/*_test.php') as $file) {
    $tests = require $file;
    foreach ($tests as $name => $fn) {
        try {
            $fn();
            $passed++;
            echo "  ok   $name\n";
        } catch (Throwable $e) {
            $failed++;
            echo "  FAIL $name — " . $e->getMessage() . "\n";
        }
    }
}
echo "\n$passed passed, $failed failed\n";
exit($failed > 0 ? 1 : 0);

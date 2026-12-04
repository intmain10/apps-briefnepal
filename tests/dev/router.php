<?php
/**
 * DEV ONLY — router for `php -S` that mirrors the Cardly-domain rules in
 * .htaccess (lines ~29–67), so the Cardly pages run locally in file-fallback
 * mode (no MySQL). Never deployed (tests/** is excluded in deploy.yml).
 *
 *   php -S 127.0.0.1:8099 -t . tests/dev/router.php   (from the repo root)
 */
declare(strict_types=1);

$_SERVER['HTTP_HOST'] = 'cardly.briefnepal.com';
$_SERVER['HTTPS'] = 'on'; // match production so absolute URLs are https (tests route them locally)
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$root = dirname(__DIR__, 2);

// Real files (CSS, JS, images, fixtures, api/*.php) are served as-is.
if ($path !== '/' && is_file($root . $path)) {
    if (str_ends_with($path, '.php')) {
        chdir(dirname($root . $path));
        require $root . $path;
        return true;
    }
    return false;
}

$routes = [
    '#^/$#'                                                         => ['cardly.php', []],
    '#^/about/?$#'                                                  => ['cardly-about.php', []],
    '#^/blog/?$#'                                                   => ['cardly-blog.php', []],
    '#^/blog/([a-z0-9-]+)/?$#'                                      => ['cardly-blog.php', ['slug']],
    '#^/new/?$#'                                                    => ['cardly-edit.php', []],
    '#^/(login|signup|logout|dashboard|verify|forgot|reset|resend|google)/?$#' => ['cardly-account.php', ['do']],
    '#^/contacts/?$#'                                               => ['cardly-contacts.php', []],
    '#^/upgrade/?$#'                                                => ['cardly-upgrade.php', []],
    '#^/([a-z0-9-]{1,40})/edit/?$#'                                 => ['cardly-edit.php', ['slug']],
    '#^/([a-z0-9-]{1,40})/contact/?$#'                              => ['cardly-contact.php', ['slug']],
    '#^/(discover|people|directory|explore)/?$#'                    => ['cardly-discover.php', []],
    '#^/([a-z0-9-]{1,40})/?$#'                                      => ['cardly-view.php', ['slug']],
];

foreach ($routes as $re => [$file, $params]) {
    if (preg_match($re, $path, $m)) {
        foreach ($params as $i => $name) {
            $_GET[$name] = $m[$i + 1];
        }
        $_SERVER['SCRIPT_NAME'] = '/' . $file;
        chdir($root);
        require $root . '/' . $file;
        return true;
    }
}

http_response_code(404);
require $root . '/404.php';
return true;

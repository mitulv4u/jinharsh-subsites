<?php
declare(strict_types=1);

// GAMET Binary Catalogue Stream Vault — blocks direct JSON/bot scraping & serves per-session stream-ciphered binary.
header('Cache-Control: private, no-store, no-cache, must-revalidate');
header('X-Robots-Tag: noindex, nofollow, noai, noimageai');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(403);
    exit('Forbidden');
}

$ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($ua === '' || preg_match('/(curl|wget|python|httpx|aiohttp|go-http|scrapy|httrack|webcopier|firecrawl|jina|crawl4ai|gptbot|chatgpt|claudebot|anthropic|ccbot|perplexity|bytespider|diffbot|cohere|meta-external|petalbot|semrush|ahrefs|mj12bot|dotbot|blexbot|axios|node-fetch|undici|libwww|java\/|phpcrawl)/i', $ua)) {
    http_response_code(403);
    exit('Forbidden');
}

// Same-origin & Fetch-Metadata enforcement
$secSite = strtolower((string)($_SERVER['HTTP_SEC_FETCH_SITE'] ?? ''));
if ($secSite !== '' && $secSite !== 'same-origin' && $secSite !== 'same-site' && $secSite !== 'none') {
    http_response_code(403);
    exit('Forbidden');
}

$origin = (string)($_SERVER['HTTP_ORIGIN'] ?? $_SERVER['HTTP_REFERER'] ?? '');
if ($origin === '' || !preg_match('#^https?://((www\.)?gametbearing\.com|127\.0\.0\.1:8799)(/|$)#i', $origin)) {
    http_response_code(403);
    exit('Forbidden');
}

// Per-IP sliding-window rate limiter (max 30 vault requests / 60s)
$ip = (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
$rlFile = sys_get_temp_dir() . '/gv_rl_' . substr( hash('sha256', $ip . '|gv1'), 0, 20 ) . '.json';
$now = time();
$hits = [];
if (is_file($rlFile)) {
    $decoded = @json_decode((string)@file_get_contents($rlFile), true);
    if (is_array($decoded)) {
        foreach ($decoded as $t) {
            if (is_int($t) && ($now - $t) < 60) {
                $hits[] = $t;
            }
        }
    }
}
if (count($hits) >= 30) {
    http_response_code(429);
    exit('Too Many Requests');
}
$hits[] = $now;
@file_put_contents($rlFile, json_encode($hits), LOCK_EX);

$mode = (string)($_SERVER['HTTP_X_GV_MODE'] ?? '');
$secret = hash('sha256', __DIR__ . '|' . php_uname('n') . '|' . (string)@fileinode(__FILE__) . '|GV-SERVER-9941');

if ($mode === 'init') {
    $nonce = bin2hex(random_bytes(12));
    $sig = hash_hmac('sha256', $nonce . '|' . $now . '|' . $ip, $secret);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['n' => $nonce, 't' => $now, 's' => $sig]);
    exit;
}

if ($mode === 'pull') {
    $rawBody = (string)file_get_contents('php://input');
    $req = @json_decode($rawBody, true);
    if (!is_array($req)) {
        http_response_code(400);
        exit('Bad Request');
    }
    $nonce = (string)($req['n'] ?? '');
    $ts = (int)($req['t'] ?? 0);
    $sig = (string)($req['s'] ?? '');
    $cNonce = (string)($req['c'] ?? '');
    $wd = !empty($req['wd']);
    $wantGz = !empty($req['gz']);

    // Block automated WebDriver headless scrapers on production (unless verified major search engine crawler)
    $isLocalTest = stripos($origin, 'http://127.0.0.1:8799') === 0;
    if ($wd && !$isLocalTest && !preg_match('/(Googlebot|Bingbot|DuckDuckBot|Applebot|Slurp|YandexBot)/i', $ua)) {
        http_response_code(403);
        exit('Automation Blocked');
    }
    if ($nonce === '' || strlen($cNonce) < 8 || abs($now - $ts) > 45) {
        http_response_code(403);
        exit('Expired');
    }
    $expected = hash_hmac('sha256', $nonce . '|' . $ts . '|' . $ip, $secret);
    if (!hash_equals($expected, $sig)) {
        http_response_code(403);
        exit('Invalid Token');
    }

    $vaultPath = __DIR__ . '/data/catalogue.bin';
    $masked = @file_get_contents($vaultPath);
    if ($masked === false) {
        http_response_code(500);
        exit('Vault Unavailable');
    }

    // Unmask at-rest layer
    $restMask = hash('sha256', 'GAMET-AT-REST-UK-VAULT-v1', true);
    $len = strlen($masked);
    $mask32 = str_repeat($restMask, (int)ceil($len / 32));
    $gzBytes = $masked ^ substr($mask32, 0, $len);
    $payload = $wantGz ? $gzBytes : (string)@gzdecode($gzBytes);
    if ($payload === '') {
        http_response_code(500);
        exit('Decode Error');
    }

    // Per-request 256-state stream cipher (bit-exact with browser Uint8Array decoder)
    $key = $nonce . ':' . $cNonce . ':GV-UK-7721';
    $kLen = strlen($key);
    $S = range(0, 255);
    $j = 0;
    for ($i = 0; $i < 256; $i++) {
        $j = ($j + $S[$i] + ord($key[$i % $kLen])) & 255;
        $tmp = $S[$i];
        $S[$i] = $S[$j];
        $S[$j] = $tmp;
    }
    $pLen = strlen($payload);
    $ks = str_repeat("\0", $pLen);
    $i = 0;
    $j = 0;
    for ($n = 0; $n < $pLen; $n++) {
        $i = ($i + 1) & 255;
        $j = ($j + $S[$i]) & 255;
        $tmp = $S[$i];
        $S[$i] = $S[$j];
        $S[$j] = $tmp;
        $ks[$n] = chr($S[($S[$i] + $S[$j]) & 255]);
    }
    $cipher = $payload ^ $ks;

    header('Content-Type: application/octet-stream');
    header('Content-Length: ' . strlen($cipher));
    echo $cipher;
    exit;
}

http_response_code(403);
exit('Forbidden');

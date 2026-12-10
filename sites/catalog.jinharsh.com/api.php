<?php
declare(strict_types=1);

date_default_timezone_set('Asia/Kolkata');

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const GOOGLE_CLIENT_ID = '232694715908-2575cktv96o2l83tsi5oo4u3cs5g0anc.apps.googleusercontent.com';
const ALLOWED_DOMAIN   = 'jinharsh.com';
const ADMIN_EMAILS     = ['mitul.vasa@jinharsh.com', 'content@jinharsh.com', 'content@jinhars.com'];

$BASE_DIR = __DIR__;
$PDF_DIR  = $BASE_DIR . '/pdfs';
if (!is_dir($PDF_DIR))  @mkdir($PDF_DIR, 0755, true);

// Where the hub keeps its own records (settings and the sign-in key, visits, queries, the uploaded-catalogue list).
// hub/data is the place, but the website may not be allowed to create a folder inside hub/ (the deploy owns hub/):
// then nothing was saved, a new sign-in key was made on every request and every sign-in was refused. So: a place that
// already holds the records is kept (they never move); otherwise the first of these the website can write to is used.
// Each gets the same "no public access" lock below. Deploys never touch data/ or pdfs/, and hub-data sits outside hub/.
function hub_data_dir(string $base, string $pdfDir): string {
    $places = [$base . '/data', dirname($base) . '/hub-data', $pdfDir . '/_data'];
    foreach ($places as $dir) {
        if (@is_file($dir . '/config.json') && @is_writable($dir)) return $dir;
    }
    foreach ($places as $dir) {
        if (!@is_dir($dir)) @mkdir($dir, 0755, true);
        if (@is_dir($dir) && @is_writable($dir)) return $dir;
    }
    return $places[0];
}
$DATA_DIR = hub_data_dir($BASE_DIR, $PDF_DIR);

$htaccessPath = $DATA_DIR . '/.htaccess';
if (!file_exists($htaccessPath)) {
    @file_put_contents($htaccessPath, "Order allow,deny\nDeny from all\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n");
}

$CONFIG_FILE  = $DATA_DIR . '/config.json';
$EVENTS_FILE  = $DATA_DIR . '/events.jsonl';
$INQUIRY_FILE = $DATA_DIR . '/inquiries.jsonl';
$CUSTOM_CATS  = $DATA_DIR . '/custom-catalogs.json';
$GEO_CACHE    = $DATA_DIR . '/geo-cache.json';

function load_config(string $path): array {
    $defaults = [
        'exhibition_name' => 'Jinharsh Industrial Exhibition 2026',
        'start_date'      => date('Y-m-d'),
        'end_date'        => date('Y-m-d', strtotime('+3 days')),
        'hmac_secret'     => bin2hex(random_bytes(24)),
    ];
    if (!file_exists($path)) {
        @file_put_contents($path, json_encode($defaults, JSON_PRETTY_PRINT));
        return $defaults;
    }
    $decoded = json_decode((string)@file_get_contents($path), true);
    $merged = is_array($decoded) ? array_merge($defaults, $decoded) : $defaults;
    if (empty($decoded['hmac_secret'])) {
        @file_put_contents($path, json_encode($merged, JSON_PRETTY_PRINT), LOCK_EX);
    }
    return $merged;
}

function sign_session(array $payload, string $secret): string {
    $b64 = rtrim(strtr(base64_encode(json_encode($payload)), '+/', '-_'), '=');
    $sig = hash_hmac('sha256', $b64, $secret);
    return $b64 . '.' . $sig;
}

function verify_session(string $token, string $secret): ?array {
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) return null;
    [$b64, $sig] = $parts;
    $expected = hash_hmac('sha256', $b64, $secret);
    if (!hash_equals($expected, $sig)) return null;
    $json = base64_decode(strtr($b64, '-_', '+/'));
    $data = json_decode((string)$json, true);
    if (!is_array($data) || ($data['exp'] ?? 0) < time()) return null;
    return $data;
}

function get_client_ip(): string {
    foreach ([$_SERVER['HTTP_CF_CONNECTING_IP'] ?? '', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '', $_SERVER['REMOTE_ADDR'] ?? ''] as $raw) {
        if (!$raw) continue;
        $first = trim(explode(',', $raw)[0]);
        if (filter_var($first, FILTER_VALIDATE_IP)) return $first;
    }
    return '0.0.0.0';
}

function lookup_geo(string $ip, string $cacheFile): array {
    if ($ip === '0.0.0.0' || !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
        return ['city' => 'Local/Private', 'region' => '', 'country' => '', 'isp' => ''];
    }
    $cache = file_exists($cacheFile) ? (json_decode((string)@file_get_contents($cacheFile), true) ?: []) : [];
    if (isset($cache[$ip]) && is_array($cache[$ip])) return $cache[$ip];

    $ctx = stream_context_create(['http' => ['timeout' => 2]]);
    $resp = @file_get_contents("http://ip-api.com/json/{$ip}?fields=status,country,regionName,city,isp", false, $ctx);
    $geo = ['city' => 'Unknown', 'region' => '', 'country' => '', 'isp' => ''];
    if ($resp) {
        $data = json_decode($resp, true);
        if (is_array($data) && ($data['status'] ?? '') === 'success') {
            $geo = [
                'city'    => (string)($data['city'] ?? ''),
                'region'  => (string)($data['regionName'] ?? ''),
                'country' => (string)($data['country'] ?? ''),
                'isp'     => (string)($data['isp'] ?? ''),
            ];
            if (count($cache) > 5000) $cache = array_slice($cache, -2500, null, true);
            $cache[$ip] = $geo;
            @file_put_contents($cacheFile, json_encode($cache), LOCK_EX);
        }
    }
    return $geo;
}

function get_exhibition_phase(array $config): string {
    $today = date('Y-m-d');
    if ($today < ($config['start_date'] ?? $today)) return 'pre_exhibition';
    if ($today > ($config['end_date'] ?? $today)) return 'post_exhibition';
    return 'during_exhibition';
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    $decoded = $raw ? json_decode($raw, true) : [];
    return is_array($decoded) ? $decoded : [];
}

function append_jsonl(string $file, array $record): void {
    @file_put_contents($file, json_encode($record, JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);
}

function read_jsonl(string $file, int $limit = 1000): array {
    if (!file_exists($file)) return [];
    $lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) return [];
    $lines = array_reverse($lines);
    if ($limit > 0) $lines = array_slice($lines, 0, $limit);
    $out = [];
    foreach ($lines as $line) {
        $item = json_decode($line, true);
        if (is_array($item)) $out[] = $item;
    }
    return $out;
}

// goes through a locked .jsonl file one line at a time: the lines $drop() returns something for are left out (and given
// back), the rest go into a temporary copy that put_back_jsonl() writes over the file. Light on memory however big it is.
function split_jsonl($fh, callable $drop): array {
    $keep = fopen('php://temp/maxmemory:2097152', 'w+');
    $dropped = [];
    if (!$keep) return [null, []];
    rewind($fh);
    while (($line = fgets($fh)) !== false) {
        $t = rtrim($line, "\r\n");
        if (trim($t) === '') continue;
        $item = $drop($t);
        if ($item !== null) { $dropped[] = $item; continue; }
        fwrite($keep, $t . "\n");
    }
    return [$keep, $dropped];
}
function put_back_jsonl($fh, $keep): void {
    ftruncate($fh, 0);
    rewind($fh);
    rewind($keep);
    stream_copy_to_stream($keep, $fh);
    fflush($fh);
}

// ---------- for the Dashboard tab (action=dashboard) ----------
// a date "2026-11-30" as a day number (days since 1 Jan 1970), the same in every time zone
function dash_day(string $d): int {
    static $memo = [];
    if (!isset($memo[$d])) $memo[$d] = (int)floor(gmmktime(12, 0, 0, (int)substr($d, 5, 2), (int)substr($d, 8, 2), (int)substr($d, 0, 4)) / 86400);
    return $memo[$d];
}
function dash_is_day($s): bool {
    return is_string($s) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) === 1 && checkdate((int)substr($s, 5, 2), (int)substr($s, 8, 2), (int)substr($s, 0, 4));
}
// the date of the first record in a .jsonl file (records are added in time order), or ''
function dash_first_date(string $file): string {
    $fh = @fopen($file, 'r');
    if (!$fh) return '';
    $out = '';
    while (($line = fgets($fh)) !== false) {
        $j = json_decode($line, true);
        if (is_array($j) && preg_match('/^\d{4}-\d{2}-\d{2}/', (string)($j['timestamp_ist'] ?? ''), $m)) { $out = $m[0]; break; }
    }
    fclose($fh);
    return $out;
}
// a small number for a name: a name seen for the first time gets the next number, and its details go into $list
function dash_ix(array &$map, array &$list, string $key, $item): int {
    if (!isset($map[$key])) { $map[$key] = count($list); $list[] = $item; }
    return $map[$key];
}

function require_auth(array $config, string $minRole = 'uploader'): array {
    $token = $_SERVER['HTTP_X_TEAM_TOKEN'] ?? $_GET['token'] ?? $_POST['token'] ?? '';
    if ($token !== '') {
        $session = verify_session($token, (string)$config['hmac_secret']);
        if ($session) {
            $role = $session['role'] ?? 'uploader';
            if ($minRole === 'admin' && $role !== 'admin') {
                http_response_code(403);
                echo json_encode(['ok' => false, 'error' => 'Only content@jinharsh.com and mitul.vasa@jinharsh.com have permission to remove or change settings.']);
                exit;
            }
            return $session;
        }
    }

    // (team members sign in with their @jinharsh.com Google account only; the old shared passcode is no longer accepted)
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'Authentication required']);
    exit;
}

function load_custom_catalogs(string $file): array {
    if (!file_exists($file)) return [];
    $data = json_decode((string)@file_get_contents($file), true);
    return is_array($data) ? $data : [];
}

// The team's list of uploads is read, changed and written back. With many uploads side by side (Upload many at once) two
// could do that at the same moment and one entry would be lost, so this happens one at a time (a lock file next to the
// list). $change gets the list and returns [the new list, or null for no change; the answer], and the answer is returned.
function change_custom_catalogs(string $file, callable $change) {
    $lock = @fopen($file . '.lock', 'c');
    if ($lock) @flock($lock, LOCK_EX);
    try {
        [$list, $answer] = $change(load_custom_catalogs($file));
        if (is_array($list)) @file_put_contents($file, json_encode(array_values($list), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), LOCK_EX);
        return $answer;
    } finally {
        if ($lock) { @flock($lock, LOCK_UN); @fclose($lock); }
    }
}

// A team upload's cover pictures (page 1, made in the browser when it was uploaded) live next to its PDF, in covers/:
// [folder, public address], from the address of its PDF.
function cover_store(string $pdfUrl, string $base, string $pdfDir): array {
    if (strpos($pdfUrl, '/hub-pdfs/') === 0) return [dirname($base) . '/hub-pdfs/covers', '/hub-pdfs/covers'];
    return [$pdfDir . '/covers', '/hub/pdfs/covers'];
}

// Where uploaded PDFs go: [folder, public address]. hub/pdfs when the website may write there. On this server hub/ (and
// pdfs/ in it) belongs to the deploy account, so the website cannot, and every team upload ended in "Failed to save PDF
// on server": then a public folder next to hub/ (hub-pdfs, like hub-data, which the website could create). Deploys only
// touch hub/, so it is never wiped. An empty index.html keeps its file list private.
function pdf_store(string $base, string $pdfDir): array {
    if (@is_dir($pdfDir) && @is_writable($pdfDir)) return [$pdfDir, '/hub/pdfs'];
    $alt = dirname($base) . '/hub-pdfs';
    if (!@is_dir($alt)) @mkdir($alt, 0755, true);
    if (@is_dir($alt) && @is_writable($alt)) {
        if (!@is_file($alt . '/index.html')) @file_put_contents($alt . '/index.html', '');
        return [$alt, '/hub-pdfs'];
    }
    return [$pdfDir, '/hub/pdfs'];
}

// a PDF that has arrived (in one piece, or put together from pieces) becomes a catalogue: checked, given a free name,
// moved into the PDF folder ($store from pdf_store), added to the team's list. Returns [http code, answer].
// $fields: title, brand, category, badge, description, uploaded_by. (The same steps the one-piece upload always took.)
function publish_pdf(string $tmp, string $origName, int $size, array $fields, array $user, array $store, string $customFile, bool $wasUploaded): array {
    [$pdfDir, $urlBase] = $store;
    $ext  = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    // "%PDF-" starts a PDF, but PDF readers (Acrobat, browsers, PDF.js) find it anywhere in the first 1 KB, and some
    // files have a stray byte or two in front of it (a Timken catalogue had one empty line): those are fine too
    $head = (string)@file_get_contents($tmp, false, null, 0, 1024);
    if ($ext !== 'pdf' || strpos($head, '%PDF-') === false) {
        return [400, ['ok' => false, 'error' => 'Only valid PDF files are supported.']];
    }

    $title       = trim((string)($fields['title'] ?? ''));
    $brand       = trim((string)($fields['brand'] ?? 'Jinharsh'));
    $category    = trim((string)($fields['category'] ?? 'Industrial Catalog'));
    $badge       = trim((string)($fields['badge'] ?? 'New 2026'));
    $description = trim((string)($fields['description'] ?? ''));

    if ($title === '') {
        $title = ucwords(str_replace(['_', '-'], ' ', pathinfo($origName, PATHINFO_FILENAME)));
    }

    $baseSlug = trim((string)preg_replace('/[^a-z0-9]+/', '-', strtolower($title)), '-') ?: ('catalog-' . time());

    // the free name, the move and the new entry happen while no other upload changes the list (change_custom_catalogs)
    return change_custom_catalogs($customFile, function (array $custom) use ($baseSlug, $pdfDir, $urlBase, $tmp, $wasUploaded, $size, $fields, $user, $title, $brand, $category, $badge, $description) {
        $existingIds = array_column($custom, 'id');
        $slug = $baseSlug;
        $i = 2;
        while (in_array($slug, $existingIds, true) || file_exists($pdfDir . '/' . $slug . '.pdf')) {
            $slug = $baseSlug . '-' . $i++;
        }

        $destPath = $pdfDir . '/' . $slug . '.pdf';
        $moved = $wasUploaded ? move_uploaded_file($tmp, $destPath)
                              : (@rename($tmp, $destPath) || (@copy($tmp, $destPath) && @unlink($tmp)));
        if (!$moved) {
            return [null, [500, ['ok' => false, 'error' => 'Failed to save PDF on server.']]];
        }

        $entry = [
            'id'          => $slug,
            'brand'       => $brand ?: 'Jinharsh',
            'category'    => $category ?: 'Industrial Catalog',
            'title'       => $title,
            'description' => $description ?: usual_description($title),
            'pdfUrl'      => "{$urlBase}/{$slug}.pdf",
            'badge'       => $badge ?: 'New 2026',
            'pages'       => format_bytes($size),
            'uploaded_at' => date('Y-m-d H:i:s'),
            'uploaded_by' => trim((string)($fields['uploaded_by'] ?? '')) ?: ($user['email'] ?? 'Team'),
            'is_custom'   => true,
        ];

        $custom[] = $entry;
        return [$custom, [200, ['ok' => true, 'catalog' => $entry]]];
    });
}

// pieces of one upload (upload_part / upload_done) live in <records>/uploads/<id>/
function remove_upload_dir(string $dir): void {
    foreach (glob($dir . '/*') ?: [] as $f) @unlink($f);
    @rmdir($dir);
}
function clean_old_uploads(string $root): void {
    foreach (glob($root . '/*', GLOB_ONLYDIR) ?: [] as $d) {
        if (@filemtime($d) < time() - 86400) remove_upload_dir($d);
    }
}

// the line an upload's page shows under its name when nobody wrote one (the same as team/bulk.js and team.js guessMeta)
function usual_description(string $title): string {
    return $title . '. Read it online or download it; for prices, stock and technical help, ask Jinharsh Industrial Solutions.';
}
// a description the portal wrote on its own before 1.8, with the file's name in it: "Official Groz catalog (QF
// Couplings-full-catalog (1)) with technical specifications, …" or "Official Groz technical catalog & product …"
function made_up_description(string $desc): bool {
    return (bool)preg_match('/^Official .*(catalog \(.*\) with technical specifications, selection charts, and direct inquiry support from|technical catalog & product specifications supplied by) Jinharsh Industrial Solutions\.$/su', $desc);
}

function format_bytes(int $bytes): string {
    if ($bytes >= 1048576) return round($bytes / 1048576, 1) . ' MB PDF';
    if ($bytes >= 1024) return round($bytes / 1024) . ' KB PDF';
    return $bytes . ' B PDF';
}

// how far the team has got with each query: { queryId: { s: 'new'|'contacted'|'done', by, at, a?: 1 archived, ab, aa } } (Team Portal)
function load_query_status(string $dataDir): array {
    $j = json_decode((string)@file_get_contents($dataDir . '/query-status.json'), true);
    return is_array($j) ? $j : [];
}

// who is looking right now (pages say "I am here" with action=ping): { total, cats: { id: n } }, for the Team Portal only
function presence_counts(string $dataDir): array {
    $seen = json_decode((string)@file_get_contents($dataDir . '/presence.json'), true) ?: [];
    $now = time(); $total = 0; $cats = [];
    foreach ($seen as $v) {
        if (!is_array($v) || $now - (int)($v['t'] ?? 0) > 75) continue;
        $total++;
        $c = (string)($v['c'] ?? '');
        if ($c !== '') $cats[$c] = ($cats[$c] ?? 0) + 1;
    }
    return ['total' => $total, 'cats' => (object)$cats];
}

$config = load_config($CONFIG_FILE);
$action = $_GET['action'] ?? $_POST['action'] ?? '';

// visitors sign in to read whole catalogues and download them (visitors.inc.php: its own actions are answered there)
define('HUB_API', true);
require_once __DIR__ . '/visitors.inc.php';
if (visitor_action((string)$action, $config, $DATA_DIR, $BASE_DIR, $PDF_DIR, $CUSTOM_CATS, $CONFIG_FILE)) exit;

switch ($action) {
    case 'catalogs': {
        $base = [];
        $baseFile = $BASE_DIR . '/catalogs.json';
        if (file_exists($baseFile)) {
            $decoded = json_decode((string)@file_get_contents($baseFile), true);
            if (is_array($decoded)) $base = $decoded;
        }
        $custom = load_custom_catalogs($CUSTOM_CATS);
        // while visitors sign in to read (Settings), a team upload's PDF is locked and opens through action=pdf
        $gate = gate_on($config);
        pdf_lock($BASE_DIR, $gate);
        if ($gate) {
            foreach ($custom as $k => $c) {
                if (upload_pdf_path($c, $BASE_DIR, $PDF_DIR) === '') continue;
                $custom[$k]['pdfUrl'] = '/hub/api.php?action=pdf&id=' . rawurlencode((string)$c['id']) . '&f=' . rawurlencode((string)$c['id']) . '.pdf';
            }
        }
        echo json_encode(array_merge(array_reverse($custom), $base), JSON_UNESCAPED_SLASHES);
        break;
    }

    // The picture a catalogue's own page shows first, by its id alone: index.html asks for it straight away, before
    // the list of catalogues and the page's scripts have arrived, so the cover is on screen as soon as the styles are.
    // The same choice the page makes (js/boot.js toDoc): the hub's card picture, else its cover, else a team upload's
    // own cover (page 1, made when it was uploaded). Only pictures in those cover folders, never any other file.
    case 'cover': {
        $id = (string)($_GET['id'] ?? '');
        // s=t: the small version (the card pictures' -t.webp, about a third of the bytes) when there is one; a scanned
        // page shows it first, then swaps in the sharp one (js/view.js)
        $small = ($_GET['s'] ?? '') === 't';
        $file = '';
        $pick = function (string $big) use ($small): string {
            if ($small) { $t = preg_replace('/\.webp$/', '-t.webp', $big); if (is_string($t) && is_file($t)) return $t; }
            return $big;
        };
        if (preg_match('/^[A-Za-z0-9-]{1,120}$/', $id)) {
            $made = json_decode((string)@file_get_contents($BASE_DIR . '/covers/covers.json'), true);
            $m = is_array($made) && is_array($made[$id] ?? null) ? $made[$id] : [];
            $card = $m['card'] ?? null;
            if (is_array($card) && (float)($card[0] ?? 0) > 0 && (float)($card[1] ?? 0) > 0) $file = $pick($BASE_DIR . '/covers/' . $id . '-card.webp');
            elseif (!empty($m['w'])) $file = $pick($BASE_DIR . '/covers/' . $id . '.webp');
            else {
                foreach (load_custom_catalogs($CUSTOM_CATS) as $c) {
                    if ((string)($c['id'] ?? '') !== $id) continue;
                    $path = (string)parse_url((string)($c['cover'] ?? ''), PHP_URL_PATH);
                    if ((int)($c['coverW'] ?? 0) > 0 && (int)($c['coverH'] ?? 0) > 0
                        && preg_match('#^/(hub-pdfs|hub/pdfs)/covers/([A-Za-z0-9._-]+\.webp)$#', $path, $p)) {
                        $file = $pick(($p[1] === 'hub-pdfs' ? dirname($BASE_DIR) . '/hub-pdfs' : $PDF_DIR) . '/covers/' . $p[2]);
                    }
                    break;
                }
            }
        }
        if ($file === '' || !is_file($file)) {
            http_response_code(404);
            header('Content-Type: text/plain; charset=utf-8');
            header('Cache-Control: no-store');
            echo 'No picture';
            break;
        }
        // (checked again on every visit, like the pages: a "not changed" answer is quick, and a new cover shows at once)
        $tag = '"c' . dechex((int)@filemtime($file)) . '-' . dechex((int)@filesize($file)) . '"';
        header('Content-Type: image/webp');
        header('Cache-Control: no-cache');
        header('ETag: ' . $tag);
        if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $tag) { http_response_code(304); break; }
        header('Content-Length: ' . (string)filesize($file));
        readfile($file);
        break;
    }

    case 'track': {
        $body  = read_json_body();
        $ip    = get_client_ip();
        $geo   = lookup_geo($ip, $GEO_CACHE);
        $phase = get_exhibition_phase($config);

        // a visitor who has signed in: who they are comes from their sign-in, not from what the page says
        $member = visitor_from_request($config);
        $mv = $member ? visitor_get($DATA_DIR, (string)$member['email']) : null;
        $mkey = $mv ? visitor_key_of($mv) : '';
        if ($mv) {
            $body['email'] = $mv['email'];
            $body['name'] = $mv['name'] ?? ($body['name'] ?? '');
            $body['company'] = $mv['company'] ?? ($body['company'] ?? '');
        }

        $event = [
            'id'            => bin2hex(random_bytes(6)),
            'timestamp_ist' => date('Y-m-d H:i:s'),
            'date'          => date('Y-m-d'),
            'hour_ist'      => (int)date('G'),
            'phase'         => $phase,
            'type'          => substr((string)($body['type'] ?? 'visit'), 0, 32),
            'catalog_id'    => substr((string)($body['catalog_id'] ?? ''), 0, 120),
            'catalog_title' => substr((string)($body['catalog_title'] ?? ''), 0, 200),
            'brand'         => substr((string)($body['brand'] ?? ''), 0, 100),
            'email'         => substr((string)($body['email'] ?? ''), 0, 160),
            'name'          => substr((string)($body['name'] ?? ''), 0, 120),
            'company'       => substr((string)($body['company'] ?? ''), 0, 160),
            'phone'         => $mv ? substr((string)($mv['phone'] ?? ''), 0, 30) : '',   // (only from a sign-in, never from the page)
            'source'        => substr((string)($body['source'] ?? ''), 0, 250),
            'referrer'      => substr((string)($body['referrer'] ?? ''), 0, 300),
            'page_url'      => substr((string)($body['page_url'] ?? ''), 0, 300),
            'device'        => substr((string)($body['device'] ?? ''), 0, 40),
            'ip'            => $ip,
            'city'          => $geo['city'],
            'region'        => $geo['region'],
            'country'       => $geo['country'],
            'isp'           => $geo['isp'],
        ];
        append_jsonl($EVENTS_FILE, $event);
        echo json_encode(['ok' => true, 'phase' => $phase, 'city' => $geo['city']]);
        if ($mv && $event['catalog_id'] !== '' && in_array($event['type'], ['visit', 'view', 'download'], true)) {
            visitor_count($DATA_DIR, $mkey, $event['type'], ['title' => $event['catalog_title']]);
            // the catalogue by email when they download it, or open it from a scanned QR code
            if ($event['type'] === 'download' || ($event['type'] === 'visit' && $event['source'] === 'qr-direct')) {
                $cat = find_catalog($event['catalog_id'], $CUSTOM_CATS, $BASE_DIR);
                if ($cat) maybe_mail_catalog($config, $DATA_DIR, $mkey, $cat);
            }
        }
        break;
    }

    case 'inquiry': {
        $body  = read_json_body();
        $ip    = get_client_ip();
        $geo   = lookup_geo($ip, $GEO_CACHE);
        $phase = get_exhibition_phase($config);

        $name    = trim((string)($body['name'] ?? ''));
        $email   = trim((string)($body['email'] ?? ''));
        $phone   = trim((string)($body['phone'] ?? ''));
        $company = trim((string)($body['company'] ?? ''));
        $message = trim((string)($body['message'] ?? ''));

        if ($name === '' || ($email === '' && $phone === '')) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Name and email or phone are required']);
            exit;
        }

        $record = [
            'id'            => bin2hex(random_bytes(6)),
            'timestamp_ist' => date('Y-m-d H:i:s'),
            'phase'         => $phase,
            'name'          => $name,
            'email'         => $email,
            'phone'         => $phone,
            'company'       => $company,
            'message'       => $message,
            'catalog_id'    => (string)($body['catalog_id'] ?? ''),
            'catalog_title' => (string)($body['catalog_title'] ?? ''),
            'brand'         => (string)($body['brand'] ?? ''),
            'source'        => (string)($body['source'] ?? ''),
            'ip'            => $ip,
            'city'          => $geo['city'],
            'region'        => $geo['region'],
            'country'       => $geo['country'],
        ];
        append_jsonl($INQUIRY_FILE, $record);

        append_jsonl($EVENTS_FILE, [
            'id'            => bin2hex(random_bytes(6)),
            'timestamp_ist' => $record['timestamp_ist'],
            'date'          => date('Y-m-d'),
            'hour_ist'      => (int)date('G'),
            'phase'         => $phase,
            'type'          => 'query',
            'catalog_id'    => $record['catalog_id'],
            'catalog_title' => $record['catalog_title'],
            'brand'         => $record['brand'],
            'email'         => $email,
            'name'          => $name,
            'company'       => $company,
            'source'        => $record['source'],
            'referrer'      => '',
            'page_url'      => '',
            'device'        => (string)($body['device'] ?? ''),
            'ip'            => $ip,
            'city'          => $geo['city'],
            'region'        => $geo['region'],
            'country'       => $geo['country'],
            'isp'           => $geo['isp'],
        ]);

        $odooPayload = json_encode([
            'name'             => $name,
            'email'            => $email,
            'phone'            => $phone,
            'company'          => $company,
            'message'          => ($record['catalog_title'] ? "[Catalog: {$record['catalog_title']}] " : '') . $message,
            'source_domain'    => 'catalog.jinharsh.com',
            'product_category' => $record['brand'] ?: 'Exhibition Catalog Hub',
        ]);
        $ctx = stream_context_create([
            'http' => [
                'method'        => 'POST',
                'header'        => "Content-Type: application/json\r\n",
                'content'       => $odooPayload,
                'timeout'       => 3,
                'ignore_errors' => true,
            ],
        ]);
        @file_get_contents('https://api.jinharsh.com/inquiries', false, $ctx);

        echo json_encode(['ok' => true, 'record' => $record]);
        break;
    }

    case 'google_auth': {
        $body = read_json_body();
        $idToken = trim((string)($body['credential'] ?? ''));
        if ($idToken === '') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Missing Google credential']);
            exit;
        }
        $ctx = stream_context_create(['http' => ['timeout' => 5, 'ignore_errors' => true]]);
        $resp = @file_get_contents('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken), false, $ctx);
        $info = $resp ? json_decode($resp, true) : null;

        if (!is_array($info) || ($info['aud'] ?? '') !== GOOGLE_CLIENT_ID) {
            http_response_code(401);
            echo json_encode(['ok' => false, 'error' => 'Invalid Google token']);
            exit;
        }
        $email = strtolower(trim((string)($info['email'] ?? '')));
        $verified = ($info['email_verified'] ?? '') === 'true' || ($info['email_verified'] ?? false) === true;
        if (!$verified || $email === '') {
            http_response_code(401);
            echo json_encode(['ok' => false, 'error' => 'Google email is not verified']);
            exit;
        }

        $domain = substr(strrchr($email, '@') ?: '', 1);
        $isAdmin = in_array($email, ADMIN_EMAILS, true);
        if ($domain !== ALLOWED_DOMAIN && !$isAdmin) {
            http_response_code(403);
            echo json_encode(['ok' => false, 'error' => "Only @" . ALLOWED_DOMAIN . " accounts are allowed."]);
            exit;
        }

        $role = $isAdmin ? 'admin' : 'uploader';
        $user = [
            'email' => $email,
            'name'  => (string)($info['name'] ?? $email),
            'role'  => $role,
            'exp'   => time() + 86400 * 7,
        ];
        $token = sign_session($user, (string)$config['hmac_secret']);
        echo json_encode(['ok' => true, 'token' => $token, 'user' => $user]);
        break;
    }

    case 'analytics': {
        $user      = require_auth($config, 'uploader');
        $events    = read_jsonl($EVENTS_FILE, 1500);
        $inquiries = read_jsonl($INQUIRY_FILE, 1000);
        $custom    = load_custom_catalogs($CUSTOM_CATS);

        $visits = 0; $postVisits = 0; $duringVisits = 0; $downloads = 0;
        $cities = []; $emails = [];

        foreach ($events as $ev) {
            $t = $ev['type'] ?? '';
            $p = $ev['phase'] ?? '';
            if ($t === 'visit') {
                $visits++;
                if ($p === 'post_exhibition') $postVisits++;
                if ($p === 'during_exhibition') $duringVisits++;
            } elseif ($t === 'download') {
                $downloads++;
            }
            $c = trim((string)($ev['city'] ?? ''));
            if ($c && $c !== 'Unknown' && $c !== 'Local/Private') $cities[$c] = ($cities[$c] ?? 0) + 1;
            $em = trim((string)($ev['email'] ?? '')) ?: trim((string)($ev['phone'] ?? ''));   // (people who gave an email or a mobile)
            if ($em) $emails[$em] = true;
        }
        arsort($cities);

        $safeConfig = $config;
        unset($safeConfig['passcode'], $safeConfig['hmac_secret'], $safeConfig['mail_pass']);
        $safeConfig['visitor_gate'] = gate_on($config);
        $safeConfig['free_pages'] = free_pages($config);
        $safeConfig['mail_ready'] = mail_settings($config) !== null;

        echo json_encode([
            'ok'            => true,
            'user'          => $user,
            'config'        => $safeConfig,
            'current_phase' => get_exhibition_phase($config),
            'summary'       => [
                'total_visits'             => $visits,
                'during_exhibition_visits' => $duringVisits,
                'post_exhibition_visits'   => $postVisits,
                'total_downloads'          => $downloads,
                'total_inquiries'          => count($inquiries),
                'known_email_visitors'     => count($emails),
                'top_cities'               => array_slice($cities, 0, 8, true),
            ],
            'events'          => $events,
            'inquiries'       => $inquiries,
            'custom_catalogs' => array_reverse($custom),
            'live'            => presence_counts($DATA_DIR),
            'query_status'    => (object)load_query_status($DATA_DIR),
        ], JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'save_config': {
        require_auth($config, 'admin');
        $body = read_json_body();
        if (!empty($body['exhibition_name'])) $config['exhibition_name'] = trim((string)$body['exhibition_name']);
        if (!empty($body['start_date']))      $config['start_date'] = trim((string)$body['start_date']);
        if (!empty($body['end_date']))        $config['end_date'] = trim((string)$body['end_date']);
        // visitors sign in to read whole catalogues (on/off, free pages) and the mailbox their emails come from
        if (array_key_exists('visitor_gate', $body)) $config['visitor_gate'] = !empty($body['visitor_gate']);
        if (array_key_exists('free_pages', $body)) $config['free_pages'] = max(1, min(5, (int)$body['free_pages']));
        if (array_key_exists('mail_from', $body)) {
            $from = strtolower(trim((string)$body['mail_from']));
            if ($from !== '' && !filter_var($from, FILTER_VALIDATE_EMAIL)) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'The mailbox address does not look right.']);
                exit;
            }
            $config['mail_from'] = $from;
        }
        if (array_key_exists('mail_name', $body)) $config['mail_name'] = substr(trim(preg_replace('/[\r\n]+/', ' ', (string)$body['mail_name'])), 0, 80);
        $pass = preg_replace('/\s+/', '', (string)($body['mail_pass'] ?? ''));   // (Google shows app passwords in groups of 4)
        if ($pass !== '') $config['mail_pass'] = substr($pass, 0, 200);
        if (!empty($body['mail_clear'])) unset($config['mail_pass']);
        unset($config['passcode']);   // the old shared passcode is gone; drop it from the saved settings too
        @file_put_contents($CONFIG_FILE, json_encode($config, JSON_PRETTY_PRINT), LOCK_EX);
        pdf_lock($BASE_DIR, gate_on($config));
        echo json_encode(['ok' => true, 'current_phase' => get_exhibition_phase($config), 'mail_ready' => mail_settings($config) !== null]);
        break;
    }

    case 'upload_catalog': {
        $user = require_auth($config, 'uploader');
        if (empty($_FILES['pdf']) || $_FILES['pdf']['error'] !== UPLOAD_ERR_OK) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Please select a valid PDF file.']);
            exit;
        }

        $file = $_FILES['pdf'];
        [$code, $res] = publish_pdf((string)$file['tmp_name'], (string)$file['name'], (int)$file['size'], $_POST, $user, pdf_store($BASE_DIR, $PDF_DIR), $CUSTOM_CATS, true);
        http_response_code($code);
        echo json_encode($res, JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'upload_part': {
        // a PDF comes in 1 MB pieces, several at the same time. Over HTTP/2 to a far-away server one upload on its own
        // is very slow (Apache lets only about 64 KB travel at once); ten pieces side by side go about ten times faster.
        // ?u=<upload id>&i=<piece number>&n=<pieces>, the body is the piece. Kept in the locked records folder.
        $user = require_auth($config, 'uploader');
        $u = (string)($_GET['u'] ?? '');
        $i = (int)($_GET['i'] ?? -1);
        $n = (int)($_GET['n'] ?? 0);
        if (!preg_match('/^[a-f0-9]{16,40}$/', $u) || $n < 1 || $n > 300 || $i < 0 || $i >= $n) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Bad piece']);
            break;
        }
        $dir = $DATA_DIR . '/uploads/' . $u;
        if (!is_dir($dir)) @mkdir($dir, 0755, true);
        $in  = @fopen('php://input', 'rb');
        $out = @fopen($dir . '/' . $i . '.tmp', 'wb');
        if (!$in || !$out) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Could not save the piece']); break; }
        $bytes = (int)stream_copy_to_stream($in, $out, 4 * 1048576 + 1);
        fclose($in); fclose($out);
        if ($bytes < 1 || $bytes > 4 * 1048576) {
            @unlink($dir . '/' . $i . '.tmp');
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Empty or too big piece']);
            break;
        }
        @rename($dir . '/' . $i . '.tmp', $dir . '/' . $i . '.part');
        if (mt_rand(1, 25) === 1) clean_old_uploads($DATA_DIR . '/uploads');   // pieces of uploads that never finished
        echo json_encode(['ok' => true, 'i' => $i, 'bytes' => $bytes]);
        break;
    }

    case 'upload_done': {
        // all pieces are in: put them together in order, then publish exactly like a one-piece upload
        $user = require_auth($config, 'uploader');
        $body = read_json_body();
        $u = (string)($body['u'] ?? '');
        $n = (int)($body['n'] ?? 0);
        if (!preg_match('/^[a-f0-9]{16,40}$/', $u) || $n < 1 || $n > 300) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Unknown upload']);
            break;
        }
        $dir = $DATA_DIR . '/uploads/' . $u;
        $total = 0;
        for ($k = 0; $k < $n; $k++) {
            $sz = @filesize($dir . '/' . $k . '.part');
            if ($sz === false) {
                http_response_code(400);
                echo json_encode(['ok' => false, 'error' => 'A piece is missing. Please upload again.']);
                break 2;
            }
            $total += $sz;
        }
        if ($total > 129 * 1048576) {
            remove_upload_dir($dir);
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'The PDF is bigger than 128 MB.']);
            break;
        }
        $whole = $dir . '/whole.pdf';
        $out = @fopen($whole, 'wb');
        if (!$out) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Could not put the PDF together']); break; }
        for ($k = 0; $k < $n; $k++) {
            $in = @fopen($dir . '/' . $k . '.part', 'rb');
            if ($in) { stream_copy_to_stream($in, $out); fclose($in); }
        }
        fclose($out);
        [$code, $res] = publish_pdf($whole, (string)($body['name'] ?? 'catalog.pdf'), $total, $body, $user, pdf_store($BASE_DIR, $PDF_DIR), $CUSTOM_CATS, false);
        remove_upload_dir($dir);
        http_response_code($code);
        echo json_encode($res, JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'delete_catalog': {
        require_auth($config, 'admin');
        $body = read_json_body();
        $id = (string)($body['id'] ?? '');
        change_custom_catalogs($CUSTOM_CATS, function (array $custom) use ($id, $BASE_DIR, $PDF_DIR) {
            $updated = [];
            foreach ($custom as $item) {
                if (($item['id'] ?? '') === $id) {
                    $url = (string)($item['pdfUrl'] ?? '');
                    $pdfPath = (strpos($url, '/hub-pdfs/') === 0 ? dirname($BASE_DIR) . '/hub-pdfs' : $PDF_DIR) . '/' . basename($url);
                    if (is_file($pdfPath)) @unlink($pdfPath);
                    // and its cover pictures
                    [$dir, $pub] = cover_store($url, $BASE_DIR, $PDF_DIR);
                    foreach (array_merge([$item['cover'] ?? '', $item['thumb'] ?? ''], (array)($item['peek'] ?? [])) as $u) {
                        $pic = strtok((string)$u, '?');
                        if ($pic && strpos($pic, $pub . '/') === 0 && is_file($dir . '/' . basename($pic))) @unlink($dir . '/' . basename($pic));
                    }
                    continue;
                }
                $updated[] = $item;
            }
            return [$updated, null];
        });
        echo json_encode(['ok' => true]);
        break;
    }

    case 'update_catalog': {
        // a team upload's name, maker, category and label, put right from the Team Portal (a bulk upload names each
        // catalogue after its file, and a file can be named wrongly). Its link, QR code, PDF and pictures stay the same.
        $user = require_auth($config, 'uploader');
        $body = read_json_body();
        $id = (string)($body['id'] ?? '');
        $text = function (string $k, int $max) use ($body): string {
            $s = trim((string)preg_replace('/\s+/u', ' ', (string)($body[$k] ?? '')));
            return (preg_match('//u', $s) && strlen($s) <= $max) ? $s : '';
        };
        $title = $text('title', 300);
        $brand = $text('brand', 120);
        $badge = $text('badge', 80);
        $category = $text('category', 80);
        if ($id === '' || $title === '') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Please give it a name.']);
            break;
        }
        [$code, $res] = change_custom_catalogs($CUSTOM_CATS, function (array $custom) use ($id, $title, $brand, $badge, $category, $user) {
            foreach ($custom as $k => $item) {
                if (($item['id'] ?? '') !== $id) continue;
                $old = (string)($item['title'] ?? '');
                $desc = (string)($item['description'] ?? '');
                // the description an upload gets on its own starts with its name: it follows the new name. One the portal
                // made up before 1.8, with the file's name in it, becomes the usual line with the new name.
                if ($old !== '' && strpos($desc, $old . '. ') === 0) $desc = $title . substr($desc, strlen($old));
                elseif ($desc === '' || made_up_description($desc)) $desc = usual_description($title);
                $custom[$k]['title'] = $title;
                $custom[$k]['description'] = $desc;
                if ($brand !== '') $custom[$k]['brand'] = $brand;
                if ($category !== '') $custom[$k]['category'] = $category;
                if ($badge !== '') $custom[$k]['badge'] = $badge;
                $custom[$k]['edited_at'] = date('Y-m-d H:i:s');
                $custom[$k]['edited_by'] = (string)($user['email'] ?? 'Team');
                return [$custom, [200, ['ok' => true, 'catalog' => $custom[$k]]]];
            }
            return [null, [404, ['ok' => false, 'error' => 'That catalogue is not on the list any more.']]];
        });
        http_response_code($code);
        echo json_encode($res, JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'upload_cover': {
        // the cover picture of a team upload, made in the browser from its first page and sent right after the PDF
        // (or later, for an upload that has none yet): ?id=<catalogue>&kind=cover|thumb&w=&h=&pages=<page count>,
        // the body is the WebP (or JPEG) picture. Kept next to the PDF; the catalogue's entry gets its address and size.
        require_auth($config, 'uploader');
        $id    = (string)($_GET['id'] ?? '');
        $kind  = (string)($_GET['kind'] ?? '');
        $kind  = $kind === 'thumb' || preg_match('/^p[2-5]$/', $kind) ? $kind : 'cover';
        $w     = (int)($_GET['w'] ?? 0);
        $h     = (int)($_GET['h'] ?? 0);
        $pages = (int)($_GET['pages'] ?? 0);
        $pic   = (string)@file_get_contents('php://input', false, null, 0, 3 * 1048576 + 1);
        $webp  = substr($pic, 0, 4) === 'RIFF' && substr($pic, 8, 4) === 'WEBP';
        $jpeg  = substr($pic, 0, 3) === "\xFF\xD8\xFF";
        if (!preg_match('/^[a-z0-9][a-z0-9-]{0,150}$/', $id) || $w < 16 || $h < 16 || $w > 4000 || $h > 6000
            || strlen($pic) > 3 * 1048576 || (!$webp && !$jpeg)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Bad picture']);
            break;
        }
        [$code, $res] = change_custom_catalogs($CUSTOM_CATS, function (array $custom) use ($id, $kind, $w, $h, $pages, $pic, $webp, $BASE_DIR, $PDF_DIR) {
            foreach ($custom as $k => $c) {
                if (($c['id'] ?? '') !== $id) continue;
                [$dir, $pub] = cover_store((string)($c['pdfUrl'] ?? ''), $BASE_DIR, $PDF_DIR);
                if (!is_dir($dir)) @mkdir($dir, 0755, true);
                if (!@is_file($dir . '/index.html')) @file_put_contents($dir . '/index.html', '');   // keeps the file list private
                $stem = $id . ($kind === 'thumb' ? '-t' : ($kind === 'cover' ? '' : '-' . $kind));
                @unlink($dir . '/' . $stem . ($webp ? '.jpg' : '.webp'));                               // an older picture of the other type
                if (@file_put_contents($dir . '/' . $stem . ($webp ? '.webp' : '.jpg'), $pic, LOCK_EX) === false) {
                    return [null, [500, ['ok' => false, 'error' => 'Could not save the picture']]];
                }
                $url = $pub . '/' . $stem . ($webp ? '.webp' : '.jpg') . '?v=' . time();
                if ($kind === 'thumb') $c['thumb'] = $url;
                elseif ($kind === 'cover') { $c['cover'] = $url; $c['coverW'] = $w; $c['coverH'] = $h; }
                else {   // pages 2-5, in order: peek[0] is page 2
                    $peek = array_values(array_filter((array)($c['peek'] ?? []), fn($u) => is_string($u) && strpos($u, '/' . $id . '-' . $kind . '.') === false));
                    $peek[] = $url;
                    usort($peek, fn($a, $b) => strcmp((string)preg_replace('/^.*-p(\d)\..*$/', '$1', $a), (string)preg_replace('/^.*-p(\d)\..*$/', '$1', $b)));
                    $c['peek'] = $peek;
                }
                if ($pages > 0 && $pages < 100000) $c['pageCount'] = $pages;
                $custom[$k] = $c;
                return [$custom, [200, ['ok' => true, 'url' => $url]]];
            }
            return [null, [404, ['ok' => false, 'error' => 'No such team upload']]];
        });
        http_response_code($code);
        echo json_encode($res, JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'export_csv': {
        require_auth($config, 'uploader');
        $type = $_GET['type'] ?? 'events';
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="jinharsh-' . $type . '-' . date('Ymd-His') . '.csv"');
        $out = fopen('php://output', 'w');

        if ($type === 'inquiries') {
            fputcsv($out, ['Timestamp (IST)', 'Phase', 'Name', 'Email', 'Phone', 'Company', 'Catalog', 'Brand', 'City', 'Region', 'Country', 'Message']);
            foreach (read_jsonl($INQUIRY_FILE, 5000) as $r) {
                fputcsv($out, [
                    $r['timestamp_ist'] ?? '', $r['phase'] ?? '', $r['name'] ?? '', $r['email'] ?? '',
                    $r['phone'] ?? '', $r['company'] ?? '', $r['catalog_title'] ?? '', $r['brand'] ?? '',
                    $r['city'] ?? '', $r['region'] ?? '', $r['country'] ?? '', $r['message'] ?? '',
                ]);
            }
        } else {
            fputcsv($out, ['Timestamp (IST)', 'Phase', 'Event Type', 'City', 'Region', 'Country', 'Email', 'Name', 'Company', 'Catalog', 'Brand', 'Source/UTM', 'Referrer', 'Device', 'IP']);
            foreach (read_jsonl($EVENTS_FILE, 5000) as $r) {
                fputcsv($out, [
                    $r['timestamp_ist'] ?? '', $r['phase'] ?? '', $r['type'] ?? '', $r['city'] ?? '',
                    $r['region'] ?? '', $r['country'] ?? '', $r['email'] ?? '', $r['name'] ?? '',
                    $r['company'] ?? '', $r['catalog_title'] ?? '', $r['brand'] ?? '', $r['source'] ?? '',
                    $r['referrer'] ?? '', $r['device'] ?? '', $r['ip'] ?? '',
                ]);
            }
        }
        fclose($out);
        exit;
    }

    case 'query_status': {
        // the team marks a query as new / contacted / done (anyone signed in to the Team Portal)
        $user   = require_auth($config, 'uploader');
        $body   = read_json_body();
        $id     = substr(preg_replace('/[^a-z0-9]/i', '', (string)($body['id'] ?? '')), 0, 40);
        $status = (string)($body['status'] ?? '');
        if ($id === '' || !in_array($status, ['new', 'contacted', 'done'], true)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Unknown query or status']);
            break;
        }
        $fh = @fopen($DATA_DIR . '/query-status.json', 'c+');
        if (!$fh) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Could not save']); break; }
        flock($fh, LOCK_EX);
        $all = json_decode((string)stream_get_contents($fh), true) ?: [];
        // an archived query stays archived when its status changes (a = archived, ab = by whom, aa = when)
        $keep = [];
        if (is_array($all[$id] ?? null) && !empty($all[$id]['a'])) {
            $keep = ['a' => 1, 'ab' => (string)($all[$id]['ab'] ?? ''), 'aa' => (string)($all[$id]['aa'] ?? '')];
        }
        if ($status === 'new' && !$keep) unset($all[$id]);
        else $all[$id] = array_merge(['s' => $status, 'by' => (string)($user['email'] ?? ''), 'at' => date('Y-m-d H:i:s')], $keep);
        ftruncate($fh, 0); rewind($fh);
        fwrite($fh, json_encode((object)$all, JSON_UNESCAPED_SLASHES));
        fflush($fh); flock($fh, LOCK_UN); fclose($fh);
        echo json_encode(['ok' => true, 'status' => $all[$id] ?? ['s' => 'new']], JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'query_archive': {
        // the team puts queries of no use away (archive) or brings them back (restore); their status is kept as it was.
        // Body: { ids: [queryId, ...], archive: true | false }. Nothing is deleted: the query itself stays in the records.
        $user    = require_auth($config, 'uploader');
        $body    = read_json_body();
        $archive = !empty($body['archive']);
        $ids     = [];
        foreach ((array)($body['ids'] ?? []) as $x) {
            $one = substr(preg_replace('/[^a-z0-9]/i', '', (string)$x), 0, 40);
            if ($one !== '') $ids[$one] = true;
        }
        $ids = array_keys($ids);
        if (!$ids || count($ids) > 1000) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'No queries chosen']);
            break;
        }
        $fh = @fopen($DATA_DIR . '/query-status.json', 'c+');
        if (!$fh) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Could not save']); break; }
        flock($fh, LOCK_EX);
        $all = json_decode((string)stream_get_contents($fh), true) ?: [];
        $out = [];
        foreach ($ids as $id) {
            $id = (string)$id;
            $e  = is_array($all[$id] ?? null) ? $all[$id] : ['s' => 'new'];
            if ($archive) {
                $e['a'] = 1; $e['ab'] = (string)($user['email'] ?? ''); $e['aa'] = date('Y-m-d H:i:s');
                $all[$id] = $e;
            } else {
                unset($e['a'], $e['ab'], $e['aa']);
                if (($e['s'] ?? 'new') === 'new') unset($all[$id]); else $all[$id] = $e;
            }
            $out[$id] = $all[$id] ?? ['s' => 'new'];
        }
        ftruncate($fh, 0); rewind($fh);
        fwrite($fh, json_encode((object)$all, JSON_UNESCAPED_SLASHES));
        fflush($fh); flock($fh, LOCK_UN); fclose($fh);
        echo json_encode(['ok' => true, 'status' => (object)$out], JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'query_delete': {
        // the team deletes queries for good, but only ones already archived (archive first, delete second).
        // Body: { ids: [queryId, ...] }. Each one leaves the Team Portal, the CSV and the Visitors list ("Asked") for everyone.
        // A copy of everything removed goes to deleted-queries.jsonl in the private data folder (never shown or downloaded),
        // so a mistake can still be put back by hand.
        $user = require_auth($config, 'uploader');
        $body = read_json_body();
        $ids  = [];
        foreach ((array)($body['ids'] ?? []) as $x) {
            $one = substr(preg_replace('/[^a-z0-9]/i', '', (string)$x), 0, 40);
            if ($one !== '') $ids[$one] = true;
        }
        if (!$ids || count($ids) > 1000) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'No queries chosen']);
            break;
        }
        $sf = @fopen($DATA_DIR . '/query-status.json', 'c+');
        if (!$sf) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Could not save']); break; }
        flock($sf, LOCK_EX);
        $all  = json_decode((string)stream_get_contents($sf), true) ?: [];
        $gone = [];
        foreach (array_keys($ids) as $id) {
            $id = (string)$id;
            if (is_array($all[$id] ?? null) && !empty($all[$id]['a'])) $gone[$id] = true;   // (archived ones only)
        }
        $by = (string)($user['email'] ?? ''); $at = date('Y-m-d H:i:s');
        $failed = false; $bin = ''; $keepQ = null; $keepE = null; $gotQ = []; $gotE = [];
        $qf = $gone ? @fopen($INQUIRY_FILE, 'c+') : null;
        $ef = null;
        if ($gone && !$qf) $failed = true;
        if ($qf) {
            flock($qf, LOCK_EX);
            [$keepQ, $gotQ] = split_jsonl($qf, function (string $line) use ($gone) {
                $r = json_decode($line, true);
                return is_array($r) && isset($gone[(string)($r['id'] ?? '')]) ? $r : null;
            });
            // the matching "Asked" lines in the Visitors list (the same time, email and name)
            $asked = [];
            foreach ($gotQ as $r) {
                $asked[($r['timestamp_ist'] ?? '') . '|' . ($r['email'] ?? '') . '|' . ($r['name'] ?? '')] = true;
                $bin .= json_encode(['kind' => 'query', 'deleted_by' => $by, 'deleted_at' => $at, 'status' => $all[(string)$r['id']] ?? null, 'record' => $r], JSON_UNESCAPED_SLASHES) . "\n";
            }
            if ($asked && ($ef = @fopen($EVENTS_FILE, 'c+'))) {
                flock($ef, LOCK_EX);
                [$keepE, $gotE] = split_jsonl($ef, function (string $line) use ($asked) {
                    if (strpos($line, '"query"') === false) return null;
                    $e = json_decode($line, true);
                    return is_array($e) && ($e['type'] ?? '') === 'query'
                        && isset($asked[($e['timestamp_ist'] ?? '') . '|' . ($e['email'] ?? '') . '|' . ($e['name'] ?? '')]) ? $e : null;
                });
                foreach ($gotE as $e) $bin .= json_encode(['kind' => 'visitors-line', 'deleted_by' => $by, 'deleted_at' => $at, 'record' => $e], JSON_UNESCAPED_SLASHES) . "\n";
            }
            if (!$keepQ || ($ef && !$keepE)) $failed = true;
            // the copy first; only then out of the records
            if (!$failed && $bin !== '' && @file_put_contents($DATA_DIR . '/deleted-queries.jsonl', $bin, FILE_APPEND | LOCK_EX) === false) $failed = true;
            if (!$failed) {
                if ($gotQ) put_back_jsonl($qf, $keepQ);
                if ($ef && $gotE) put_back_jsonl($ef, $keepE);
            }
            if ($keepE) fclose($keepE);
            if ($keepQ) fclose($keepQ);
            if ($ef) { flock($ef, LOCK_UN); fclose($ef); }
            flock($qf, LOCK_UN); fclose($qf);
        }
        if ($failed) {
            flock($sf, LOCK_UN); fclose($sf);
            http_response_code(500);
            echo json_encode(['ok' => false, 'error' => 'Could not delete']);
            break;
        }
        foreach (array_keys($gone) as $id) unset($all[(string)$id]);
        if ($gone) { ftruncate($sf, 0); rewind($sf); fwrite($sf, json_encode((object)$all, JSON_UNESCAPED_SLASHES)); fflush($sf); }
        flock($sf, LOCK_UN); fclose($sf);
        echo json_encode(['ok' => true, 'deleted' => array_map('strval', array_keys($gone))], JSON_UNESCAPED_SLASHES);
        break;
    }

    case 'dashboard': {
        // the Dashboard tab: every visit and query of the chosen days, and of as many days just before them (to compare),
        // as columns of small numbers; the Team Portal counts and draws everything itself. The records are read one
        // line at a time, so this stays light however long they get. People are numbered by their internet address;
        // the addresses themselves are not sent. Archived queries (tests, spam, repeats) are left out, as everywhere.
        require_auth($config, 'uploader');
        $today = date('Y-m-d');
        $to = (string)($_GET['to'] ?? '');
        if (!dash_is_day($to) || $to > $today) $to = $today;
        $from = (string)($_GET['from'] ?? '');
        $all = $from === 'all';
        if ($all) $from = min(array_filter([dash_first_date($EVENTS_FILE), dash_first_date($INQUIRY_FILE), $to]));
        elseif (!dash_is_day($from)) $from = date('Y-m-d', strtotime($to . ' -29 days'));
        if ($from > $to) $from = $to;
        $toN = dash_day($to);
        $fromN = max(dash_day($from), $toN - 3659);              // ten years at most
        $days = $toN - $fromN + 1;
        $baseN = $all ? $fromN : $fromN - $days;                // the same number of days before, to compare with
        $MAX = 250000;                                          // more than this at once: ask for fewer days
        $more = false;

        $KIND = ['visit' => 1, 'view' => 2, 'download' => 3, 'share' => 4, 'video' => 5];
        $cats = []; $catMap = []; $places = []; $placeMap = []; $srcs = []; $srcMap = []; $devs = []; $devMap = [];
        $team = []; $teamMap = []; $pMap = []; $firstN = [];
        $E = ['m' => [], 'k' => [], 'c' => [], 'p' => [], 'g' => [], 's' => [], 'd' => []];
        $Q = ['m' => [], 'c' => [], 'p' => [], 'g' => [], 's' => [], 'st' => [], 'b' => [], 'w' => []];
        $noPlace = ['', 'Unknown', 'Local/Private'];

        $fh = @fopen($EVENTS_FILE, 'r');
        while ($fh && ($line = fgets($fh)) !== false) {
            $ev = json_decode($line, true);
            if (!is_array($ev) || !preg_match('/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/', (string)($ev['timestamp_ist'] ?? ''), $t)) continue;
            $dn = dash_day($t[1]);
            $ip = substr((string)($ev['ip'] ?? ''), 0, 64);
            if ($ip !== '' && !isset($firstN[$ip])) $firstN[$ip] = $dn;          // the day each person first came
            if ($dn < $baseN || $dn > $toN) continue;
            $k = $KIND[(string)($ev['type'] ?? '')] ?? -1;
            if ($k < 0) continue;                                             // ("Asked" lines: queries are counted from the queries)
            if (count($E['m']) >= $MAX) { $more = true; continue; }
            $cid = substr((string)($ev['catalog_id'] ?? ''), 0, 120);
            if ($k === 1 && $cid === '') $k = 0;                              // a visit to the front page
            $c = -1;
            if ($cid !== '') {
                $c = dash_ix($catMap, $cats, $cid, [$cid, '', '']);
                if (!empty($ev['catalog_title'])) $cats[$c][1] = substr((string)$ev['catalog_title'], 0, 200);
                if (!empty($ev['brand'])) $cats[$c][2] = substr((string)$ev['brand'], 0, 100);
            }
            $city = trim((string)($ev['city'] ?? ''));
            $g = in_array($city, $noPlace, true) ? -1
                : dash_ix($placeMap, $places, $city . '|' . ($ev['country'] ?? ''), [$city, (string)($ev['region'] ?? ''), (string)($ev['country'] ?? '')]);
            $src = substr((string)($ev['source'] ?? ''), 0, 60);
            $dev = substr((string)($ev['device'] ?? ''), 0, 40);
            $pk = $ip !== '' ? $ip : '?';
            if (!isset($pMap[$pk])) $pMap[$pk] = count($pMap);
            $E['m'][] = ($dn - $baseN) * 1440 + (int)$t[2] * 60 + (int)$t[3];   // minutes since the first day shown
            $E['k'][] = $k;
            $E['c'][] = $c;
            $E['p'][] = $pMap[$pk];
            $E['g'][] = $g;
            $E['s'][] = $src === '' ? -1 : dash_ix($srcMap, $srcs, $src, $src);
            $E['d'][] = $dev === '' ? -1 : dash_ix($devMap, $devs, $dev, $dev);
        }
        if ($fh) fclose($fh);

        $status = load_query_status($DATA_DIR);
        $ST = ['new' => 0, 'contacted' => 1, 'done' => 2];
        $waiting = 0; $oldest = '';
        $fh = @fopen($INQUIRY_FILE, 'r');
        while ($fh && ($line = fgets($fh)) !== false) {
            $r = json_decode($line, true);
            if (!is_array($r) || !preg_match('/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/', (string)($r['timestamp_ist'] ?? ''), $t)) continue;
            $info = $status[(string)($r['id'] ?? '')] ?? [];
            if (!empty($info['a'])) continue;                                 // archived
            $st = $ST[(string)($info['s'] ?? 'new')] ?? 0;
            if ($st === 0) { $waiting++; if ($oldest === '') $oldest = (string)$r['timestamp_ist']; }   // (all of them, any day)
            $dn = dash_day($t[1]);
            if ($dn < $baseN || $dn > $toN) continue;
            $ip = substr((string)($r['ip'] ?? ''), 0, 64);
            $pk = $ip !== '' ? $ip : '?';
            if (!isset($pMap[$pk])) $pMap[$pk] = count($pMap);
            if ($ip !== '' && !isset($firstN[$ip])) $firstN[$ip] = $dn;
            $cid = substr((string)($r['catalog_id'] ?? ''), 0, 120);
            $c = -1;
            if ($cid !== '') {
                $c = dash_ix($catMap, $cats, $cid, [$cid, '', '']);
                if ($cats[$c][1] === '' && !empty($r['catalog_title'])) $cats[$c][1] = substr((string)$r['catalog_title'], 0, 200);
                if ($cats[$c][2] === '' && !empty($r['brand'])) $cats[$c][2] = substr((string)$r['brand'], 0, 100);
            }
            $city = trim((string)($r['city'] ?? ''));
            $src = substr((string)($r['source'] ?? ''), 0, 60);
            $w = -1;                                                          // minutes until someone answered it
            if ($st > 0 && !empty($info['at'])) {
                $a = strtotime((string)$info['at']); $b = strtotime((string)$r['timestamp_ist']);
                if ($a && $b && $a >= $b) $w = (int)round(($a - $b) / 60);
            }
            $by = $st > 0 ? explode('@', (string)($info['by'] ?? ''))[0] : '';
            $Q['m'][] = ($dn - $baseN) * 1440 + (int)$t[2] * 60 + (int)$t[3];
            $Q['c'][] = $c;
            $Q['p'][] = $pMap[$pk];
            $Q['g'][] = in_array($city, $noPlace, true) ? -1
                : dash_ix($placeMap, $places, $city . '|' . ($r['country'] ?? ''), [$city, (string)($r['region'] ?? ''), (string)($r['country'] ?? '')]);
            $Q['s'][] = $src === '' ? -1 : dash_ix($srcMap, $srcs, $src, $src);
            $Q['st'][] = $st;
            $Q['b'][] = $by === '' ? -1 : dash_ix($teamMap, $team, $by, $by);
            $Q['w'][] = $w;
        }
        if ($fh) fclose($fh);

        $first = [];                                                          // for each person: the first day they came
        foreach ($pMap as $pk => $i) $first[$i] = isset($firstN[$pk]) ? $firstN[$pk] - $baseN : 0;

        $flags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0);
        echo json_encode([
            'ok'      => true,
            'from'    => gmdate('Y-m-d', $fromN * 86400),
            'to'      => $to,
            'days'    => $days,
            'base'    => gmdate('Y-m-d', $baseN * 86400),
            'all'     => $all,
            'today'   => $today,
            'now'     => (int)date('G') * 60 + (int)date('i'),
            'more'    => $more,
            'cats'    => $cats,
            'places'  => $places,
            'sources' => $srcs,
            'devices' => $devs,
            'team'    => $team,
            'ev'      => $E,
            'q'       => $Q,
            'first'   => $first,
            'waiting' => ['n' => $waiting, 'oldest' => $oldest],
        ], $flags);
        break;
    }

    case 'ping': {
        // public: "I am on this page". Each open catalogue page says where it is about every 30 s (a catalogue id, or ''
        // for the front page). Only the Team Portal sees the counts (action=analytics, signed in); a visitor gets "ok".
        // Kept for 75 s, nothing personal.
        $body = read_json_body();
        $id   = substr(preg_replace('/[^a-z0-9]/i', '', (string)($body['id'] ?? '')), 0, 24);
        if ($id === '') $id = substr(hash('sha256', get_client_ip() . ($_SERVER['HTTP_USER_AGENT'] ?? '')), 0, 16);
        $key  = 'v' . $id;
        $cat  = substr(preg_replace('/[^a-z0-9-]/i', '', (string)($body['code'] ?? '')), 0, 120);
        $now  = time();
        $seen = [];
        $fh   = @fopen($DATA_DIR . '/presence.json', 'c+');
        if ($fh) {
            flock($fh, LOCK_EX);
            $seen = json_decode((string)stream_get_contents($fh), true) ?: [];
            foreach ($seen as $k => $v) if (!is_array($v) || $now - (int)($v['t'] ?? 0) > 75) unset($seen[$k]);
            if (!empty($body['leave'])) unset($seen[$key]);
            elseif (isset($seen[$key]) || count($seen) < 5000) $seen[$key] = ['c' => $cat, 't' => $now];
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, json_encode((object)$seen));
            fflush($fh);
            flock($fh, LOCK_UN);
            fclose($fh);
        }
        header('Cache-Control: no-store');
        echo json_encode(['ok' => true]);
        break;
    }

    case 'health': {
        // can the hub save its records (sign-in, visits, queries, uploads)? Only yes/no and which place, nothing else.
        [$pdfSave] = pdf_store($BASE_DIR, $PDF_DIR);
        echo json_encode([
            'ok'         => true,
            'saving'     => @is_writable($DATA_DIR) && @is_file($CONFIG_FILE),
            'place'      => basename(dirname($DATA_DIR)) . '/' . basename($DATA_DIR),
            'pdf_saving' => @is_writable($pdfSave),                                   // can uploaded PDFs be saved?
            'pdf_place'  => basename(dirname($pdfSave)) . '/' . basename($pdfSave),
            'visitor_signin' => gate_on($config),                                    // visitors sign in to read whole catalogues
            'mail_ready' => mail_settings($config) !== null,                         // a mailbox is set for their emails
        ]);
        break;
    }

    default:
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Unknown action']);
}

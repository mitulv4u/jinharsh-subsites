<?php
declare(strict_types=1);

const QUOTE_TO   = 'inbox@general.tools, enquiry@rexnord.co.in';
const QUOTE_FROM = 'Rexnord Omega RFQ <noreply@rexnord.co.in>';
const SITE       = 'https://omega.rexnord.co.in/';
const ORIGINS    = [
    'https://omega.rexnord.co.in',
    'https://www.omega.rexnord.co.in',
    'http://omega.rexnord.co.in',
    'http://www.omega.rexnord.co.in',
    'http://127.0.0.1:8799',
    'http://localhost:8799',
];
const MAX_LINES  = 300;
const MAX_QTY    = 99999;
const PER_IP     = 5;
const PER_IP_S   = 600;
const PER_HOUR   = 60;
const CURRENCIES = [
    'INR' => 'Indian rupees (INR ₹)',
    'USD' => 'US dollars (USD $)',
    'EUR' => 'Euros (EUR €)',
    'GBP' => 'British pounds (GBP £)',
    ''    => 'Indian rupees (INR ₹)',
];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function answer(int $code, array $body): void {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function line($v, int $max): string {
    $s = is_scalar($v) ? (string)$v : '';
    $s = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '';
    $s = trim(preg_replace('/\s+/u', ' ', $s) ?? '');
    return cut($s, $max);
}

function block($v, int $max): string {
    $s = is_scalar($v) ? str_replace(["\r\n", "\r"], "\n", (string)$v) : '';
    $s = preg_replace('/[\x00-\x09\x0B-\x1F\x7F]+/u', ' ', $s) ?? '';
    return cut(trim($s), $max);
}

function cut(string $s, int $max): string {
    if (function_exists('mb_substr')) return mb_substr($s, 0, $max, 'UTF-8');
    return preg_match('/^.{0,' . $max . '}/us', $s, $m) ? $m[0] : substr($s, 0, $max);
}

function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

function allowed(string $ip): bool {
    $dir = sys_get_temp_dir();
    $now = time();
    $ok = true;
    foreach ([['omega-quote-' . hash('sha256', $ip), PER_IP, PER_IP_S], ['omega-quote-all', PER_HOUR, 3600]] as [$name, $limit, $span]) {
        $file = $dir . '/' . $name . '.json';
        $fh = @fopen($file, 'c+');
        if (!$fh) continue;
        @flock($fh, LOCK_EX);
        $times = json_decode((string)stream_get_contents($fh), true);
        $times = array_values(array_filter(is_array($times) ? $times : [], fn($t) => is_int($t) && $t > $now - $span));
        if (count($times) >= $limit) $ok = false;
        else $times[] = $now;
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($times));
        @flock($fh, LOCK_UN);
        fclose($fh);
        if (!$ok) break;
    }
    return $ok;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') answer(405, ['ok' => false, 'error' => 'Send the request with POST.']);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin, ORIGINS, true)) answer(403, ['ok' => false, 'error' => 'Not allowed from this origin.']);

$raw = (string)file_get_contents('php://input', false, null, 0, 300000);
$data = json_decode($raw, true);
if (!is_array($data)) answer(400, ['ok' => false, 'error' => 'The request could not be read.']);

if (line($data['website'] ?? '', 200) !== '') answer(200, ['ok' => true, 'mailed' => false]);

$c = is_array($data['contact'] ?? null) ? $data['contact'] : [];
$contact = [
    'name'     => line($c['name'] ?? '', 120),
    'company'  => line($c['company'] ?? '', 160),
    'email'    => line($c['email'] ?? '', 160),
    'phone'    => line($c['phone'] ?? '', 60),
    'country'  => line($c['country'] ?? '', 80),
    'location' => line($c['location'] ?? '', 160),
    'notes'    => block($c['notes'] ?? '', 4000),
];
$currency = line($c['currency'] ?? 'INR', 8);
if (!array_key_exists($currency, CURRENCIES)) $currency = 'INR';
if ($contact['name'] === '') answer(400, ['ok' => false, 'error' => 'Enter your name.']);
if (!filter_var($contact['email'], FILTER_VALIDATE_EMAIL)) answer(400, ['ok' => false, 'error' => 'Enter a valid email address.']);

$lines = [];
foreach ((is_array($data['lines'] ?? null) ? $data['lines'] : []) as $l) {
    if (!is_array($l)) continue;
    $qty = filter_var($l['qty'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => MAX_QTY]]);
    $code = line($l['cat_nr'] ?? '', 80);
    if ($qty === false || $code === '') answer(400, ['ok' => false, 'error' => 'A coupling line is not complete.']);
    $id = line($l['id'] ?? '', 160);
    $lines[] = [
        'code'     => $code,
        'ord'      => line($l['ord_nr'] ?? '', 60),
        'title'    => line($l['title'] ?? '', 220),
        'category' => line($l['category'] ?? '', 80),
        'qty'      => $qty,
        'link'     => preg_match('/^[A-Za-z0-9._-]{1,160}$/', $id) ? SITE . 'p/' . $id . '.html' : '',
    ];
}
if (!$lines) answer(400, ['ok' => false, 'error' => 'Add at least one coupling to your quote.']);
if (count($lines) > MAX_LINES) answer(400, ['ok' => false, 'error' => 'Too many lines in one request.']);

$ref = line($data['ref'] ?? '', 20);
if (!preg_match('/^OM-\d{8}-\d{4}$/', $ref)) $ref = 'OM-' . gmdate('Ymd-Hi');
$prepared = line($data['prepared'] ?? '', 60);
$units = array_sum(array_column($lines, 'qty'));

if (!allowed((string)($_SERVER['REMOTE_ADDR'] ?? ''))) {
    answer(429, ['ok' => false, 'error' => 'Too many requests just now. Please try again in a few minutes.']);
}

$who = $contact['company'] !== '' ? "{$contact['name']}, {$contact['company']}" : $contact['name'];
$subject = "[omega.rexnord.co.in] RFQ {$ref} from {$who}" . ($contact['country'] !== '' ? " ({$contact['country']})" : '');
$received = gmdate('j M Y, H:i') . ' UTC';
$details = [
    'Name' => $contact['name'],
    'Company' => $contact['company'],
    'Email' => $contact['email'],
    'Phone' => $contact['phone'],
    'Country' => $contact['country'],
    'Delivery location' => $contact['location'],
    'Prices in' => CURRENCIES[$currency],
];

$text = "REXNORD OMEGA COUPLING QUOTATION REQUEST {$ref}\nSent from omega.rexnord.co.in\n"
      . "Received: {$received}" . ($prepared !== '' ? "  (customer time: {$prepared})" : '') . "\n\nCUSTOMER\n";
foreach ($details as $k => $v) if ($v !== '') $text .= "{$k}: {$v}\n";
$text .= "\nCOUPLINGS\n";
foreach ($lines as $n => $l) {
    $text .= ($n + 1) . ". {$l['code']}  |  {$l['ord']}  |  Qty: {$l['qty']}\n";
    if ($l['title'] !== '') $text .= "   {$l['title']}\n";
    if ($l['link'] !== '') $text .= "   {$l['link']}\n";
}
$text .= "\nTotal: " . count($lines) . " line(s), {$units} unit(s)\n";
if ($contact['notes'] !== '') $text .= "\nNOTES\n{$contact['notes']}\n";

$cell = 'padding:8px;border-bottom:1px solid #e7e7ea;vertical-align:top;text-align:left';
$head = 'padding:7px 8px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#475569;background:#f8fafc;border-bottom:2px solid #ea580c;text-align:left';
$rows = '';
foreach ($lines as $n => $l) {
    $product = '<b style="font-family:Consolas,monospace">' . h($l['code']) . '</b>'
             . ($l['title'] !== '' ? '<br/>' . h($l['title']) : '')
             . ($l['category'] !== '' ? '<br/><span style="color:#64748b">' . h($l['category']) . '</span>' : '');
    $rows .= '<tr><td style="' . $cell . ';color:#64748b">' . ($n + 1) . '</td><td style="' . $cell . '">' . $product . '</td>'
           . '<td style="' . $cell . ';font-family:Consolas,monospace;white-space:nowrap">' . h($l['ord']) . '</td>'
           . '<td style="' . $cell . ';text-align:right;font-weight:bold">' . $l['qty'] . '</td></tr>';
}
$dl = '';
foreach ($details as $k => $v) {
    if ($v === '') continue;
    $value = $k === 'Email' ? '<a href="mailto:' . h($v) . '">' . h($v) . '</a>' : h($v);
    $dl .= '<tr><td style="padding:3px 14px 3px 0;color:#64748b;white-space:nowrap">' . h($k) . '</td><td style="padding:3px 0">' . $value . '</td></tr>';
}
$html = '<div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:14px;line-height:1.45">'
      . '<div style="background:#0b1329;color:#ffffff;padding:12px 16px;border-radius:10px;border-left:5px solid #f97316;margin-bottom:14px">'
      . '<span style="display:inline-block;background:#f97316;color:#ffffff;font-size:11px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;padding:3px 9px;border-radius:999px;margin-bottom:6px">omega.rexnord.co.in</span>'
      . '<div style="font-size:20px;font-weight:bold;color:#ffffff">Omega Coupling RFQ ' . h($ref) . '</div>'
      . '<div style="color:#fed7aa;font-size:12px">Received ' . h($received) . ' · Forwarded via omega.rexnord.co.in (Jinharsh Group)</div>'
      . '</div>'
      . '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:16px">' . $dl . '</table>'
      . '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">'
      . '<thead><tr><th style="' . $head . '">#</th><th style="' . $head . '">Coupling &amp; Specs</th><th style="' . $head . '">Ordering</th><th style="' . $head . ';text-align:right">Qty</th></tr></thead>'
      . '<tbody>' . $rows . '</tbody>'
      . '<tfoot><tr><td colspan="3" style="padding:9px 8px;text-align:right;font-weight:bold">' . count($lines) . ' line(s) · total units</td><td style="padding:9px 8px;text-align:right;font-weight:bold">' . $units . '</td></tr></tfoot></table>'
      . ($contact['notes'] !== '' ? '<div style="margin-top:16px;padding:10px 12px;border-left:3px solid #f97316;background:#fff7ed"><b>Notes</b><div style="white-space:pre-wrap">' . h($contact['notes']) . '</div></div>' : '')
      . '</div>';

$boundary = 'omega-' . bin2hex(random_bytes(12));
$replyName = trim(str_replace(['"', '\\'], '', $contact['name']));
$headers = 'From: ' . QUOTE_FROM . "\r\n"
         . 'Reply-To: =?UTF-8?B?' . base64_encode($replyName) . '?= <' . $contact['email'] . ">\r\n"
         . "MIME-Version: 1.0\r\n"
         . "Content-Type: multipart/alternative; boundary=\"{$boundary}\"\r\n";

$body = "--{$boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n{$text}\r\n"
      . "--{$boundary}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n{$html}\r\n"
      . "--{$boundary}--\r\n";

$mailed = @mail(QUOTE_TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);

$odooPayload = json_encode([
    'name'             => $contact['name'],
    'email'            => $contact['email'],
    'phone'            => $contact['phone'],
    'company'          => $contact['company'],
    'message'          => $text,
    'source_domain'    => 'omega.rexnord.co.in',
    'product_category' => 'Rexnord Omega Couplings (' . $currency . ')',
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

answer(200, ['ok' => true, 'mailed' => $mailed, 'ref' => $ref]);

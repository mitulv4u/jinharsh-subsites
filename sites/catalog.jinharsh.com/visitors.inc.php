<?php
// Visitors sign in once to read whole catalogues and to download them (included by api.php; opened on its own it is
// a 404). The first pages stay open to everyone, as pictures. Then their name and mobile number (while the site has no
// mailbox to send codes from), or their email and a 6-digit code we email them, or "Continue with Google" when that is
// set. A visitor stays signed in on that phone or computer for a year (a cookie only the server reads).
// They get the catalogue by email when they sign in, scan one or download one. The team sees who they are in the Team
// Portal (action=members), and an admin can switch all of this off in Settings (visitor_gate).
// A visitor who adds their email to the name + mobile box gets a thank-you email (with moving pictures) from
// contact@jinharsh.com: a Google Apps Script in that mailbox collects waiting emails here every minute and sends them
// (action=mail_jobs / mail_done; it gets its key once from action=mailer_hello by proving who it is with Google).
//
// Emails go through a real mailbox (Gmail / Google Workspace by default): config mail_from + mail_pass (a Google "app
// password"), set in the Team Portal's Settings and never sent back to the page. config.json is in the locked records
// folder.
if (!defined('HUB_API')) { http_response_code(404); exit; }

const VISITOR_DAYS   = 365;    // how long a sign-in lasts on one device
const CODE_MINUTES   = 15;     // how long an emailed code works
const MAIL_GAP_HOURS = 20;     // the same catalogue is emailed to the same person at most once in this time
const MAIL_PER_DAY   = 12;     // and at most this many catalogue emails a day to one person

// ---------- settings ----------
function gate_on(array $config): bool { return !array_key_exists('visitor_gate', $config) || !empty($config['visitor_gate']); }
function free_pages(array $config): int { return max(1, min(5, (int)($config['free_pages'] ?? 3))); }
function public_url(array $config): string {
    // fixed, never from the request's Host header: links in emails must always point at the real site
    $u = rtrim((string)($config['public_url'] ?? ''), '/');
    return preg_match('#^https?://[a-z0-9.:-]+$#i', $u) ? $u : 'https://catalog.jinharsh.com';
}
// "Continue with Google" for visitors: only when a Google sign-in for everyone is set (config visitor_google_client:
// an OAuth client whose consent screen is "External"). The Team Portal's own Google sign-in lets in @jinharsh.com
// accounts only, so every other visitor got "Access denied" from Google. Without it, visitors give their name and email.
function visitor_google_client(array $config): string { return trim((string)($config['visitor_google_client'] ?? '')); }
function mail_settings(array $config): ?array {
    $from = trim((string)($config['mail_from'] ?? ''));
    $pass = (string)($config['mail_pass'] ?? '');
    if ($from === '' || $pass === '' || !filter_var($from, FILTER_VALIDATE_EMAIL)) return null;
    return [
        'from'   => $from,
        'user'   => trim((string)($config['mail_user'] ?? '')) ?: $from,
        'pass'   => $pass,
        'name'   => trim((string)($config['mail_name'] ?? '')) ?: 'Jinharsh Industrial Solutions',
        'host'   => trim((string)($config['mail_host'] ?? '')) ?: 'smtp.gmail.com',
        'port'   => (int)($config['mail_port'] ?? 465) ?: 465,
        'secure' => in_array($config['mail_secure'] ?? 'ssl', ['ssl', 'tls', 'none'], true) ? ($config['mail_secure'] ?? 'ssl') : 'ssl',
    ];
}

// ---------- who is this visitor (their sign-in) ----------
// Visitor sign-ins are signed with their own key (made from the hub's secret), so one can never pass as a team sign-in.
function visitor_key(array $config): string { return hash_hmac('sha256', 'visitor-sign-in', (string)$config['hmac_secret']); }
// (a sign-in's "email" is the name their record is filed under: their email, or mobile_key() for a mobile-only visitor)
function visitor_token(array $config, array $v): string {
    return sign_session(['vid' => $v['id'], 'email' => visitor_key_of($v), 'role' => 'visitor', 'exp' => time() + 86400 * VISITOR_DAYS], visitor_key($config));
}
function visitor_from_request(array $config): ?array {
    $t = (string)($_COOKIE['jh_v'] ?? '');
    if ($t === '') $t = (string)($_SERVER['HTTP_X_VISITOR'] ?? '');
    if ($t === '' || strlen($t) > 2000) return null;
    $s = verify_session($t, visitor_key($config));
    return ($s && ($s['role'] ?? '') === 'visitor' && !empty($s['email'])) ? $s : null;
}
function request_is_https(): bool {
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https'
        || (int)($_SERVER['SERVER_PORT'] ?? 0) === 443;
}
function visitor_cookie(?string $token): void {
    setcookie('jh_v', $token ?? '', [
        'expires' => $token ? time() + 86400 * VISITOR_DAYS : time() - 3600, 'path' => '/',
        'secure' => request_is_https(), 'httponly' => true, 'samesite' => 'Lax',
    ]);
}
// a short signed note for a link in an email: sign-in from that email ('in', 30 days) or "stop these emails" ('stop')
function visitor_ticket(array $config, string $kind, string $email, int $days): string {
    return sign_session(['t' => $kind, 'email' => $email, 'exp' => time() + 86400 * $days], visitor_key($config));
}
function visitor_ticket_ok(array $config, string $ticket, string $kind): ?string {
    if ($ticket === '' || strlen($ticket) > 2000) return null;
    $s = verify_session($ticket, visitor_key($config));
    $who = strtolower((string)($s['email'] ?? ''));   // (an email, or a mobile visitor's record name m:<digits>)
    return ($s && ($s['t'] ?? '') === $kind && (filter_var($who, FILTER_VALIDATE_EMAIL) || preg_match('/^m:\d{8,15}$/', $who))) ? $who : null;
}

// ---------- the visitor records (visitors.json, keyed by email, or by mobile_key() for a mobile-only visitor) ----------
// read, changed and written back one at a time (a lock file next to it); $change returns [new data or null, answer]
function change_json(string $file, callable $change) {
    $lock = @fopen($file . '.lock', 'c');
    if ($lock) @flock($lock, LOCK_EX);
    try {
        $data = json_decode((string)@file_get_contents($file), true);
        [$new, $answer] = $change(is_array($data) ? $data : []);
        if (is_array($new)) {
            $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
            if (@file_put_contents($tmp, json_encode((object)$new, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)) !== false) @rename($tmp, $file);
            else @unlink($tmp);
        }
        return $answer;
    } finally {
        if ($lock) { @flock($lock, LOCK_UN); @fclose($lock); }
    }
}
// the first $max letters (UTF-8 safe, without needing PHP's mbstring)
function cut($s, int $start, int $max): string {
    $s = (string)$s;
    if (preg_match('/^.{0,' . $max . '}/su', $s, $m)) return $m[0];
    return substr($s, 0, $max);
}
function clean_text($s, int $max): string { return cut(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string)$s) ?? ''), 0, $max); }
// a mobile number as typed ("98765 43210", "098765-43210", "+91 98765 43210", "+44 7700 900123") in one standard form:
// Indian mobiles as "+91 98765 43210" (with spaces, so Excel keeps it as text), others as "+<digits>"; '' if it is not one
function clean_mobile($s): string {
    $s = trim((string)$s);
    $d = preg_replace('/\D/', '', $s);
    if ($s !== '' && $s[0] !== '+') {
        if (strlen($d) === 11 && $d[0] === '0') $d = substr($d, 1);
        if (strlen($d) === 10) $d = '91' . $d;
    }
    if (strlen($d) === 12 && substr($d, 0, 2) === '91') {
        return preg_match('/^91[6-9]\d{9}$/', $d) ? '+91 ' . substr($d, 2, 5) . ' ' . substr($d, 7) : '';
    }
    return ($s !== '' && $s[0] === '+' && strlen($d) >= 8 && strlen($d) <= 15) ? '+' . $d : '';
}
// how a visitor's record is filed: by their email, or "m:" and the digits of their mobile when they gave no email
function mobile_key(string $mobile): string { return 'm:' . preg_replace('/\D/', '', $mobile); }
// (a record knows its own name, "key"; older records: their email, or their mobile when they gave no email)
function visitor_key_of(array $v): string {
    if (!empty($v['key'])) return (string)$v['key'];
    return ($v['email'] ?? '') !== '' ? strtolower((string)$v['email']) : mobile_key((string)($v['phone'] ?? ''));
}
// what the page may know about the person signed in. An email nobody has checked is shown only in part
// ("ra•••@gmail.com"), so someone typing another person's mobile number never learns their email.
function visitor_public(array $v): array {
    $em = (string)($v['email'] ?? '');
    if ($em !== '' && empty($v['checked'])) $em = mask_email($em);
    return ['name' => $v['name'] ?? '', 'email' => $em, 'company' => $v['company'] ?? '', 'phone' => $v['phone'] ?? '',
            'checked' => !empty($v['checked'])];
}
function mask_email(string $em): string {
    $at = strrpos($em, '@');
    if ($at === false) return '';
    return substr($em, 0, min(2, $at)) . '•••' . substr($em, $at);
}
// adds or updates a visitor; $in: email, or key (the record's name: their email, or mobile_key() for a mobile-only
// visitor), name, company, phone, given_email (an email a mobile visitor typed: kept, not checked),
// via ('google'|'email'|'mobile'), checked, signin (count it)
function visitor_save(string $dataDir, array $in): array {
    return change_json($dataDir . '/visitors.json', function (array $all) use ($in) {
        $em  = strtolower(trim((string)($in['key'] ?? $in['email'] ?? '')));
        $byMobile = strncmp($em, 'm:', 2) === 0;
        $now = date('Y-m-d H:i:s');
        $v   = $all[$em] ?? ['id' => bin2hex(random_bytes(6)), 'email' => $byMobile ? '' : $em, 'first' => $now, 'signins' => 0, 'opened' => 0, 'downloads' => 0];
        foreach (['name' => 80, 'company' => 120, 'phone' => 30] as $k => $max) {
            if ($k === 'phone' && $byMobile && !empty($v['phone'])) continue;   // (their mobile is who they are: it stays)
            $val = clean_text($in[$k] ?? '', $max);
            if ($val !== '') $v[$k] = $val;
        }
        $given = strtolower(trim((string)($in['given_email'] ?? '')));
        if ($byMobile && $given !== '' && filter_var($given, FILTER_VALIDATE_EMAIL)) $v['email'] = cut($given, 0, 120);
        $v['key'] = $em;
        if (!empty($in['via']) && ($v['via'] ?? '') !== 'google') $v['via'] = $in['via'];   // once Google-checked, it stays so
        if (!empty($in['checked'])) $v['checked'] = true;
        if (!empty($in['signin'])) { $v['signins'] = (int)($v['signins'] ?? 0) + 1; $v['ip'] = get_client_ip(); }
        $v['last'] = $now;
        $all[$em] = $v;
        return [$all, $v];
    });
}
function visitor_get(string $dataDir, string $email): ?array {
    $all = json_decode((string)@file_get_contents($dataDir . '/visitors.json'), true);
    $v = is_array($all) ? ($all[strtolower($email)] ?? null) : null;
    return is_array($v) ? $v : null;
}
// what they did, counted on their record (the full story is in events.jsonl, with their email on every line)
function visitor_count(string $dataDir, string $email, string $type, array $cat): void {
    change_json($dataDir . '/visitors.json', function (array $all) use ($email, $type, $cat) {
        if (!isset($all[$email])) return [null, null];
        $v = $all[$email];
        if ($type === 'download') $v['downloads'] = (int)($v['downloads'] ?? 0) + 1;
        else $v['opened'] = (int)($v['opened'] ?? 0) + 1;
        if (!empty($cat['title'])) $v['lastCat'] = cut((string)$cat['title'], 0, 200);
        $v['last'] = date('Y-m-d H:i:s');
        $all[$email] = $v;
        return [$all, null];
    });
}

// ---------- a catalogue by its id (the team's uploads first, then the hub's own list) ----------
function find_catalog(string $id, string $customFile, string $baseDir): ?array {
    if ($id === '') return null;
    foreach (load_custom_catalogs($customFile) as $c) if (($c['id'] ?? '') === $id) return $c;
    $base = json_decode((string)@file_get_contents($baseDir . '/catalogs.json'), true);
    if (is_array($base)) foreach ($base as $c) if (is_array($c) && ($c['id'] ?? '') === $id) return $c;
    return null;
}

// ---------- sending an email (SMTP, straight to the mailbox's own mail server) ----------
function mime_words(string $s): string { return preg_match('/[^\x20-\x7E]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s; }
// [ok, a plain-words reason when it failed]
function smtp_send(array $m, string $to, string $subject, string $html, string $text, array $headers = []): array {
    if (!filter_var($to, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $to . $subject)) return [false, 'Not a valid email address'];
    $remote = ($m['secure'] === 'ssl' ? 'ssl://' : 'tcp://') . $m['host'] . ':' . $m['port'];
    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $m['host'], 'SNI_enabled' => true]]);
    $fp = @stream_socket_client($remote, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) return [false, 'connect'];
    stream_set_timeout($fp, 20);
    $answer = function () use ($fp): string {
        $all = '';
        while (($line = fgets($fp, 2048)) !== false) { $all .= $line; if (strlen($line) < 4 || $line[3] !== '-') break; }
        return $all;
    };
    $say = function (string $line, array $want) use ($fp, $answer): string {
        if ($line !== '') fwrite($fp, $line . "\r\n");
        $r = $answer();
        if (!in_array((int)substr($r, 0, 3), $want, true)) throw new RuntimeException(trim($r) !== '' ? trim($r) : 'no answer');
        return $r;
    };
    try {
        $say('', [220]);
        $me = 'catalog.jinharsh.com';
        $say('EHLO ' . $me, [250]);
        if ($m['secure'] === 'tls') {
            $say('STARTTLS', [220]);
            if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new RuntimeException('tls');
            $say('EHLO ' . $me, [250]);
        }
        $say('AUTH LOGIN', [334]);
        $say(base64_encode($m['user']), [334]);
        $say(base64_encode($m['pass']), [235]);
        $say('MAIL FROM:<' . $m['from'] . '>', [250]);
        $say('RCPT TO:<' . $to . '>', [250, 251]);
        $say('DATA', [354]);
        $b = 'b' . bin2hex(random_bytes(8));
        $head = array_merge([
            'Date: ' . date('r'),
            'From: ' . mime_words($m['name']) . ' <' . $m['from'] . '>',
            'To: <' . $to . '>',
            'Reply-To: ' . $m['from'],
            'Subject: ' . mime_words($subject),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . (substr(strrchr($m['from'], '@') ?: '@jinharsh.com', 1)) . '>',
            'MIME-Version: 1.0',
        ], $headers, ['Content-Type: multipart/alternative; boundary="' . $b . '"']);
        $body = implode("\r\n", $head) . "\r\n\r\n"
            . "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
            . "--$b\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
            . "--$b--\r\n";
        fwrite($fp, $body . ".\r\n");   // (base64 lines never start with a dot)
        $say('', [250]);
        try { $say('QUIT', [221]); } catch (Throwable $e) { /* sent already */ }
        return [true, ''];
    } catch (Throwable $e) {
        return [false, $e->getMessage()];
    } finally {
        @fclose($fp);
    }
}
// what went wrong, in words the team can act on (Settings → Send a test email)
function mail_problem(string $raw): string {
    if ($raw === 'connect') return "This website's server could not reach the mail server. The hosting company may block sending email from it: then use an email service instead (ask us).";
    if (preg_match('/^53[45]/', $raw)) return 'The mail server refused the sign-in. Check the mailbox address and the 16-letter app password (made in that Google account under Security → App passwords).';
    if (preg_match('/^55[0-4]/', $raw)) return 'The mail server would not take this email: ' . cut($raw, 0, 160);
    return 'Could not send the email (' . cut($raw, 0, 160) . ').';
}

// ---------- the emails ----------
function mail_page(string $title, string $inner, string $foot): string {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    return '<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1d1d1f">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f2;padding:24px 12px"><tr><td align="center">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px">'
        . '<tr><td style="font-size:13px;color:#6e6e73;padding-bottom:14px">Jinharsh Industrial Solutions</td></tr>'
        . '<tr><td style="font-size:22px;font-weight:600;line-height:1.3;padding-bottom:14px">' . $e($title) . '</td></tr>'
        . '<tr><td style="font-size:15px;line-height:1.6">' . $inner . '</td></tr></table>'
        . '<p style="max-width:520px;font-size:12px;line-height:1.5;color:#86868b;margin:16px auto 0">' . $foot . '</p>'
        . '</td></tr></table></body></html>';
}
function mail_button(string $href, string $label, bool $main = true): string {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    return '<a href="' . $e($href) . '" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:600;font-size:15px;'
        . ($main ? 'background:#e8590c;color:#ffffff' : 'background:#f2f2f2;color:#1d1d1f') . '">' . $e($label) . '</a>';
}
function first_name(string $name): string { $p = preg_split('/\s+/', trim($name)); return $p && $p[0] !== '' ? $p[0] : 'there'; }

function send_code_mail(array $m, string $email, string $name, string $pin): array {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    $shown = substr($pin, 0, 3) . ' ' . substr($pin, 3);
    $html = mail_page('Your code: ' . $shown,
        '<p style="margin:0 0 14px">Hello ' . $e(first_name($name)) . ', welcome to Jinharsh. Type this code on the catalogue page and every catalogue opens for you:</p>'
        . '<p style="margin:0 0 14px;font-size:32px;font-weight:700;letter-spacing:6px">' . $e($shown) . '</p>'
        . '<p style="margin:0;color:#6e6e73">It works for ' . CODE_MINUTES . ' minutes. If you did not ask for it, you can ignore this email.</p>',
        'You asked for this code on catalog.jinharsh.com.');
    $text = "Hello " . first_name($name) . ",\n\nYour Jinharsh code is $shown. Type it on the catalogue page and every catalogue opens for you.\nIt works for " . CODE_MINUTES . " minutes. If you did not ask for it, you can ignore this email.\n\nJinharsh Industrial Solutions";
    return smtp_send($m, $email, "$shown is your Jinharsh code", $html, $text);
}
function send_catalog_mail(array $config, array $m, array $v, array $cat): array {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    $site = public_url($config);
    $open = $site . '/?cat=' . rawurlencode((string)$cat['id']) . '&src=email&v=' . rawurlencode(visitor_ticket($config, 'in', $v['email'], 30));
    $ask  = $site . '/?cat=' . rawurlencode((string)$cat['id']) . '&src=email&ask=1';
    $stop = $site . '/hub/api.php?action=visitor_stop&t=' . rawurlencode(visitor_ticket($config, 'stop', $v['email'], 3650));
    $title = (string)$cat['title'];
    $html = mail_page('Here is your catalogue, ' . first_name($v['name'] ?? ''),
        '<p style="margin:0 0 6px">Thank you for your interest in</p>'
        . '<p style="margin:0 0 16px;font-size:17px;font-weight:600">' . $e($title) . (!empty($cat['brand']) ? ' <span style="color:#6e6e73;font-weight:400">· ' . $e($cat['brand']) . '</span>' : '') . '</p>'
        . '<p style="margin:0 0 10px">Keep this email: the button opens it any time, on any phone or computer.</p>'
        . mail_button($open, 'Open the catalogue') . mail_button($ask, 'Ask for price or stock', false)
        . '<p style="margin:16px 0 0;color:#6e6e73">Need prices, stock or delivery times? Just reply to this email and our team will help.</p>',
        'You got this because you opened this catalogue on catalog.jinharsh.com. <a href="' . $e($stop) . '" style="color:#86868b">Stop these emails</a>.');
    $text = "Hello " . first_name($v['name'] ?? '') . ",\n\nThank you for your interest in $title.\nOpen it any time: $open\n\nNeed prices, stock or delivery times? Just reply to this email.\n\nJinharsh Industrial Solutions\n\nStop these emails: $stop";
    return smtp_send($m, $v['email'], 'Your catalogue: ' . $title, $html, $text,
        ['List-Unsubscribe: <' . $stop . '>', 'List-Unsubscribe-Post: List-Unsubscribe=One-Click']);
}
// the catalogue they are looking at, by email: once per catalogue per MAIL_GAP_HOURS, at most MAIL_PER_DAY a day, never
// after "stop these emails". Sent after the page has had its answer, so nobody waits for the mail server.
function maybe_mail_catalog(array $config, string $dataDir, string $email, array $cat): void {
    $m = mail_settings($config);
    if (!$m || empty($cat['id']) || empty($cat['title'])) return;
    $id = (string)$cat['id'];
    $v = change_json($dataDir . '/visitors.json', function (array $all) use ($email, $id) {
        $v = $all[$email] ?? null;
        if (!$v || !empty($v['no_mail']) || empty($v['checked'])) return [null, null];
        $now = time();
        $sent = array_filter((array)($v['mailed'] ?? []), fn($t) => $now - (int)$t < 86400 * 2);
        if (isset($sent[$id]) && $now - (int)$sent[$id] < 3600 * MAIL_GAP_HOURS) return [null, null];
        if (count(array_filter($sent, fn($t) => $now - (int)$t < 86400)) >= MAIL_PER_DAY) return [null, null];
        $sent[$id] = $now;
        $v['mailed'] = $sent;
        $all[$email] = $v;
        return [$all, $v];
    });
    if (!$v) return;
    finish_response();
    [$ok, $why] = send_catalog_mail($config, $m, $v, $cat);
    if (!$ok) @file_put_contents($dataDir . '/mail-errors.log', date('Y-m-d H:i:s') . " catalogue to {$email}: " . cut($why, 0, 300) . "\n", FILE_APPEND | LOCK_EX);
}
// ---------- the thank-you email, sent by the contact@ mailbox's Apps Script ----------
// Emails wait in mail-queue.json (records folder) until the script collects them (every minute). A person gets one
// thank-you per THANKS_GAP_DAYS; at most THANKS_PER_IP an hour from one place and THANKS_PER_DAY in all (so the form
// can never be used to flood someone's inbox).
const THANKS_GAP_DAYS = 30;
const THANKS_PER_IP   = 6;
const THANKS_PER_DAY  = 400;
const MAILER_DEFAULT  = 'contact@jinharsh.com';
const THANKS_REPLY    = 'sales.gujarat@jinharsh.com';   // the email visitors write to (and where their replies go)
const THANKS_PHONE    = '+91 90826 80510';              // the number they call or WhatsApp
const THANKS_DIAL     = '919082680510';
function mailer_email(array $config): string {
    $e = strtolower(trim((string)($config['mailer_email'] ?? '')));
    return filter_var($e, FILTER_VALIDATE_EMAIL) ? $e : MAILER_DEFAULT;
}
function mailer_state(string $dataDir): array {
    $s = json_decode((string)@file_get_contents($dataDir . '/mailer.json'), true);
    return is_array($s) ? $s : [];
}
function mailer_on(string $dataDir): bool { return !empty(mailer_state($dataDir)['key']); }
// the script sends its key in the X-Mailer-Key header; only its fingerprint is kept here
function mailer_key_ok(string $dataDir): bool {
    $k = (string)($_SERVER['HTTP_X_MAILER_KEY'] ?? '');
    $h = (string)(mailer_state($dataDir)['key'] ?? '');
    return strlen($k) >= 32 && $h !== '' && hash_equals($h, hash('sha256', $k));
}
// for the Team Portal: is the mailer connected, when did it last look in, how much has it sent
function mailer_status(string $dataDir, array $config): array {
    $s = mailer_state($dataDir);
    $q = json_decode((string)@file_get_contents($dataDir . '/mail-queue.json'), true);
    return ['on' => !empty($s['key']), 'email' => (string)($s['email'] ?? mailer_email($config)), 'since' => (string)($s['since'] ?? ''),
            'seen' => (string)($s['seen'] ?? ''), 'sent' => (int)($s['sent'] ?? 0), 'waiting' => is_array($q) ? count((array)($q['jobs'] ?? [])) : 0,
            'error' => (string)($s['error'] ?? '')];
}

function thanks_mail(array $config, array $v, ?array $cat): array {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    $site = public_url($config);
    $first = first_name((string)($v['name'] ?? ''));
    $stop = $site . '/hub/api.php?action=visitor_stop&t=' . rawurlencode(visitor_ticket($config, 'stop', visitor_key_of($v), 3650));
    $font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    $btn = fn($href, $label, $bg, $fg, $line = '') => '<a href="' . $e($href) . '" style="display:inline-block;margin:5px 4px;padding:12px 18px;border-radius:999px;background:' . $bg . ';color:' . $fg
        . ';text-decoration:none;font-weight:700;font-size:15px;' . ($line ? 'border:1px solid ' . $line . ';' : '') . $font . '">' . $label . '</a>';
    $wa = 'https://wa.me/' . THANKS_DIAL . '?text=' . rawurlencode('Hello Jinharsh, this is ' . trim((string)($v['name'] ?? '')) . '. ' . ($cat ? 'I saw the ' . $cat['title'] . ' catalogue.' : 'I visited your catalogue site.'));
    $catBox = '';
    if ($cat && !empty($cat['id'])) {
        $open = $site . '/?cat=' . rawurlencode((string)$cat['id']) . '&src=thanks';
        $ask  = $site . '/?cat=' . rawurlencode((string)$cat['id']) . '&src=thanks&ask=1';
        $catBox = '<tr><td style="padding:8px 24px 4px">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff6ec;border:1px solid #ffe0c2;border-radius:18px">'
            . '<tr><td width="62" valign="top" style="padding:18px 0 16px 18px"><div style="width:46px;height:46px;border-radius:14px;background:#f47920;text-align:center;line-height:46px;font-size:24px">&#128216;</div></td>'
            . '<td style="padding:16px 16px 14px 14px;' . $font . '">'
            . '<div style="font-size:11px;font-weight:800;letter-spacing:1.4px;color:#d9620f;text-transform:uppercase">The catalogue you opened</div>'
            . '<div style="font-size:17px;font-weight:700;color:#1d1d1f;line-height:1.35;margin:4px 0 2px">' . $e($cat['title']) . '</div>'
            . (!empty($cat['brand']) ? '<div style="font-size:14px;color:#6e6e73">' . $e($cat['brand']) . '</div>' : '')
            . '<div style="margin-top:10px;margin-left:-4px">' . $btn($open, 'Open it again', '#f47920', '#ffffff') . $btn($ask, 'Ask for price or stock', '#ffffff', '#1d1d1f', '#ffd2ad') . '</div>'
            . '</td></tr></table></td></tr>';
    }
    $promise = fn($icon, $bold, $rest) => '<tr><td width="40" valign="top" style="padding:7px 0;font-size:21px;line-height:26px">' . $icon . '</td>'
        . '<td style="padding:7px 0;' . $font . ';font-size:15px;line-height:1.55;color:#3a3a3c"><b style="color:#1d1d1f">' . $bold . '</b> ' . $rest . '</td></tr>';
    $html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>Thank you from Jinharsh</title></head>'
        . '<body style="margin:0;padding:0;background:#f6eee5">'
        . '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Thank you for visiting Jinharsh, ' . $e($first) . '! A little note from all of us.</div>'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6eee5"><tr><td align="center" style="padding:22px 10px 28px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden">'
        . '<tr><td style="padding:0;line-height:0"><img src="cid:thanks" width="600" alt="Thank you! We are so happy you visited Jinharsh" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>'
        . '<tr><td style="padding:26px 28px 6px;' . $font . ';color:#1d1d1f">'
        . '<p style="margin:0 0 12px;font-size:21px;font-weight:800">Dear ' . $e($first) . ',</p>'
        . '<p style="margin:0 0 12px;font-size:16px;line-height:1.65">Thank you so much for visiting us and for your interest in Jinharsh. It truly made our day! &#127881;</p>'
        . '<p style="margin:0 0 6px;font-size:16px;line-height:1.65">Whatever your plant needs next, we would love to help you get it, quickly and without any fuss.</p>'
        . '</td></tr>'
        . $catBox
        . '<tr><td style="padding:16px 28px 2px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
        . $promise('&#9989;', 'Genuine products', 'from the world&rsquo;s leading brands.')
        . $promise('&#9889;', 'Quick quotes', 'on price, stock and delivery.')
        . $promise('&#129309;', 'A friendly team', 'just one reply away: simply answer this email.')
        . '</table></td></tr>'
        . '<tr><td align="center" style="padding:14px 18px 4px">'
        . $btn($wa, '&#128172; WhatsApp us', '#25d366', '#ffffff') . $btn('tel:+' . THANKS_DIAL, '&#128222; Call us', '#1e88e5', '#ffffff')
        . $btn('mailto:' . THANKS_REPLY . '?subject=' . rawurlencode('Enquiry from ' . trim((string)($v['name'] ?? ''))), '&#9993;&#65039; Email us', '#1d1d1f', '#ffffff')
        . $btn($site, '&#128218; All catalogues', '#f2f2f2', '#1d1d1f')
        . '</td></tr>'
        . '<tr><td style="padding:20px 18px 0;line-height:0"><img src="cid:regards" width="520" alt="Best regards, Team Jinharsh" style="display:block;width:100%;max-width:520px;height:auto;border:0"></td></tr>'
        . '<tr><td style="padding:4px 28px 26px;' . $font . ';font-size:13px;line-height:1.65;color:#6e6e73">'
        . '76/78 Nagdevi Street, Ground Floor, Mumbai 400003<br>'
        . '<a href="tel:+' . THANKS_DIAL . '" style="color:#3a3a3c;text-decoration:none;font-weight:600">' . THANKS_PHONE . '</a> &middot; '
        . '<a href="mailto:' . THANKS_REPLY . '" style="color:#3a3a3c;text-decoration:none;font-weight:600">' . THANKS_REPLY . '</a><br>'
        . '<a href="https://www.jinharsh.com" style="color:#d9620f;text-decoration:none;font-weight:600">www.jinharsh.com</a>'
        . '</td></tr></table>'
        . '<p style="max-width:560px;margin:16px auto 0;' . $font . ';font-size:12px;line-height:1.5;color:#9a8f86">You got this because you signed in on catalog.jinharsh.com. '
        . '<a href="' . $e($stop) . '" style="color:#9a8f86">Stop these emails</a>.</p>'
        . '</td></tr></table></body></html>';
    $text = "Dear $first,\n\nThank you so much for visiting us and for your interest in Jinharsh. It truly made our day!\n\n"
        . ($cat && !empty($cat['id']) ? "The catalogue you opened: {$cat['title']}\nOpen it again: $site/?cat=" . rawurlencode((string)$cat['id']) . "&src=thanks\n\n" : '')
        . "Whatever your plant needs next, we would love to help: genuine products from the world's leading brands, quick quotes on price, stock and delivery, and a friendly team just one reply away.\n\n"
        . "WhatsApp: https://wa.me/" . THANKS_DIAL . "\nCall: " . THANKS_PHONE . "\nEmail: " . THANKS_REPLY . "\nAll catalogues: $site\n\n"
        . "Best regards,\nTeam Jinharsh\nJinharsh Industrial Solutions Pvt. Ltd.\n76/78 Nagdevi Street, Ground Floor, Mumbai 400003\nwww.jinharsh.com\n\nStop these emails: $stop";
    return ['subject' => 'Thank you, ' . $first . '! 🎉 A little note from Jinharsh', 'html' => $html, 'text' => $text,
            'inline' => ['thanks' => $site . '/hub/assets/mail/thanks.gif', 'regards' => $site . '/hub/assets/mail/regards.gif'], 'reply_to' => THANKS_REPLY];
}

// a mobile visitor who typed their email: one thank-you email, queued for the contact@ script
function maybe_thank(array $config, string $dataDir, array $v, ?array $cat): string {
    $to = strtolower((string)($v['email'] ?? ''));
    if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL) || !empty($v['no_mail'])) return 'no email';
    if (!mailer_on($dataDir)) return 'mailer not connected';
    $ip = get_client_ip();
    $why = change_json($dataDir . '/mail-thanked.json', function (array $all) use ($to, $ip) {
        $now = time();
        foreach ($all as $k => $t) if ($k !== '_ip' && $k !== '_day' && (!is_int($t) || $now - $t > 86400 * THANKS_GAP_DAYS)) unset($all[$k]);
        if (isset($all[$to])) return [null, 'already thanked'];
        $ips = (array)($all['_ip'] ?? []);
        foreach ($ips as $k => $list) { $ips[$k] = array_values(array_filter((array)$list, fn($t) => $now - (int)$t < 3600)); if (!$ips[$k]) unset($ips[$k]); }
        if (count($ips[$ip] ?? []) >= THANKS_PER_IP) return [null, 'too many from this place'];
        $day = (array)($all['_day'] ?? []);
        if (($day['d'] ?? '') !== date('Y-m-d')) $day = ['d' => date('Y-m-d'), 'n' => 0];
        if ((int)$day['n'] >= THANKS_PER_DAY) return [null, 'daily limit'];
        $ips[$ip] = array_merge($ips[$ip] ?? [], [$now]);
        $day['n'] = (int)$day['n'] + 1;
        $all[$to] = $now; $all['_ip'] = $ips; $all['_day'] = $day;
        return [$all, ''];
    });
    if ($why !== '') return $why;
    $m = thanks_mail($config, $v, $cat);
    $job = ['id' => bin2hex(random_bytes(8)), 'to' => $to, 'name' => 'Jinharsh Industrial Solutions', 'kind' => 'thanks', 'who' => visitor_key_of($v),
            'subject' => $m['subject'], 'html' => $m['html'], 'text' => $m['text'], 'inline' => $m['inline'], 'reply_to' => $m['reply_to'], 'at' => time(), 'tries' => 0];
    change_json($dataDir . '/mail-queue.json', function (array $q) use ($job) {
        $jobs = array_values(array_filter((array)($q['jobs'] ?? []), fn($j) => is_array($j) && time() - (int)($j['at'] ?? 0) < 86400 * 3));
        if (count($jobs) >= 1000) return [null, null];
        $jobs[] = $job;
        return [['jobs' => $jobs], null];
    });
    change_json($dataDir . '/visitors.json', function (array $all) use ($v) {
        $k = visitor_key_of($v);
        if (!isset($all[$k])) return [null, null];
        $all[$k]['thanked'] = date('Y-m-d H:i:s');
        $all[$k]['thanks_sent'] = '';
        return [$all, null];
    });
    return 'queued';
}

function finish_response(): void {
    if (function_exists('fastcgi_finish_request')) { @fastcgi_finish_request(); return; }
    ignore_user_abort(true);
    @ob_end_flush();
    @flush();
}

// ---------- the PDFs of team uploads: locked while visitors sign in, given out by action=pdf ----------
function pdf_lock_file(string $baseDir): string { return dirname($baseDir) . '/hub-pdfs/.htaccess'; }
function pdf_lock(string $baseDir, bool $on): void {
    $f = pdf_lock_file($baseDir);
    if (!@is_dir(dirname($f))) return;
    if ($on && !@is_file($f)) {
        @file_put_contents($f, "# written by hub/api.php: while visitors sign in to read catalogues, these PDFs open only through api.php (action=pdf)\n"
            . "<FilesMatch \"\\.(pdf|PDF)$\">\nOrder allow,deny\nDeny from all\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n</FilesMatch>\n");
    } elseif (!$on && @is_file($f)) {
        @unlink($f);
    }
}
// where a team upload's PDF is on disk, or ''
function upload_pdf_path(array $c, string $baseDir, string $pdfDir): string {
    $url = strtok((string)($c['pdfUrl'] ?? ''), '?');
    if (strpos($url, '/hub-pdfs/') === 0) $p = dirname($baseDir) . '/hub-pdfs/' . basename($url);
    elseif (strpos($url, '/hub/pdfs/') === 0) $p = $pdfDir . '/' . basename($url);
    else return '';
    return (substr($p, -4) === '.pdf' && @is_file($p)) ? $p : '';
}
// sends a file, or the piece of it asked for (Range: bytes=a-b), the way a plain web server would
function send_pdf_file(string $path, string $name, bool $download): void {
    $size = (int)@filesize($path);
    $mtime = (int)@filemtime($path);
    $etag = '"' . dechex($mtime) . '-' . dechex($size) . '"';
    if (function_exists('apache_setenv')) @apache_setenv('no-gzip', '1');
    @ini_set('zlib.output_compression', 'Off');
    while (ob_get_level() > 0) @ob_end_clean();
    header('Content-Type: application/pdf');
    header('Accept-Ranges: bytes');
    header('ETag: ' . $etag);
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
    header('Cache-Control: private, max-age=3600');
    header('Content-Disposition: ' . ($download ? 'attachment' : 'inline') . '; filename="' . preg_replace('/[^a-z0-9._-]/i', '', $name) . '"');
    $start = 0; $end = $size - 1;
    $range = (string)($_SERVER['HTTP_RANGE'] ?? '');
    $ifRange = (string)($_SERVER['HTTP_IF_RANGE'] ?? '');
    if ($range !== '' && ($ifRange === '' || $ifRange === $etag) && preg_match('/^bytes=(\d*)-(\d*)$/', trim($range), $r) && ($r[1] !== '' || $r[2] !== '')) {
        if ($r[1] === '') { $start = max(0, $size - (int)$r[2]); }
        else { $start = (int)$r[1]; if ($r[2] !== '') $end = min($size - 1, (int)$r[2]); }
        if ($start > $end || $start >= $size) {
            http_response_code(416);
            header('Content-Range: bytes */' . $size);
            return;
        }
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
    }
    $len = $end - $start + 1;
    header('Content-Length: ' . $len);
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') return;
    $fh = @fopen($path, 'rb');
    if (!$fh) return;
    fseek($fh, $start);
    while ($len > 0 && !connection_aborted()) {
        $chunk = fread($fh, (int)min(1048576, $len));
        if ($chunk === false || $chunk === '') break;
        echo $chunk;
        $len -= strlen($chunk);
        flush();
    }
    fclose($fh);
}

// ---------- the actions ----------
// returns true when it answered the request (api.php then stops)
function visitor_action(string $action, array $config, string $dataDir, string $baseDir, string $pdfDir, string $customFile, string $configFile): bool {
    $json = function (int $code, array $out): bool { http_response_code($code); echo json_encode($out, JSON_UNESCAPED_SLASHES); return true; };
    switch ($action) {

    case 'visitor_me': {
        // the page asks once when it opens: is sign-in on, how many pages are free, and who this is (if signed in)
        header('Cache-Control: no-store');
        $s = visitor_from_request($config);
        $v = $s ? visitor_get($dataDir, (string)$s['email']) : null;
        if ($s && !$v) visitor_cookie(null);   // (their record is gone: signed out)
        return $json(200, ['ok' => true, 'gate' => gate_on($config), 'free' => free_pages($config),
            'google' => visitor_google_client($config),
            'codes' => mail_settings($config) !== null, 'me' => $v ? visitor_public($v) : null]);
    }

    case 'visitor_google': {
        // "Continue with Google": Google tells us their name and (checked) email
        $body = read_json_body();
        $idToken = trim((string)($body['credential'] ?? ''));
        if ($idToken === '' || strlen($idToken) > 4096) return $json(400, ['ok' => false, 'error' => 'Google did not send a sign-in. Please try again.']);
        $ctx = stream_context_create(['http' => ['timeout' => 6, 'ignore_errors' => true]]);
        $resp = @file_get_contents('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken), false, $ctx);
        $info = $resp ? json_decode($resp, true) : null;
        $client = visitor_google_client($config);
        if ($client === '') return $json(400, ['ok' => false, 'error' => 'Please sign in with your name and email.']);
        $email = strtolower(trim((string)($info['email'] ?? '')));
        $checked = ($info['email_verified'] ?? '') === 'true' || ($info['email_verified'] ?? false) === true;
        if (!is_array($info) || ($info['aud'] ?? '') !== $client || !$checked || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $json(401, ['ok' => false, 'error' => 'Google sign-in did not work. Please try again, or use your email.']);
        }
        $v = visitor_save($dataDir, ['email' => $email, 'name' => (string)($info['name'] ?? ''), 'via' => 'google', 'checked' => true, 'signin' => true]);
        visitor_cookie(visitor_token($config, $v));
        $json(200, ['ok' => true, 'me' => visitor_public($v), 'ask_company' => empty($v['company'])]);
        $cat = find_catalog(substr((string)($body['code'] ?? ''), 0, 120), $customFile, $baseDir);
        if ($cat) maybe_mail_catalog($config, $dataDir, $email, $cat);
        return true;
    }

    case 'visitor_start': {
        // While the site has no mailbox: their name and mobile number, and they are straight in (nothing is checked:
        // quick, for a busy exhibition stand). With a mailbox: name, email, company, phone, and we email a 6-digit code
        // (if our email fails, they are let in anyway, marked "email not checked", so nobody is ever stuck because of us).
        $body  = read_json_body();
        if (!empty($body['website'])) return $json(200, ['ok' => true, 'sent' => true]);   // (the hidden field only robots fill in)
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $name  = clean_text($body['name'] ?? '', 80);
        if ($name === '') return $json(400, ['ok' => false, 'error' => 'Please add your name.', 'field' => 'name']);
        $m = mail_settings($config);
        if (!$m && ($email === '' || trim((string)($body['phone'] ?? '')) !== '')) {
            // name + mobile (+ their email if they like: then a thank-you email goes out from contact@)
            $mobile = clean_mobile($body['phone'] ?? '');
            if ($mobile === '') return $json(400, ['ok' => false, 'error' => 'Please check your mobile number.', 'field' => 'phone']);
            if ($email !== '' && (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120)) return $json(400, ['ok' => false, 'error' => 'Please check your email address.', 'field' => 'email']);
            $v = visitor_save($dataDir, ['key' => mobile_key($mobile), 'name' => $name, 'phone' => $mobile, 'given_email' => $email, 'via' => 'mobile', 'signin' => true]);
            visitor_cookie(visitor_token($config, $v));
            // (their own answer shows the email they just typed in full; later visits show it only in part)
            $json(200, ['ok' => true, 'me' => ['email' => $email] + visitor_public($v), 'thanks' => $email !== '' && mailer_on($dataDir)]);
            if ($email !== '') maybe_thank($config, $dataDir, $v, find_catalog(substr((string)($body['code'] ?? ''), 0, 120), $customFile, $baseDir));
            return true;
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) return $json(400, ['ok' => false, 'error' => 'Please check your email address.', 'field' => 'email']);
        $who = ['email' => $email, 'name' => $name, 'company' => clean_text($body['company'] ?? '', 120), 'phone' => clean_text($body['phone'] ?? '', 30)];
        if (!$m) {
            $v = visitor_save($dataDir, $who + ['via' => 'email', 'signin' => true]);
            visitor_cookie(visitor_token($config, $v));
            return $json(200, ['ok' => true, 'me' => visitor_public($v)]);
        }
        $ip = get_client_ip();
        $pin = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $orGoogle = visitor_google_client($config) !== '' ? ', or continue with Google.' : '.';
        $why = change_json($dataDir . '/visitor-codes.json', function (array $all) use ($email, $ip, $pin, $who, $body, $orGoogle) {
            $now = time();
            foreach ($all as $k => $c) if ($k !== '_ip' && (!is_array($c) || $now - (int)($c['at'] ?? 0) > 3600 * 2)) unset($all[$k]);
            $ips = (array)($all['_ip'] ?? []);
            foreach ($ips as $k => $list) { $ips[$k] = array_values(array_filter((array)$list, fn($t) => $now - (int)$t < 3600)); if (!$ips[$k]) unset($ips[$k]); }
            $mine = array_values(array_filter((array)($all[$email]['sends'] ?? []), fn($t) => $now - (int)$t < 3600));
            if (count($mine) >= 4) return [null, 'Too many codes for this email. Please try again in an hour' . $orGoogle];
            if ($mine && $now - max($mine) < 25) return [null, 'A code is already on its way. Please check your inbox (and the spam folder).'];
            if (count($ips[$ip] ?? []) >= 15) return [null, 'Too many tries from here. Please try again later' . $orGoogle];
            $mine[] = $now;
            $ips[$ip] = array_merge($ips[$ip] ?? [], [$now]);
            $all['_ip'] = $ips;
            $all[$email] = ['h' => password_hash($pin, PASSWORD_DEFAULT), 'exp' => $now + 60 * CODE_MINUTES, 'tries' => 0, 'at' => $now, 'sends' => $mine,
                            'who' => $who, 'code' => substr((string)($body['code'] ?? ''), 0, 120)];
            return [$all, ''];
        });
        if ($why !== '') return $json(429, ['ok' => false, 'error' => $why]);
        [$ok, $raw] = send_code_mail($m, $email, $name, $pin);
        if (!$ok) {
            @file_put_contents($dataDir . '/mail-errors.log', date('Y-m-d H:i:s') . " code to {$email}: " . cut($raw, 0, 300) . "\n", FILE_APPEND | LOCK_EX);
            // our email is not working right now: let them in rather than leave them stuck (email not checked)
            $v = visitor_save($dataDir, $who + ['via' => 'email', 'signin' => true]);
            visitor_cookie(visitor_token($config, $v));
            return $json(200, ['ok' => true, 'me' => visitor_public($v)]);
        }
        return $json(200, ['ok' => true, 'sent' => true, 'email' => $email]);
    }

    case 'visitor_verify': {
        // the 6-digit code from the email
        $body  = read_json_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $pin   = preg_replace('/\D/', '', (string)($body['pin'] ?? ''));
        $res = change_json($dataDir . '/visitor-codes.json', function (array $all) use ($email, $pin) {
            $c = $all[$email] ?? null;
            if (!is_array($c) || time() > (int)($c['exp'] ?? 0)) return [null, ['bad' => 'This code has run out. Please ask for a new one.']];
            if ((int)($c['tries'] ?? 0) >= 6) return [null, ['bad' => 'Too many wrong codes. Please ask for a new one.']];
            if (strlen($pin) !== 6 || !password_verify($pin, (string)$c['h'])) {
                $c['tries'] = (int)($c['tries'] ?? 0) + 1;
                $all[$email] = $c;
                return [$all, ['bad' => 'That code is not right. Please check the email and try again.']];
            }
            $who = $c['who'] ?? ['email' => $email];
            $cat = (string)($c['code'] ?? '');
            unset($all[$email]);
            return [$all, ['who' => $who, 'cat' => $cat]];
        });
        if (!empty($res['bad'])) return $json(400, ['ok' => false, 'error' => $res['bad']]);
        $v = visitor_save($dataDir, (array)$res['who'] + ['email' => $email, 'via' => 'email', 'checked' => true, 'signin' => true]);
        visitor_cookie(visitor_token($config, $v));
        $json(200, ['ok' => true, 'me' => visitor_public($v)]);
        $cat = find_catalog(substr((string)($body['code'] ?? '') ?: (string)$res['cat'], 0, 120), $customFile, $baseDir);
        if ($cat) maybe_mail_catalog($config, $dataDir, $email, $cat);
        return true;
    }

    case 'visitor_link': {
        // "Open the catalogue" in one of our emails signs them in on whatever phone or computer opens it
        $body = read_json_body();
        $email = visitor_ticket_ok($config, (string)($body['ticket'] ?? ''), 'in');
        $v = $email ? visitor_get($dataDir, $email) : null;
        if (!$v) return $json(400, ['ok' => false, 'error' => 'This link has run out. Please sign in again.']);
        $v = visitor_save($dataDir, ['email' => $email, 'checked' => true, 'signin' => true]);
        visitor_cookie(visitor_token($config, $v));
        return $json(200, ['ok' => true, 'me' => visitor_public($v)]);
    }

    case 'visitor_update': {
        // "One last thing: your company?" after Google, or changes to their details
        $s = visitor_from_request($config);
        if (!$s) return $json(401, ['ok' => false, 'error' => 'Please sign in again.']);
        $body = read_json_body();
        $v = visitor_save($dataDir, ['email' => (string)$s['email'], 'company' => $body['company'] ?? '', 'phone' => $body['phone'] ?? '', 'name' => $body['name'] ?? '']);
        return $json(200, ['ok' => true, 'me' => visitor_public($v)]);
    }

    case 'visitor_out': {
        visitor_cookie(null);
        return $json(200, ['ok' => true]);
    }

    case 'visitor_stop': {
        // "Stop these emails" (the link at the bottom of our emails, and the mail apps' own unsubscribe button)
        $email = visitor_ticket_ok($config, (string)($_GET['t'] ?? ''), 'stop');
        if ($email) change_json($dataDir . '/visitors.json', function (array $all) use ($email) {
            if (!isset($all[$email])) return [null, null];
            $all[$email]['no_mail'] = true;
            return [$all, null];
        });
        header('Content-Type: text/html; charset=utf-8');
        echo '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jinharsh</title>'
            . '<body style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f4f4f2;margin:0;display:grid;place-items:center;min-height:100vh">'
            . '<div style="background:#fff;border-radius:16px;padding:28px;max-width:420px;margin:16px"><h1 style="font-size:20px;margin:0 0 10px">'
            . ($email ? 'Done: no more catalogue emails' : 'This link has run out') . '</h1><p style="color:#6e6e73;line-height:1.5;margin:0 0 16px">'
            . ($email ? 'We will not email you catalogues any more. You can still read every catalogue on our site.' : 'Reply to any of our emails and we will stop them for you.')
            . '</p><a href="/" style="color:#e8590c;font-weight:600;text-decoration:none">See all catalogues</a></div></body>';
        return true;
    }

    case 'pdf': {
        // a team upload's PDF: everyone while sign-in is off; signed-in visitors (and the team) while it is on
        $id = (string)($_GET['id'] ?? '');
        $c = preg_match('/^[a-z0-9][a-z0-9-]{0,150}$/', $id) ? find_catalog($id, $customFile, $baseDir) : null;
        $path = $c && !empty($c['is_custom']) ? upload_pdf_path($c, $baseDir, $pdfDir) : '';
        if ($path === '') return $json(404, ['ok' => false, 'error' => 'No such catalogue']);
        if (gate_on($config) && !visitor_from_request($config)) {
            $team = (string)($_SERVER['HTTP_X_TEAM_TOKEN'] ?? '');
            $s = $team !== '' ? verify_session($team, (string)$config['hmac_secret']) : null;
            if (!$s || ($s['role'] ?? '') === 'visitor') {
                header('Cache-Control: no-store');
                return $json(401, ['ok' => false, 'error' => 'signin']);
            }
        }
        send_pdf_file($path, $id . '.pdf', !empty($_GET['dl']));
        return true;
    }

    case 'members': {
        // the Team Portal: everyone who has signed in, newest first (&csv=1: as a spreadsheet)
        require_auth($config, 'uploader');
        $all = json_decode((string)@file_get_contents($dataDir . '/visitors.json'), true);
        $list = [];
        foreach ((is_array($all) ? $all : []) as $v) {
            if (!is_array($v) || (empty($v['email']) && empty($v['phone']))) continue;
            $list[] = ['name' => $v['name'] ?? '', 'email' => $v['email'], 'company' => $v['company'] ?? '', 'phone' => $v['phone'] ?? '',
                'via' => $v['via'] ?? '', 'checked' => !empty($v['checked']), 'first' => $v['first'] ?? '', 'last' => $v['last'] ?? '',
                'signins' => (int)($v['signins'] ?? 0), 'opened' => (int)($v['opened'] ?? 0), 'downloads' => (int)($v['downloads'] ?? 0),
                'lastCat' => $v['lastCat'] ?? '', 'no_mail' => !empty($v['no_mail']), 'thanked' => (string)($v['thanked'] ?? ''), 'thanks_sent' => (string)($v['thanks_sent'] ?? '')];
        }
        usort($list, fn($a, $b) => strcmp($b['last'], $a['last']));
        if (!empty($_GET['csv'])) {
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="jinharsh-signed-in-visitors-' . date('Ymd-His') . '.csv"');
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");   // (so Excel reads the names right)
            fputcsv($out, ['Name', 'Email', 'Company', 'Phone', 'Signed in with', 'Email checked', 'First seen (IST)', 'Last seen (IST)', 'Sign-ins', 'Catalogues opened', 'Downloads', 'Last catalogue', 'Stopped emails', 'Thank-you email sent (IST)']);
            foreach ($list as $r) fputcsv($out, [$r['name'], $r['email'], $r['company'], $r['phone'], ['google' => 'Google', 'mobile' => 'Mobile number'][$r['via']] ?? 'Email',
                $r['email'] === '' ? '' : ($r['checked'] ? 'Yes' : 'No'), $r['first'], $r['last'], $r['signins'], $r['opened'], $r['downloads'], $r['lastCat'], $r['no_mail'] ? 'Yes' : '', $r['thanks_sent']]);
            fclose($out);
            return true;
        }
        return $json(200, ['ok' => true, 'members' => $list, 'gate' => gate_on($config), 'free' => free_pages($config), 'mail' => mail_settings($config) !== null,
            'mailer' => mailer_status($dataDir, $config)]);
    }

    case 'mailer_hello': {
        // The contact@ script's setup(): it shows a Google sign-in token for its mailbox (ScriptApp.getIdentityToken)
        // and gets the key it uses from then on. Only the mailbox in config mailer_email (contact@jinharsh.com).
        header('Cache-Control: no-store');
        $body = read_json_body();
        $idToken = trim((string)($body['id_token'] ?? ''));
        if ($idToken === '' || strlen($idToken) > 4096) return $json(400, ['ok' => false, 'error' => 'No Google sign-in token was sent.']);
        $ctx = stream_context_create(['http' => ['timeout' => 8, 'ignore_errors' => true]]);
        $resp = @file_get_contents('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken), false, $ctx);
        $info = $resp ? json_decode($resp, true) : null;
        $who = strtolower(trim((string)($info['email'] ?? '')));
        $checked = ($info['email_verified'] ?? '') === 'true' || ($info['email_verified'] ?? false) === true;
        $want = mailer_email($config);
        if (!is_array($info) || !$checked || $who !== $want || (int)($info['exp'] ?? 0) < time()) {
            return $json(403, ['ok' => false, 'error' => 'Only the ' . $want . ' mailbox may send these emails' . ($who !== '' ? ' (this is ' . $who . ')' : '') . '.']);
        }
        $key = bin2hex(random_bytes(24));
        change_json($dataDir . '/mailer.json', function (array $s) use ($key, $who) {
            $s['key'] = hash('sha256', $key); $s['email'] = $who; $s['since'] = date('Y-m-d H:i:s'); $s['error'] = '';
            return [$s, null];
        });
        return $json(200, ['ok' => true, 'key' => $key, 'site' => public_url($config)]);
    }

    case 'mail_jobs': {
        // the script, every minute: the emails waiting to go (up to 20; each one is held for it for 10 minutes)
        header('Cache-Control: no-store');
        if (!mailer_key_ok($dataDir)) return $json(401, ['ok' => false, 'error' => 'Run setup again in the contact@ script.']);
        $now = time();
        $jobs = change_json($dataDir . '/mail-queue.json', function (array $q) use ($now) {
            $all = array_values(array_filter((array)($q['jobs'] ?? []), fn($j) => is_array($j) && $now - (int)($j['at'] ?? 0) < 86400 * 3));
            $out = [];
            foreach ($all as $i => $j) {
                if (count($out) >= 20) break;
                if (!empty($j['taken']) && $now - (int)$j['taken'] < 600) continue;
                $all[$i]['taken'] = $now;
                $out[] = ['id' => $j['id'], 'to' => $j['to'], 'name' => $j['name'], 'subject' => $j['subject'], 'html' => $j['html'], 'text' => $j['text'], 'inline' => (object)($j['inline'] ?? []), 'reply_to' => (string)($j['reply_to'] ?? '')];
            }
            return [['jobs' => $all], $out];
        });
        change_json($dataDir . '/mailer.json', function (array $s) { $s['seen'] = date('Y-m-d H:i:s'); return [$s, null]; });
        return $json(200, ['ok' => true, 'jobs' => $jobs ?: []]);
    }

    case 'mail_done': {
        // the script tells us what went out ({done: [{id, ok, error}]}); a failed one is tried again, five times at most
        if (!mailer_key_ok($dataDir)) return $json(401, ['ok' => false, 'error' => 'Run setup again in the contact@ script.']);
        $body = read_json_body();
        $res = [];
        foreach ((array)($body['done'] ?? []) as $d) if (is_array($d) && !empty($d['id'])) $res[(string)$d['id']] = $d;
        $sent = change_json($dataDir . '/mail-queue.json', function (array $q) use ($res, $dataDir) {
            $keep = []; $sent = [];
            foreach ((array)($q['jobs'] ?? []) as $j) {
                if (!is_array($j)) continue;
                $r = $res[(string)($j['id'] ?? '')] ?? null;
                if (!$r) { $keep[] = $j; continue; }
                if (!empty($r['ok'])) { $sent[] = $j; continue; }
                $j['tries'] = (int)($j['tries'] ?? 0) + 1; $j['taken'] = 0; $j['error'] = cut((string)($r['error'] ?? ''), 0, 300);
                @file_put_contents($dataDir . '/mail-errors.log', date('Y-m-d H:i:s') . " thank-you to {$j['to']}: {$j['error']}\n", FILE_APPEND | LOCK_EX);
                if ($j['tries'] < 5) $keep[] = $j;
            }
            return [['jobs' => $keep], $sent];
        });
        $sent = $sent ?: [];
        if ($sent) {
            change_json($dataDir . '/visitors.json', function (array $all) use ($sent) {
                foreach ($sent as $j) { $k = (string)($j['who'] ?? ''); if (isset($all[$k])) $all[$k]['thanks_sent'] = date('Y-m-d H:i:s'); }
                return [$all, null];
            });
        }
        $err = '';
        foreach ($res as $r) if (empty($r['ok'])) $err = cut((string)($r['error'] ?? ''), 0, 200);
        change_json($dataDir . '/mailer.json', function (array $s) use ($sent, $err) {
            $s['sent'] = (int)($s['sent'] ?? 0) + count($sent); $s['seen'] = date('Y-m-d H:i:s');
            if ($err !== '') $s['error'] = date('Y-m-d H:i') . ': ' . $err; elseif ($sent) $s['error'] = '';
            return [$s, null];
        });
        return $json(200, ['ok' => true, 'sent' => count($sent)]);
    }

    case 'mail_sample': {
        // setup() in the script: one thank-you email to the contact@ mailbox itself, so the team sees what visitors get
        header('Cache-Control: no-store');
        if (!mailer_key_ok($dataDir)) return $json(401, ['ok' => false, 'error' => 'Run setup again in the contact@ script.']);
        $to = (string)(mailer_state($dataDir)['email'] ?? mailer_email($config));
        $base = json_decode((string)@file_get_contents($baseDir . '/catalogs.json'), true);
        $cat = is_array($base) && isset($base[0]) && is_array($base[0]) ? $base[0] : null;
        $m = thanks_mail($config, ['name' => 'Friend', 'key' => 'sample'], $cat);
        return $json(200, ['ok' => true, 'job' => ['id' => 'sample', 'to' => $to, 'name' => 'Jinharsh Industrial Solutions', 'subject' => '[Sample] ' . $m['subject'],
            'html' => $m['html'], 'text' => $m['text'], 'inline' => (object)$m['inline'], 'reply_to' => $m['reply_to']]]);
    }

    case 'mail_test': {
        // Settings → Send a test email: to the admin who pressed it
        $user = require_auth($config, 'admin');
        $m = mail_settings($config);
        if (!$m) return $json(400, ['ok' => false, 'error' => 'Add the mailbox and its app password first, then save.']);
        $to = (string)($user['email'] ?? '');
        $html = mail_page('Email from the catalogue site works',
            '<p style="margin:0">This is a test from catalog.jinharsh.com. Visitors will get their codes and catalogues from <b>'
            . htmlspecialchars($m['from'], ENT_QUOTES, 'UTF-8') . '</b>.</p>', 'Sent from the Team Portal, Settings.');
        [$ok, $raw] = smtp_send($m, $to, 'Test email from the catalogue site', $html, "This is a test from catalog.jinharsh.com. Visitors will get their codes and catalogues from {$m['from']}.");
        if (!$ok) return $json(502, ['ok' => false, 'error' => mail_problem($raw)]);
        return $json(200, ['ok' => true, 'to' => $to]);
    }
    }
    return false;
}

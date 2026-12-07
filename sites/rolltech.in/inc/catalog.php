<?php
// Small helpers shared by the search page and the instant-search index.

// Collapse tabs, line breaks and double spaces.
function rt_clean($s) { return trim(preg_replace('/\s+/', ' ', (string)$s)); }

// Make a file path safe for a link (each folder name is encoded, the slashes stay).
function rt_url_path($p) { return implode('/', array_map('rawurlencode', explode('/', $p))); }

// The price list once named 188 Groz items "Hsn Code" (fixed in tools_data.php, 7 Dec 2026); should one come back, show "Groz <category>".
function rt_tool_name(array $p, array $cats): string
{
    return preg_match('/^\s*hsn code\s*$/i', (string)$p['name']) ? 'Groz ' . ($cats[$p['cat']] ?? 'item') : rt_clean($p['name']);
}

// Library shelves, in the order they are shown. Keys are the first folder name without its number ("1.0 Gearing" → Gearing).
const RT_LIB_SHELVES = [
    'Mounted Bearings'     => ['label' => 'Mounted bearings', 'icon' => 'bearing'],
    'Gearing'              => ['label' => 'Gearing',          'icon' => 'gear'],
    'Couplings'            => ['label' => 'Couplings',        'icon' => 'coupling'],
    'Conveyor Pulleys'     => ['label' => 'Conveyor pulleys', 'icon' => 'box'],
    'Industry'             => ['label' => 'Industries',       'icon' => 'bolt'],
    'Application Specific' => ['label' => 'Applications',     'icon' => 'wrench'],
    'Case Study'           => ['label' => 'Case studies',     'icon' => 'users'],
    'General'              => ['label' => 'General',          'icon' => 'book'],
];

/* The same matching as the search boxes on the pages: every word of the query starts a word in the text,
   or the query without spaces and dashes appears in it ("S-2000" finds "S2000 Installation"). */
function rt_text_hit(string $hay, string $q): bool
{
    $q = trim($q);
    if ($q === '') return true;
    $fold = function ($s) { return ' ' . trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower((string)$s))) . ' '; };
    $f = $fold($hay);
    $all = true;
    foreach (array_filter(explode(' ', trim($fold($q))), 'strlen') as $t) { if (strpos($f, ' ' . $t) === false) { $all = false; break; } }
    $sq = preg_replace('/[^a-z0-9]+/', '', strtolower($q));
    return $all || (strlen($sq) >= 3 && strpos(preg_replace('/[^a-z0-9]+/', '', strtolower($hay)), $sq) !== false);
}

// Drop "1.0 " style numbers in front of folder and file names.
function rt_unnumber(string $s): string { return trim(preg_replace('/^\d+(\.\d+)*\.?\s+/', '', trim($s))); }

/* The library list cleaned up for people: the same file listed twice (for example under "General" and under its
   own folder) is shown once, from its most specific folder; names lose numbering, ".pdf" and underscores;
   each file gets a shelf (first folder) and a sub-folder. */
function rt_library_docs(array $pdfs): array
{
    $best = [];
    foreach ($pdfs as $i => $p) {
        $key = strtolower(rt_clean($p['name'])) . '|' . $p['size'];
        $cat = (string)$p['cat'];
        $depth = substr_count($cat, '/') + (preg_match('/^\d/', $cat) ? 1 : 0);
        if (!isset($best[$key]) || $depth > $best[$key]['depth']) $best[$key] = ['i' => $i, 'depth' => $depth];
    }
    $keep = array_flip(array_column($best, 'i'));
    $out = [];
    foreach ($pdfs as $i => $p) {
        if (!isset($keep[$i])) continue;
        $parts = array_map('rt_unnumber', explode('/', (string)$p['cat']));
        $shelf = $parts[0] === 'CST and VGM' ? 'Gearing' : $parts[0];
        if (!isset(RT_LIB_SHELVES[$shelf])) $shelf = 'General';
        $sub = $parts[0] === 'CST and VGM' ? 'CST and VGM' : (string)($parts[1] ?? '');
        $name = rt_unnumber(rt_clean($p['name']));
        $name = preg_replace('/\.\s?pdf\b/i', '', $name);
        $name = preg_replace('/^Dodge-Dodge\b/i', 'Dodge', $name);
        $name = trim(preg_replace('/\s+/', ' ', str_replace('_', ' ', $name)));
        // spelling slips in the original file names
        $name = strtr($name, ['Torque-Arm 11' => 'Torque-Arm II', 'Reducerds' => 'Reducers', 'uppgrade' => 'upgrade']);
        $out[] = [
            'name'  => $name,
            'url'   => rt_url_path($p['path']),
            'type'  => (string)$p['type'],
            'size'  => (string)$p['size'],
            'shelf' => $shelf,
            'sub'   => $sub,
            'cat'   => (string)$p['cat'],
        ];
    }
    return $out;
}

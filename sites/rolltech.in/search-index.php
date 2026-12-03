<?php
// Everything the instant search needs, in one small JSON file (fetched only when someone opens search).
// d = Dodge products, t = Groz tools, l = library documents. Arrays instead of objects keep it small.
require_once __DIR__ . '/inc/catalog.php';
@include_once __DIR__ . '/products_data.php';
@include_once __DIR__ . '/tools_data.php';
@include_once __DIR__ . '/library_data.php';

$DODGE_CATALOG = $DODGE_CATALOG ?? [];
$CATEGORIES = $CATEGORIES ?? [];
$GROZ_TOOLS = $GROZ_TOOLS ?? [];
$GROZ_CATEGORIES = $GROZ_CATEGORIES ?? [];
$LIBRARY_PDFS = $LIBRARY_PDFS ?? [];

$out = ['d' => [], 't' => [], 'l' => []];
foreach ($DODGE_CATALOG as $p) {
    $out['d'][] = [
        (string)$p['sku'], rt_clean($p['name']), (string)$p['cat'], $CATEGORIES[$p['cat']] ?? '', (string)($p['subcat'] ?? ''),
        rt_clean(($p['desc'] ?? '') . ' ' . implode(' ', $p['features'] ?? [])),
    ];
}
foreach ($GROZ_TOOLS as $p) {
    $out['t'][] = [(string)$p['sku'], rt_tool_name($p, $GROZ_CATEGORIES), $GROZ_CATEGORIES[$p['cat']] ?? '', rt_clean($p['desc']), (string)$p['mrp'], (string)$p['image']];
}
foreach (rt_library_docs($LIBRARY_PDFS) as $p) {
    $where = (RT_LIB_SHELVES[$p['shelf']]['label'] ?? '') . ($p['sub'] !== '' ? ' · ' . $p['sub'] : '');
    $out['l'][] = [$p['name'], $p['url'], $p['type'] === 'Catalog' ? 'Catalogue' : $p['type'], $p['size'], $where];
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');
header('X-Content-Type-Options: nosniff');
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);

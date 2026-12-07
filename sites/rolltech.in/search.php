<?php
include 'header.php';
require_once __DIR__ . '/inc/catalog.php';
@include_once 'products_data.php';
@include_once 'tools_data.php';
@include_once 'library_data.php';

$DODGE_CATALOG = isset($DODGE_CATALOG) ? $DODGE_CATALOG : [];
$CATEGORIES = isset($CATEGORIES) ? $CATEGORIES : [];
$GROZ_TOOLS = isset($GROZ_TOOLS) ? $GROZ_TOOLS : [];
$GROZ_CATEGORIES = isset($GROZ_CATEGORIES) ? $GROZ_CATEGORIES : [];
$LIBRARY_PDFS = isset($LIBRARY_PDFS) ? $LIBRARY_PDFS : [];
$libDocs = rt_library_docs($LIBRARY_PDFS);

$q = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
$q = function_exists('mb_substr') ? mb_substr($q, 0, 80) : substr($q, 0, 80);
$showAllTools = isset($_GET['all']) && $_GET['all'] === 'tools';

/* Matching: every word must start a word in the item (so "type e" finds "Type E-Xtra"),
   or the whole query must appear inside the item once spaces and symbols are removed (so "chid412" finds "CHID/4/12"). */
function rt_fold($s) { return trim(strtolower(preg_replace('/[^a-z0-9]+/i', ' ', (string)$s))); }
function rt_squash($s) { return strtolower(preg_replace('/[^a-z0-9]+/i', '', (string)$s)); }

$tokens = $q === '' ? [] : array_values(array_filter(explode(' ', rt_fold($q)), 'strlen'));
$squashQ = rt_squash($q);

function rt_score($hay, $key, $tokens, $squashQ)
{
    if (!$tokens) return 0;
    $f = ' ' . rt_fold($hay) . ' ';
    $all = true;
    foreach ($tokens as $t) {
        if (strpos($f, ' ' . $t) === false) { $all = false; break; }
    }
    $squashHit = strlen($squashQ) >= 3 && strpos(rt_squash($hay), $squashQ) !== false;
    if (!$all && !$squashHit) return 0;
    $k = rt_squash($key);
    if ($k !== '' && $k === $squashQ) return 100;
    if ($k !== '' && strlen($squashQ) >= 2 && strpos($k, $squashQ) === 0) return 70;
    return $all ? 30 : 10;
}

function rt_hl($text, $tokens)
{
    $text = (string)$text;
    $toks = array_values(array_filter($tokens, function ($t) { return strlen($t) >= 2; }));
    if (!$toks) return htmlspecialchars($text);
    usort($toks, function ($a, $b) { return strlen($b) - strlen($a); });
    $re = '/(' . implode('|', array_map(function ($t) { return preg_quote($t, '/'); }, $toks)) . ')/i';
    $parts = preg_split($re, $text, -1, PREG_SPLIT_DELIM_CAPTURE);
    $out = '';
    foreach ($parts as $i => $p) { $out .= ($i % 2) ? '<mark>' . htmlspecialchars($p) . '</mark>' : htmlspecialchars($p); }
    return $out;
}

function rt_sort(&$rows) { usort($rows, function ($a, $b) { return $b['score'] <=> $a['score'] ?: $a['i'] <=> $b['i']; }); }

$dodge = $tools = $docs = [];
if ($tokens) {
    foreach ($DODGE_CATALOG as $i => $p) {
        $hay = implode(' ', [$p['sku'], $p['name'], $p['subcat'] ?? '', $p['desc'] ?? '', $CATEGORIES[$p['cat']] ?? '', implode(' ', $p['features'] ?? [])]);
        if ($s = rt_score($hay, $p['sku'], $tokens, $squashQ)) $dodge[] = ['score' => $s, 'i' => $i, 'p' => $p];
    }
    foreach ($GROZ_TOOLS as $i => $p) {
        $hay = implode(' ', [$p['sku'], $p['name'], $p['desc'], $GROZ_CATEGORIES[$p['cat']] ?? '']);
        if ($s = rt_score($hay, $p['sku'], $tokens, $squashQ)) $tools[] = ['score' => $s, 'i' => $i, 'p' => $p];
    }
    foreach ($libDocs as $i => $p) {
        $p['where'] = trim((RT_LIB_SHELVES[$p['shelf']]['label'] ?? '') . ($p['sub'] !== '' ? ' · ' . $p['sub'] : ''));
        $hay = implode(' ', [$p['name'], $p['where'], $p['type'] === 'Catalog' ? 'Catalogue' : $p['type']]);
        if ($s = rt_score($hay, $p['name'], $tokens, $squashQ)) $docs[] = ['score' => $s, 'i' => $i, 'p' => $p];
    }
    rt_sort($dodge); rt_sort($tools); rt_sort($docs);
}
$total = count($dodge) + count($tools) + count($docs);
$toolLimit = $showAllTools ? 400 : 30;
$catIcons = ['mounted' => 'bearing', 'gear' => 'gear', 'coupling' => 'coupling', 'iiot' => 'pulse'];
$suggest = ['Type E', 'Torque-Arm', 'Raptor', 'Grip-Tight', 'grease gun', 'torque wrench', 'MagnaGear', 'S-2000'];
?>

<section class="rt-pagehead rt-dark rt-gridbg">
  <div class="rt-wrap">
    <p class="rt-label">Search</p>
    <h1 class="rt-h2"><?= $q === '' ? 'Find a part, tool or manual.' : ($total ? $total . ' result' . ($total === 1 ? '' : 's') . ' for “' . htmlspecialchars($q) . '”' : 'Nothing found for “' . htmlspecialchars($q) . '”') ?></h1>
    <form class="rt-hsearch" action="search.php" method="get" role="search">
      <?= rt_icon('search') ?>
      <input type="search" name="q" value="<?= htmlspecialchars($q) ?>" placeholder="Part number, series, tool or manual" aria-label="Search" maxlength="80" <?= $q === '' ? 'autofocus' : '' ?>>
      <button class="rt-btn rt-btn--primary" type="submit" aria-label="Search"><?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></button>
    </form>
    <?php if ($total): ?>
    <div class="rt-chips">
      <?php if ($dodge): ?><a class="rt-chip" href="#dodge">Dodge products <span class="rt-chip__n"><?= count($dodge) ?></span></a><?php endif; ?>
      <?php if ($tools): ?><a class="rt-chip" href="#tools">Groz tools <span class="rt-chip__n"><?= count($tools) ?></span></a><?php endif; ?>
      <?php if ($docs): ?><a class="rt-chip" href="#docs">Library <span class="rt-chip__n"><?= count($docs) ?></span></a><?php endif; ?>
    </div>
    <?php else: ?>
    <div class="rt-chips">
      <span class="rt-chips__label">Try:</span>
      <?php foreach ($suggest as $s): ?><a class="rt-chip" href="search.php?q=<?= urlencode($s) ?>"><?= htmlspecialchars($s) ?></a><?php endforeach; ?>
    </div>
    <?php endif; ?>
  </div>
</section>

<div class="rt-wrap rt-results">
  <?php if ($q !== '' && !$total): ?>
  <div class="rt-empty">
    <p class="rt-h3">No matching parts, tools or documents.</p>
    <p class="rt-p">Check the spelling, try fewer words, or ask us. We source many items that are not listed here.</p>
    <div class="rt-chips">
      <a class="rt-btn rt-btn--primary rt-btn--sm" href="contact.php">Ask for this part</a>
      <a class="rt-btn rt-btn--line rt-btn--sm" href="tel:+918000104000"><?= rt_icon('phone') ?> +91 80001 04000</a>
    </div>
  </div>
  <?php endif; ?>

  <?php if ($dodge): ?>
  <section id="dodge">
    <div class="rt-group__head"><h2 class="rt-h3"><?= rt_icon('bearing') ?> Dodge products</h2><a class="rt-more" href="catalog.php">Catalog <?= rt_icon('arrow') ?></a></div>
    <div class="rt-rows">
      <?php foreach ($dodge as $r): $p = $r['p']; ?>
      <a class="rt-row" href="catalog.php?cat=<?= urlencode($p['cat']) ?>">
        <span class="rt-row__thumb"><?= rt_icon($catIcons[$p['cat']] ?? 'box', 'rt-i rt-i--lg') ?></span>
        <span>
          <span class="rt-row__title"><?= rt_hl($p['name'], $tokens) ?></span>
          <span class="rt-row__meta"><span class="rt-sku"><?= rt_hl($p['sku'], $tokens) ?></span><?= htmlspecialchars($CATEGORIES[$p['cat']] ?? '') ?><?= !empty($p['subcat']) ? ' · ' . htmlspecialchars($p['subcat']) : '' ?></span>
        </span>
        <span class="rt-row__go"><?= rt_icon('chevron') ?></span>
      </a>
      <?php endforeach; ?>
    </div>
  </section>
  <?php endif; ?>

  <?php if ($tools): ?>
  <section id="tools">
    <div class="rt-group__head"><h2 class="rt-h3"><?= rt_icon('wrench') ?> Groz tools</h2><a class="rt-more" href="tools.php">All Groz tools <?= rt_icon('arrow') ?></a></div>
    <div class="rt-rows">
      <?php foreach (array_slice($tools, 0, $toolLimit) as $r):
        $p = $r['p'];
        $name = rt_tool_name($p, $GROZ_CATEGORIES);
      ?>
      <a class="rt-row" href="tools.php?tool=<?= urlencode(rt_clean($p['sku'])) ?>#tools">
        <span class="rt-row__thumb"><?php if ((string)$p['image'] !== ''): ?><img src="<?= htmlspecialchars($p['image']) ?>" alt="" loading="lazy" decoding="async"><?php else: ?><?= rt_icon('wrench') ?><?php endif; ?></span>
        <span>
          <span class="rt-row__title"><?= rt_hl($name, $tokens) ?></span>
          <span class="rt-row__meta"><span class="rt-sku"><?= rt_hl($p['sku'], $tokens) ?></span><?= rt_hl(rt_clean($p['desc']), $tokens) ?></span>
        </span>
        <span class="rt-price"><small>MRP</small>₹<?= htmlspecialchars($p['mrp']) ?></span>
      </a>
      <?php endforeach; ?>
    </div>
    <?php if (count($tools) > $toolLimit): ?>
    <p class="rt-note">Showing <?= $toolLimit ?> of <?= count($tools) ?>. <a class="rt-more" href="search.php?q=<?= urlencode($q) ?>&amp;all=tools#tools">Show all <?= rt_icon('arrow') ?></a></p>
    <?php endif; ?>
  </section>
  <?php endif; ?>

  <?php if ($docs): ?>
  <section id="docs">
    <div class="rt-group__head"><h2 class="rt-h3"><?= rt_icon('book') ?> Technical library</h2><a class="rt-more" href="library.php?q=<?= urlencode($q) ?>#docs">Open library <?= rt_icon('arrow') ?></a></div>
    <div class="rt-rows">
      <?php foreach ($docs as $r): $p = $r['p']; ?>
      <a class="rt-row" href="<?= htmlspecialchars($p['url']) ?>" target="_blank" rel="noopener">
        <span class="rt-row__thumb"><?= rt_icon('file', 'rt-i rt-i--lg') ?></span>
        <span>
          <span class="rt-row__title"><?= rt_hl($p['name'], $tokens) ?></span>
          <span class="rt-row__meta"><?= $p['type'] === 'Catalog' ? 'Catalogue' : htmlspecialchars($p['type']) ?> · PDF <?= htmlspecialchars($p['size']) ?> · <?= rt_hl($p['where'], $tokens) ?></span>
        </span>
        <span class="rt-row__go"><?= rt_icon('download') ?></span>
      </a>
      <?php endforeach; ?>
    </div>
  </section>
  <?php endif; ?>

  <?php if ($q === ''): ?>
  <div class="rt-cards" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
    <a class="rt-card" href="catalog.php"><div class="rt-card__body"><span class="rt-card__kicker"><?= rt_icon('bearing') ?> Dodge</span><h2 class="rt-h3">Product catalog</h2><p class="rt-card__text">Bearings, gearing, couplings and sensors.</p><span class="rt-card__foot">Browse <?= rt_icon('arrow') ?></span></div></a>
    <a class="rt-card" href="tools.php"><div class="rt-card__body"><span class="rt-card__kicker"><?= rt_icon('wrench') ?> Groz</span><h2 class="rt-h3"><?= number_format(count($GROZ_TOOLS)) ?> tools with MRP</h2><p class="rt-card__text">Hand tools, lubrication, fluid handling and more.</p><span class="rt-card__foot">Browse <?= rt_icon('arrow') ?></span></div></a>
    <a class="rt-card" href="library.php"><div class="rt-card__body"><span class="rt-card__kicker"><?= rt_icon('book') ?> Library</span><h2 class="rt-h3"><?= count($libDocs) ?> documents</h2><p class="rt-card__text">Manuals, catalogues and drawings.</p><span class="rt-card__foot">Browse <?= rt_icon('arrow') ?></span></div></a>
  </div>
  <?php endif; ?>
</div>

<?php include 'footer.php'; ?>

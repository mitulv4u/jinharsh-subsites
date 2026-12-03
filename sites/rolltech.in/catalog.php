<?php
include 'header.php';
require_once __DIR__ . '/inc/catalog.php';
require_once __DIR__ . '/inc/drawings.php';
@include_once 'products_data.php';

$DODGE_CATALOG = $DODGE_CATALOG ?? [];
$CATEGORIES = $CATEGORIES ?? [];

// ?cat=mounted etc. still works (links from the home page, the footer and the search); anything else shows all products.
$cat = isset($_GET['cat']) && is_string($_GET['cat']) && isset($CATEGORIES[$_GET['cat']]) ? $_GET['cat'] : 'all';

$counts = [];
foreach ($DODGE_CATALOG as $p) { $counts[$p['cat']] = ($counts[$p['cat']] ?? 0) + 1; }

$catIcons = ['mounted' => 'bearing', 'gear' => 'gear', 'coupling' => 'coupling', 'iiot' => 'pulse'];
$catShort = ['mounted' => 'Mounted bearings', 'gear' => 'Enclosed gearing', 'coupling' => 'Couplings', 'iiot' => 'Condition monitoring'];

// Which drawing each product gets. Products added later fall back to their family's drawing.
$art = [
    'Type-E-Xtra'   => ['bear', 'cage-t'],
    'S-2000'        => ['bear', 'cage-s'],
    'Grip-Tight'    => ['bear', 'cage'],
    'Torque-Arm-II' => ['dr', 'reducer'],
    'Quantis'       => ['dr', 'gearmotor'],
    'Raptor'        => ['dr', 'coupling-jaw'],
    'Para-Flex'     => ['dr', 'coupling-tire'],
    'OPTIFY'        => ['dr', 'sensor'],
];
$artByCat = ['mounted' => ['bear', 'cage'], 'gear' => ['dr', 'reducer'], 'coupling' => ['dr', 'coupling-tire'], 'iiot' => ['dr', 'sensor']];

// The bearing in the page head comes apart: where each part drifts to, as a share of the drawing.
$xpl = [
    ['housing', '-24%', '-10%'],
    ['outer', '26%', '-18%'],
    ['cage-t', '-22%', '30%'],
    ['inner', '8%', '26%'],
    ['shaft', '34%', '22%'],
];
$slug = function ($s) { return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($s)), '-'); };

// "Manuals & drawings" opens the library search only when it finds something; otherwise the product's shelf,
// and with no shelf at all (OPTIFY) the button asks us for the data sheet instead.
@include_once 'library_data.php';
$libDocs = rt_library_docs($LIBRARY_PDFS ?? []);
$shelfFor = ['mounted' => 'Mounted Bearings', 'gear' => 'Gearing', 'coupling' => 'Couplings'];
$manualFor = function (array $p) use ($libDocs, $shelfFor, $catShort) {
    parse_str((string)parse_url((string)($p['manual_link'] ?? ''), PHP_URL_QUERY), $m);
    $mq = trim((string)($m['q'] ?? ''));
    $n = 0;
    if ($mq !== '') foreach ($libDocs as $doc) { if (rt_text_hit($doc['name'] . ' ' . $doc['sub'], $mq)) $n++; }
    if ($n) return ['href' => 'library.php?q=' . urlencode($mq) . '#docs', 'icon' => 'book', 'label' => 'Manuals & drawings', 'n' => $n];
    $sh = $shelfFor[$p['cat']] ?? '';
    $inShelf = $sh === '' ? 0 : count(array_filter($libDocs, function ($d) use ($sh) { return $d['shelf'] === $sh; }));
    if ($inShelf) return ['href' => 'library.php?shelf=' . urlencode($sh) . '#docs', 'icon' => 'book', 'label' => ($catShort[$p['cat']] ?? 'Product') . ' manuals', 'n' => $inShelf];
    return ['href' => 'contact.php?doc=' . urlencode('Dodge ' . $p['sku']) . '#quote', 'icon' => 'mail', 'label' => 'Ask for the data sheet', 'n' => 0];
};
?>
<?= rt_bearing_sprite() ?>

<section class="rt-pagehead rt-dark rt-gridbg" data-live>
  <div class="rt-wrap rt-pagehead__grid">
    <div class="rt-pagehead__copy">
      <p class="rt-label rt-now">Authorized Dodge distributor · Surat</p>
      <h1 class="rt-display rt-display--page rt-words" data-now><?= rt_words('Genuine Dodge parts.', ['Dodge']) ?></h1>
      <p class="rt-lead rt-now" style="--d:1">Mounted bearings, enclosed gearing, couplings and OPTIFY condition monitoring. Pick a family, add parts to your quote list and send it to us in one go.</p>
    </div>
    <div class="rt-pagehead__art" aria-hidden="true">
      <div class="rt-xstage">
        <?php foreach ($xpl as [$part, $dx, $dy]): ?>
        <div class="rt-part rt-xpl" style="--dx:<?= $dx ?>;--dy:<?= $dy ?>">
          <?php if ($part === 'housing' || $part === 'outer'): ?><?= rt_part($part) ?><?php else: ?><div class="rt-spin<?= $part === 'cage-t' ? ' rt-spin--slow' : '' ?>"><?= rt_part($part) ?></div><?php endif; ?>
        </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
  <div class="rt-wrap">
    <dl class="rt-tblock" aria-hidden="true"><div><dt>Dwg no.</dt><dd>RT-01</dd></div><div><dt>Title</dt><dd>Dodge products</dd></div><div><dt>Items</dt><dd><?= count($DODGE_CATALOG) ?></dd></div><div><dt>Rev</dt><dd><?= date('Y') ?></dd></div></dl>
  </div>
</section>

<section class="rt-paper rt-prods-sec">
  <div class="rt-stick" data-stick>
    <nav class="rt-tabs" data-tabs aria-label="Product families">
      <span class="rt-tabs__pill" aria-hidden="true"></span>
      <a href="catalog.php" data-tab="all"<?= $cat === 'all' ? ' aria-current="true"' : '' ?>><span>All</span> <span class="rt-tabs__n"><?= count($DODGE_CATALOG) ?></span></a>
      <?php foreach ($CATEGORIES as $key => $name): if (empty($counts[$key])) continue; ?>
      <a href="catalog.php?cat=<?= urlencode($key) ?>" data-tab="<?= htmlspecialchars($key) ?>"<?= $cat === $key ? ' aria-current="true"' : '' ?>><?= rt_icon($catIcons[$key] ?? 'box') ?><span><?= htmlspecialchars($catShort[$key] ?? $name) ?></span> <span class="rt-tabs__n"><?= (int)$counts[$key] ?></span></a>
      <?php endforeach; ?>
    </nav>
  </div>
  <div class="rt-wrap">
    <div class="rt-prods" data-prods>
      <?php foreach ($DODGE_CATALOG as $i => $p):
        [$kind, $variant] = $art[$p['sku']] ?? $artByCat[$p['cat']] ?? ['dr', 'reducer'];
        $specs = $p['specs'] ?? [];
        $name = rt_clean($p['name']);
        $firstKey = $specs ? array_key_first($specs) : null;
      ?>
      <article class="rt-prod rt-rv" id="<?= htmlspecialchars($slug($p['sku'])) ?>" data-cat="<?= htmlspecialchars($p['cat']) ?>"<?= $cat !== 'all' && $p['cat'] !== $cat ? ' hidden' : '' ?>>
        <div class="rt-prod__art rt-gridbg" data-live>
          <?= $kind === 'bear' ? rt_bearing_drawing($variant, $name) : rt_drawing($variant, $name) ?>
          <span class="rt-prod__tag"><?= rt_icon($catIcons[$p['cat']] ?? 'box') ?><?= htmlspecialchars($p['subcat'] ?? ($catShort[$p['cat']] ?? '')) ?></span>
          <?php if ($firstKey !== null): ?><span class="rt-prod__call"><b><?= htmlspecialchars($firstKey) ?></b><?= htmlspecialchars($specs[$firstKey]) ?></span><?php endif; ?>
          <span class="rt-prod__no" aria-hidden="true" data-n="<?= sprintf('%02d', $i + 1) ?>"></span>
        </div>
        <div class="rt-prod__body">
          <p class="rt-sku"><?= htmlspecialchars($p['sku']) ?></p>
          <h2 class="rt-h3 rt-prod__name"><?= htmlspecialchars($name) ?></h2>
          <p class="rt-prod__desc"><?= htmlspecialchars(rt_clean($p['desc'] ?? '')) ?></p>
          <?php if ($specs): ?>
          <dl class="rt-specs">
            <?php foreach ($specs as $k => $v): ?><div><dt><?= htmlspecialchars($k) ?></dt><dd><?= htmlspecialchars($v) ?></dd></div><?php endforeach; ?>
          </dl>
          <?php endif; ?>
          <?php if (!empty($p['features'])): ?>
          <ul class="rt-feats">
            <?php foreach ($p['features'] as $f): ?><li><?= rt_icon('check') ?><span><?= htmlspecialchars($f) ?></span></li><?php endforeach; ?>
          </ul>
          <?php endif; ?>
          <div class="rt-prod__acts">
            <a class="rt-btn rt-btn--primary rt-btn--sm" href="contact.php?part=<?= urlencode($p['sku']) ?>#quote" data-quote-add data-k="d:<?= htmlspecialchars($p['sku']) ?>" data-n="<?= htmlspecialchars($name) ?>" data-m="Dodge <?= htmlspecialchars($p['sku']) ?>"><?= rt_icon('tag') ?><span data-qlabel>Add to quote</span></a>
            <?php $man = $manualFor($p); if ($man): ?>
            <a class="rt-btn rt-btn--line rt-btn--sm" href="<?= htmlspecialchars($man['href']) ?>"><?= rt_icon($man['icon']) ?><span><?= htmlspecialchars($man['label']) ?></span><?php if ($man['n']): ?><span class="rt-btn__n"><?= (int)$man['n'] ?></span><?php endif; ?></a>
            <?php endif; ?>
          </div>
        </div>
      </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="rt-sec rt-dark rt-ask" data-live>
  <div class="rt-wrap rt-ask__grid">
    <div class="rt-ask__copy">
      <p class="rt-label rt-rv">Not listed here?</p>
      <h2 class="rt-h2 rt-words"><?= rt_words('Any Dodge part, one message.', ['one', 'message.']) ?></h2>
      <p class="rt-lead rt-rv">These are the main families. We supply the wider Dodge range too: type the part number from the nameplate or drawing and we will check stock and price.</p>
    </div>
    <form class="rt-ask__form rt-rv" action="contact.php#quote" method="get" data-ask>
      <label class="rt-sr" for="rt-ask-part">Dodge part number</label>
      <span class="rt-ask__field"><?= rt_icon('tag') ?><input id="rt-ask-part" name="part" type="text" placeholder="Part number, e.g. P2B-SC-108" maxlength="80" autocomplete="off" required></span>
      <button class="rt-btn rt-btn--primary" type="submit" aria-label="Add to quote"><span>Add to quote</span><?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></button>
    </form>
  </div>
</section>

<?php include 'footer.php'; ?>

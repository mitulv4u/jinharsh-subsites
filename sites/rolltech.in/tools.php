<?php
include 'header.php';
require_once __DIR__ . '/inc/catalog.php';
@include_once 'tools_data.php';
@include_once 'products_data.php';

$GROZ_TOOLS = $GROZ_TOOLS ?? [];
$GROZ_CATEGORIES = $GROZ_CATEGORIES ?? [];
$DODGE_CATALOG = $DODGE_CATALOG ?? [];
$catIcons = ['hand_tools' => 'wrench', 'engineering' => 'gear', 'fluid_handling' => 'drop', 'workshop' => 'box', 'automotive' => 'car', 'lighting' => 'bulb', 'lubrication' => 'drop',
             'mounted' => 'bearing', 'gear' => 'gear', 'coupling' => 'coupling', 'iiot' => 'pulse'];
$PER = 36;

// Two makes in one list (8 Dec 2026, the owner: "is there only Groz or any other make"): Groz tools with MRP, Dodge parts on request.
$MAKES = ['groz' => 'Groz', 'dodge' => 'Dodge'];
$DODGE_CATS = ['mounted' => 'Mounted Bearings', 'gear' => 'Enclosed Gearing', 'coupling' => 'Couplings', 'iiot' => 'Condition Monitoring'];
$CATS = $GROZ_CATEGORIES + $DODGE_CATS;
$catMake = array_merge(array_fill_keys(array_keys($GROZ_CATEGORIES), 'groz'), array_fill_keys(array_keys($DODGE_CATS), 'dodge'));

// What the list shows. The page works without the script: ?make, ?cat, ?q, ?sort and ?page do the same as the controls.
$make = isset($_GET['make']) && is_string($_GET['make']) && isset($MAKES[$_GET['make']]) ? $_GET['make'] : '';
$cat  = isset($_GET['cat']) && is_string($_GET['cat']) && isset($CATS[$_GET['cat']]) ? $_GET['cat'] : 'all';
if ($make !== '' && $cat !== 'all' && $catMake[$cat] !== $make) $cat = 'all'; // a category of the other make: show the whole make
$q    = isset($_GET['q']) && is_string($_GET['q']) ? trim((string)preg_replace('/^(.{0,80}).*$/su', '$1', $_GET['q'])) : ''; // first 80 characters (no mbstring needed)
$sort = isset($_GET['sort']) && in_array($_GET['sort'], ['low', 'high', 'part'], true) ? $_GET['sort'] : '';
$page = isset($_GET['page']) ? max(1, min(40, (int)$_GET['page'])) : 1;

$fold = function ($s) { return ' ' . trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower((string)$s))) . ' '; };
$squash = function ($s) { return preg_replace('/[^a-z0-9]+/', '', strtolower((string)$s)); };

$all = [];
$counts = [];
$makeCount = ['groz' => 0, 'dodge' => 0];
foreach ($GROZ_TOOLS as $i => $p) {
    $counts[$p['cat']] = ($counts[$p['cat']] ?? 0) + 1;
    $all[] = [
        'sku'  => rt_clean($p['sku']),
        'name' => rt_tool_name($p, $GROZ_CATEGORIES),
        'cat'  => (string)$p['cat'],
        'desc' => preg_replace('/\s*:\s*/', ': ', rt_clean($p['desc'] ?? '')),
        'mrp'  => rt_clean($p['mrp'] ?? ''),
        'img'  => (string)($p['image'] ?? ''),
        'big'  => (string)($p['big'] ?? ''), // a larger copy for the details panel, when there is one
        'make' => 'groz',
    ];
}
// Dodge: the families from the Products page, with their drawing (images/dodge, made by .dev/make_dodge_art.php); price on request
foreach ($DODGE_CATALOG as $p) {
    $c = isset($DODGE_CATS[$p['cat']]) ? $p['cat'] : 'mounted';
    $counts[$c] = ($counts[$c] ?? 0) + 1;
    $pic = 'images/dodge/' . trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($p['sku'])), '-') . '.svg';
    $all[] = [
        'sku'  => rt_clean($p['sku']),
        'name' => rt_clean($p['name']),
        'cat'  => $c,
        'desc' => rt_clean($p['desc'] ?? ''),
        'mrp'  => '',
        'img'  => $pic,
        'big'  => $pic,
        'make' => 'dodge',
    ];
}
foreach ($all as $t) $makeCount[$t['make']]++;

$list = [];
$toks = array_values(array_filter(explode(' ', trim($fold($q))), 'strlen'));
$sq = $squash($q);
foreach ($all as $t) {
    if ($make !== '' && $t['make'] !== $make) continue;
    if ($cat !== 'all' && $t['cat'] !== $cat) continue;
    $score = 1;
    if ($q !== '') {
        $hay = $t['sku'] . ' ' . $t['name'] . ' ' . $t['desc'] . ' ' . ($CATS[$t['cat']] ?? '') . ' ' . $MAKES[$t['make']];
        $f = $fold($hay); $k = $squash($t['sku']);
        $allTok = true;
        foreach ($toks as $tk) { if (strpos($f, ' ' . $tk) === false) { $allTok = false; break; } }
        $sqHit = strlen($sq) >= 3 && strpos($squash($hay), $sq) !== false;
        if (!$allTok && !$sqHit) continue;
        $score = $k === $sq ? 100 : ((strlen($sq) >= 2 && strpos($k, $sq) === 0) ? 70 : ($allTok ? 30 : 10));
    }
    $t['score'] = $score;
    $t['price'] = (float)str_replace(',', '', $t['mrp']);
    $list[] = $t;
}
// items without a price (Dodge, on request) go after the priced ones in both price orders
if ($sort === 'low') usort($list, function ($a, $b) { return [!$a['price'], $a['price']] <=> [!$b['price'], $b['price']]; });
elseif ($sort === 'high') usort($list, function ($a, $b) { return [!$a['price'], $b['price']] <=> [!$b['price'], $a['price']]; });
elseif ($sort === 'part') usort($list, function ($a, $b) { return strnatcasecmp($a['sku'], $b['sku']); });
elseif ($q !== '') usort($list, function ($a, $b) { return $b['score'] <=> $a['score']; });

$total = count($list);
$shown = array_slice($list, 0, $page * $PER);

$link = function (array $over = []) use ($make, $cat, $q, $sort) {
    $p = array_filter(array_merge(['make' => $make, 'cat' => $cat === 'all' ? '' : $cat, 'q' => $q, 'sort' => $sort], $over), 'strlen');
    return 'tools.php' . ($p ? '?' . http_build_query($p) : '');
};

$card = function (array $t, int $k) use ($MAKES) {
    $name = htmlspecialchars($t['name']); $sku = htmlspecialchars($t['sku']);
    $mk = $MAKES[$t['make']]; $key = ($t['make'] === 'dodge' ? 'd:' : 't:') . $sku;
    ob_start(); ?>
      <article class="rt-tool rt-tool--<?= $t['make'] ?>" style="--i:<?= $k % 12 ?>">
        <div class="rt-tool__img"><span class="rt-tool__make"><?= $mk ?></span><?php if ($t['img'] !== ''): ?><img src="<?= htmlspecialchars($t['img']) ?>" alt="" loading="lazy" decoding="async" width="300" height="300"><?php else: ?><?= rt_icon('wrench', 'rt-i rt-tool__none') ?><?php endif; ?></div>
        <div class="rt-tool__body">
          <p class="rt-tool__sku"><?= $sku ?></p>
          <h3 class="rt-tool__name"><a class="rt-tool__open" href="tools.php?tool=<?= urlencode($t['sku']) ?>#tools" data-tool="<?= $sku ?>"><?= $name ?></a></h3>
          <?php if ($t['desc'] !== ''): ?><p class="rt-tool__desc"><?= htmlspecialchars($t['desc']) ?></p><?php endif; ?>
          <div class="rt-tool__foot">
            <?php if ($t['mrp'] !== ''): ?><span class="rt-tool__mrp"><small>MRP</small>₹<?= htmlspecialchars($t['mrp']) ?></span><?php else: ?><span class="rt-tool__mrp rt-tool__mrp--ask"><small>Price</small>On request</span><?php endif; ?>
            <a class="rt-tool__add" href="contact.php?part=<?= urlencode($mk . ' ' . $t['sku']) ?>#quote" data-quote-add data-k="<?= $key ?>" data-n="<?= $name ?>" data-m="<?= $mk ?> <?= $sku ?>" aria-label="Add <?= $sku ?> to quote" title="Add to quote"><?= rt_icon('plus', 'rt-i rt-i--plus') ?><?= rt_icon('check', 'rt-i rt-i--ok') ?></a>
          </div>
        </div>
      </article>
<?php return ob_get_clean();
};

// everything the script needs to search, sort and draw the cards without asking the server again
$data = ['c' => $CATS, 'cm' => $catMake, 'm' => $MAKES, 't' => array_map(function ($t) { return [$t['sku'], $t['name'], $t['cat'], $t['desc'], $t['mrp'], $t['img'], $t['big'], $t['make']]; }, $all), 'per' => $PER];
$nTools = $makeCount['groz'];
$nAll = count($all);
$nMake = $make === '' ? $nAll : $makeCount[$make];
?>
<section class="rt-pagehead rt-dark rt-gridbg rt-tools-head" data-live>
  <div class="rt-wrap rt-pagehead__grid">
    <div class="rt-pagehead__copy">
      <p class="rt-label rt-now">Groz tools · official MRP</p>
      <h1 class="rt-display rt-display--page rt-words" data-now><?= rt_words(number_format($nTools) . ' Groz tools. Official MRP.', [number_format($nTools)]) ?></h1>
      <p class="rt-lead rt-now" style="--d:1">Hand tools, lubrication, fluid handling and workshop equipment, plus Dodge bearings, gearing and couplings. Pick a make, search by part number or name and add what you need to your quote list.</p>
    </div>
    <div class="rt-pagehead__art rt-gwall" aria-hidden="true">
      <div class="rt-gwall__photo"><img src="images/web/groz-wall.webp" alt="" width="1024" height="1024" loading="lazy" fetchpriority="low" decoding="async"></div>
      <svg class="rt-stamp" viewBox="0 0 200 200" focusable="false">
        <defs><path id="rt-stamp-c" d="M100 100m-74 0a74 74 0 1 1 148 0a74 74 0 1 1-148 0"/></defs>
        <circle cx="100" cy="100" r="96" class="rt-stamp__bg"/>
        <g class="rt-stamp__turn"><text><textPath href="#rt-stamp-c" startOffset="0">GENUINE GROZ · OFFICIAL MRP · ROLLTECH SURAT · </textPath></text></g>
        <text x="100" y="98" class="rt-stamp__big">MRP</text>
        <text x="100" y="122" class="rt-stamp__small">2025 LIST</text>
      </svg>
      <div class="rt-ticket" data-ticker>
        <span class="rt-ticket__img"><img src="" alt="" width="64" height="64" hidden></span>
        <span class="rt-ticket__t"><b data-tk-sku>CHID/4/12</b><span data-tk-name>Indestructible Handle Club Hammers</span></span>
        <span class="rt-ticket__p"><small>MRP</small><span data-tk-mrp>₹3,611.00</span></span>
      </div>
    </div>
  </div>
</section>

<section class="rt-paper rt-tools-sec" id="tools">
  <form class="rt-stick rt-tbar-wrap" action="tools.php#tools" method="get" role="search" data-tbar>
    <div class="rt-tbar">
      <input type="hidden" name="make" value="<?= htmlspecialchars($make) ?>" data-tmake-in>
      <label class="rt-tbar__q">
        <?= rt_icon('search') ?>
        <span class="rt-sr">Search tools and parts</span>
        <input type="search" name="q" value="<?= htmlspecialchars($q) ?>" placeholder="Part number or name" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false">
      </label>
      <label class="rt-tbar__sel">
        <span class="rt-sr">Category</span>
        <select name="cat">
          <option value="">All categories</option>
          <?php foreach ($MAKES as $mkKey => $mkName): if ($make !== '' && $make !== $mkKey) continue; ?>
          <optgroup label="<?= $mkName ?>">
            <?php foreach ($CATS as $key => $name): if ($catMake[$key] !== $mkKey) continue; ?><option value="<?= htmlspecialchars($key) ?>"<?= $cat === $key ? ' selected' : '' ?>><?= htmlspecialchars($name) ?></option><?php endforeach; ?>
          </optgroup>
          <?php endforeach; ?>
        </select>
        <?= rt_icon('down') ?>
      </label>
      <label class="rt-tbar__sel rt-tbar__sort">
        <span class="rt-sr">Sort</span>
        <select name="sort">
          <option value="">Best match</option>
          <option value="low"<?= $sort === 'low' ? ' selected' : '' ?>>Price: low to high</option>
          <option value="high"<?= $sort === 'high' ? ' selected' : '' ?>>Price: high to low</option>
          <option value="part"<?= $sort === 'part' ? ' selected' : '' ?>>Part number</option>
        </select>
        <?= rt_icon('down') ?>
      </label>
      <button class="rt-tbar__go" type="submit" aria-label="Show tools"><?= rt_icon('arrow') ?></button>
    </div>
  </form>

  <div class="rt-wrap">
    <div class="rt-makes" role="group" aria-label="Make" data-tmakes>
      <span class="rt-makes__lab">Make</span>
      <div class="rt-makes__seg">
        <span class="rt-makes__pill" aria-hidden="true"></span>
        <a class="rt-make" href="tools.php#tools" data-tmake=""<?= $make === '' ? ' aria-current="true"' : '' ?>><span>All makes</span><span class="rt-make__n"><?= number_format($nAll) ?></span></a>
        <?php foreach ($MAKES as $mkKey => $mkName): ?>
        <a class="rt-make" href="tools.php?make=<?= $mkKey ?>#tools" data-tmake="<?= $mkKey ?>"<?= $make === $mkKey ? ' aria-current="true"' : '' ?>><span><?= $mkName ?></span><span class="rt-make__n"><?= number_format($makeCount[$mkKey]) ?></span></a>
        <?php endforeach; ?>
      </div>
    </div>

    <nav class="rt-cats" aria-label="Categories" data-tcats>
      <a class="rt-cat" href="<?= htmlspecialchars($make === '' ? 'tools.php' : 'tools.php?make=' . $make) ?>#tools" data-tcat=""<?= $cat === 'all' ? ' aria-current="true"' : '' ?>><?= rt_icon('tag') ?><span class="rt-cat__t">All</span><span class="rt-cat__n" data-tcat-all><?= number_format($nMake) ?></span></a>
      <?php foreach ($CATS as $key => $name): ?>
      <a class="rt-cat" href="tools.php?<?= htmlspecialchars(http_build_query(array_filter(['make' => $make, 'cat' => $key], 'strlen'))) ?>#tools" data-tcat="<?= htmlspecialchars($key) ?>" data-tcat-make="<?= $catMake[$key] ?>"<?= $cat === $key ? ' aria-current="true"' : '' ?><?= $make !== '' && $catMake[$key] !== $make ? ' hidden' : '' ?>><?= rt_icon($catIcons[$key] ?? 'box') ?><span class="rt-cat__t"><?= htmlspecialchars($name) ?></span><span class="rt-cat__n"><?= (int)($counts[$key] ?? 0) ?></span></a>
      <?php endforeach; ?>
    </nav>

    <p class="rt-tcount" aria-live="polite" data-tcount><?= $total === $nMake ? 'All ' . number_format($total) . ($make === '' ? ' products' : ' ' . $MAKES[$make] . ' products') : number_format($total) . ' of ' . number_format($nMake) . ' products' ?></p>

    <h2 class="rt-sr">Tools</h2>
    <div class="rt-tgrid" data-tgrid>
      <?php foreach ($shown as $k => $t) echo $card($t, $k); ?>
    </div>

    <div class="rt-empty rt-tempty" data-tempty<?= $total ? ' hidden' : '' ?>>
      <p class="rt-h3">Nothing matches <span data-tempty-q>“<?= htmlspecialchars($q) ?>”</span>.</p>
      <p class="rt-p">Check the part number, or send it to us: we can order Groz and Dodge items that are not listed here.</p>
      <div class="rt-prod__acts">
        <a class="rt-btn rt-btn--primary rt-btn--sm" href="contact.php?part=<?= urlencode($q) ?>#quote" data-tempty-ask><?= rt_icon('tag') ?><span>Ask us for it</span></a>
        <a class="rt-btn rt-btn--line rt-btn--sm" href="tools.php#tools" data-tclear>Clear search</a>
      </div>
    </div>

    <div class="rt-tmore" data-tmore<?= count($shown) >= $total ? ' hidden' : '' ?>>
      <a class="rt-btn rt-btn--dark" href="<?= htmlspecialchars($link(['page' => $page + 1])) ?>#tools" data-tmore-btn>Show more <span class="rt-tmore__n" data-tmore-n>(<?= count($shown) ?> of <?= $total ?>)</span></a>
    </div>
  </div>
</section>

<section class="rt-sec rt-dark rt-why">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Why buy Groz from Rolltech</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('Genuine tools, honest prices.', ['honest', 'prices.']) ?></h2>
      </div>
    </div>
    <ol class="rt-why__grid">
      <li class="rt-rv"><span class="rt-why__n">01</span><?= rt_icon('shield', 'rt-i rt-i--lg') ?><strong>Genuine Groz</strong><span>Supplied through the official Groz channel and covered by the Groz warranty.</span></li>
      <li class="rt-rv" style="--d:1"><span class="rt-why__n">02</span><?= rt_icon('tag', 'rt-i rt-i--lg') ?><strong>Official MRP</strong><span>Every price on this page is the Groz MRP. Ask us for your project price.</span></li>
      <li class="rt-rv" style="--d:2"><span class="rt-why__n">03</span><?= rt_icon('truck', 'rt-i rt-i--lg') ?><strong>Stocked in Surat</strong><span>Common Groz tools ship from our Surat store; others we order in for you.</span></li>
      <li class="rt-rv" style="--d:3"><span class="rt-why__n">04</span><?= rt_icon('wrench', 'rt-i rt-i--lg') ?><strong>Help choosing</strong><span>Tell us the job and our engineers suggest the right tool, size or lubricant.</span></li>
    </ol>
    <form class="rt-ask__form rt-why__ask rt-rv" action="contact.php#quote" method="get">
      <label class="rt-sr" for="rt-ask-groz">Groz part number</label>
      <span class="rt-ask__field"><?= rt_icon('tag') ?><input id="rt-ask-groz" name="part" type="text" placeholder="Not listed? Type any Groz part number" maxlength="80" autocomplete="off" required></span>
      <button class="rt-btn rt-btn--primary" type="submit" aria-label="Add to quote"><span>Add to quote</span><?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></button>
    </form>
  </div>
</section>

<!-- tool details: opens when a card is pressed (filled in by the page script) -->
<div class="rt-tsheet" id="rt-tsheet" hidden>
  <div class="rt-tsheet__scrim" data-ts-close></div>
  <div class="rt-tsheet__panel" role="dialog" aria-modal="true" aria-labelledby="rt-ts-name" tabindex="-1" data-ts-panel>
    <button class="rt-tsheet__x" type="button" data-ts-close aria-label="Close"><?= rt_icon('close') ?></button>
    <div class="rt-tsheet__art" data-ts-art>
      <span class="rt-tsheet__grab" aria-hidden="true"></span>
      <img data-ts-img alt="" width="600" height="600" decoding="async">
      <?= rt_icon('wrench', 'rt-i rt-tsheet__none') ?>
      <button class="rt-tsheet__nav is-prev" type="button" data-ts-step="-1" aria-label="Previous tool"><?= rt_icon('chevron-l') ?></button>
      <button class="rt-tsheet__nav is-next" type="button" data-ts-step="1" aria-label="Next tool"><?= rt_icon('chevron') ?></button>
      <span class="rt-tsheet__pos" data-ts-pos></span>
    </div>
    <div class="rt-tsheet__info" data-ts-info>
      <p class="rt-tsheet__cat"><span data-ts-cat></span></p>
      <h2 class="rt-tsheet__name" id="rt-ts-name" data-ts-name></h2>
      <p class="rt-tsheet__sku"><span data-ts-sku></span><button type="button" data-ts-copy aria-label="Copy the part number"><?= rt_icon('copy') ?><span>Copy</span></button></p>
      <p class="rt-tsheet__desc" data-ts-desc></p>

      <div class="rt-tsheet__fam" data-ts-fam hidden>
        <p class="rt-tsheet__lab" data-ts-famlab>Other sizes</p>
        <ul class="rt-tsheet__sizes" data-ts-sizes></ul>
      </div>

      <div class="rt-tsheet__more">
        <button class="rt-tsheet__link" type="button" data-ts-share><?= rt_icon('share') ?><span>Share</span></button>
        <a class="rt-tsheet__link" href="tel:+918000104000"><?= rt_icon('phone') ?><span>Ask an engineer</span></a>
      </div>

      <div class="rt-tsheet__buy">
        <p class="rt-tsheet__mrp"><small data-ts-mrplab>MRP</small><span data-ts-mrp></span></p>
        <span class="rt-tsheet__qty">
          <button type="button" data-ts-qd="-1" aria-label="One less"><?= rt_icon('minus') ?></button>
          <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="1" autocomplete="off" aria-label="Quantity" data-ts-qty>
          <button type="button" data-ts-qd="1" aria-label="One more"><?= rt_icon('plus') ?></button>
        </span>
        <a class="rt-btn rt-btn--primary rt-tsheet__add" href="contact.php#quote" data-ts-add><?= rt_icon('plus', 'rt-i rt-i--plus') ?><?= rt_icon('check', 'rt-i rt-i--ok') ?><span data-ts-addl>Add to quote</span></a>
      </div>
    </div>
  </div>
</div>

<script type="application/json" id="rt-tools-data"><?= json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?></script>

<?php include 'footer.php'; ?>

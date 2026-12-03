<?php
include 'header.php';
require_once __DIR__ . '/inc/catalog.php';
require_once __DIR__ . '/inc/drawings.php';
@include_once 'library_data.php';

$docs = rt_library_docs($LIBRARY_PDFS ?? []);
$typeNames = ['Catalog' => 'Catalogue', 'Manual' => 'Manual', 'Bulletin' => 'Bulletin', 'Document' => 'Document'];

// ?q= comes from the product pages ("Manuals & drawings"), ?shelf= and ?type= from the controls. All work without the script.
$q     = isset($_GET['q']) && is_string($_GET['q']) ? trim((string)preg_replace('/^(.{0,80}).*$/su', '$1', $_GET['q'])) : '';
$shelf = isset($_GET['shelf']) && is_string($_GET['shelf']) && isset(RT_LIB_SHELVES[$_GET['shelf']]) ? $_GET['shelf'] : '';
$type  = isset($_GET['type']) && is_string($_GET['type']) && isset($typeNames[$_GET['type']]) ? $_GET['type'] : '';

$textHit = function (string $hay) use ($q) { return rt_text_hit($hay, $q); };

// shelves in their fixed order; inside a shelf, catalogues first, then by name
$order = array_flip(array_keys(RT_LIB_SHELVES));
usort($docs, function ($a, $b) use ($order) {
    return [$order[$a['shelf']] ?? 99, $a['type'] === 'Catalog' ? 0 : 1, strtolower($a['name'])] <=> [$order[$b['shelf']] ?? 99, $b['type'] === 'Catalog' ? 0 : 1, strtolower($b['name'])];
});

$groups = []; $shown = 0; $shelfHits = []; $typeCount = [];
foreach ($docs as $doc) {
    $doc['hay'] = $doc['name'] . ' ' . (RT_LIB_SHELVES[$doc['shelf']]['label'] ?? '') . ' ' . $doc['sub'] . ' ' . ($typeNames[$doc['type']] ?? $doc['type']);
    $text = $textHit($doc['hay']);
    if ($text && ($type === '' || $doc['type'] === $type)) $shelfHits[$doc['shelf']] = ($shelfHits[$doc['shelf']] ?? 0) + 1;
    $typeCount[$doc['type']] = ($typeCount[$doc['type']] ?? 0) + 1;
    $doc['on'] = $text && ($type === '' || $doc['type'] === $type) && ($shelf === '' || $doc['shelf'] === $shelf);
    if ($doc['on']) $shown++;
    $groups[$doc['shelf']][] = $doc;
}
$catalogues = array_values(array_filter($docs, function ($d) { return $d['type'] === 'Catalog'; }));
$size = function (string $s) { return preg_match('/^0\.0\b/', $s) ? 'under 0.1 MB' : $s; };
$nDocs = count($docs);
$allHits = array_sum($shelfHits);
?>
<?= rt_bearing_sprite() ?>

<section class="rt-pagehead rt-dark rt-gridbg rt-lib-head" data-live>
  <div class="rt-wrap rt-pagehead__grid">
    <div class="rt-pagehead__copy">
      <p class="rt-label rt-now">Technical library · free</p>
      <h1 class="rt-display rt-display--page rt-words" data-now><?= rt_words($nDocs . ' Dodge manuals and catalogues.', [(string)$nDocs]) ?></h1>
      <p class="rt-lead rt-now" style="--d:1">Installation manuals, engineering catalogues, bulletins and application guides. Open them in your browser or download, no sign-up.</p>
    </div>
    <div class="rt-pagehead__art rt-sheets" aria-hidden="true">
      <div class="rt-sheet rt-sheet--3"></div>
      <div class="rt-sheet rt-sheet--2"></div>
      <div class="rt-sheet rt-sheet--1 rt-gridbg">
        <?= rt_drawing('reducer', 'Torque-Arm II') ?>
        <dl class="rt-sheet__tb"><div><dt>Dwg</dt><dd>TA-II</dd></div><div><dt>Title</dt><dd>Torque-Arm II reducer</dd></div><div><dt>Sheet</dt><dd>1/1</dd></div></dl>
      </div>
      <span class="rt-sheets__pdf">PDF</span>
    </div>
  </div>
</section>

<section class="rt-paper rt-libsec" id="docs">
  <form class="rt-stick rt-tbar-wrap" action="library.php#docs" method="get" role="search" data-lbar>
    <div class="rt-tbar">
      <label class="rt-tbar__q">
        <?= rt_icon('search') ?>
        <span class="rt-sr">Search the library</span>
        <input type="search" name="q" value="<?= htmlspecialchars($q) ?>" placeholder="Search, e.g. Type E or Torque-Arm" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false">
      </label>
      <label class="rt-tbar__sel rt-tbar__sort">
        <span class="rt-sr">Document type</span>
        <select name="type">
          <option value="">All types</option>
          <?php foreach ($typeNames as $k => $label): if (empty($typeCount[$k])) continue; ?><option value="<?= $k ?>"<?= $type === $k ? ' selected' : '' ?>><?= $label ?>s (<?= (int)$typeCount[$k] ?>)</option><?php endforeach; ?>
        </select>
        <?= rt_icon('down') ?>
      </label>
      <?php if ($shelf !== ''): ?><input type="hidden" name="shelf" value="<?= htmlspecialchars($shelf) ?>" data-lshelf-in><?php endif; ?>
      <button class="rt-tbar__go" type="submit" aria-label="Search"><?= rt_icon('arrow') ?></button>
    </div>
  </form>

  <div class="rt-wrap">
    <nav class="rt-cats" aria-label="Library shelves">
      <a class="rt-cat" href="library.php#docs" data-lshelf=""<?= $shelf === '' ? ' aria-current="true"' : '' ?>><?= rt_icon('book') ?><span class="rt-cat__t">All shelves</span><span class="rt-cat__n" data-ln=""><?= $allHits ?></span></a>
      <?php foreach (RT_LIB_SHELVES as $key => $sh): if (empty($groups[$key])) continue; ?>
      <a class="rt-cat" href="library.php?shelf=<?= urlencode($key) ?>#docs" data-lshelf="<?= htmlspecialchars($key) ?>"<?= $shelf === $key ? ' aria-current="true"' : '' ?>><?= rt_icon($sh['icon']) ?><span class="rt-cat__t"><?= htmlspecialchars($sh['label']) ?></span><span class="rt-cat__n" data-ln="<?= htmlspecialchars($key) ?>"><?= (int)($shelfHits[$key] ?? 0) ?></span></a>
      <?php endforeach; ?>
    </nav>

    <div class="rt-covers-wrap" data-lcovers<?= $q !== '' || $shelf !== '' || $type !== '' ? ' hidden' : '' ?>>
      <p class="rt-tcount">Start here · the engineering catalogues</p>
      <div class="rt-covers">
        <?php foreach ($catalogues as $k => $doc): $sh = RT_LIB_SHELVES[$doc['shelf']] ?? RT_LIB_SHELVES['General']; ?>
        <a class="rt-cover rt-rv" style="--d:<?= $k % 4 ?>" href="<?= htmlspecialchars($doc['url']) ?>" target="_blank" rel="noopener">
          <span class="rt-cover__top"><?= rt_icon($sh['icon']) ?><?= htmlspecialchars($sh['label']) ?></span>
          <strong class="rt-cover__t"><?= htmlspecialchars($doc['name']) ?></strong>
          <span class="rt-cover__foot"><span>Catalogue · <?= htmlspecialchars($size($doc['size'])) ?></span><span class="rt-cover__go"><?= rt_icon('up-right') ?></span></span>
        </a>
        <?php endforeach; ?>
      </div>
    </div>

    <p class="rt-tcount" data-lcount aria-live="polite"><?= $shown === $nDocs ? 'All ' . $nDocs . ' documents' : $shown . ' of ' . $nDocs . ' documents' ?></p>

    <div class="rt-shelves" data-ldocs>
      <?php foreach (RT_LIB_SHELVES as $key => $sh): if (empty($groups[$key])) continue;
        $on = count(array_filter($groups[$key], function ($d) { return $d['on']; })); ?>
      <section class="rt-shelf" data-shelf="<?= htmlspecialchars($key) ?>"<?= $on ? '' : ' hidden' ?>>
        <h2 class="rt-shelf__h"><?= rt_icon($sh['icon']) ?><span><?= htmlspecialchars($sh['label']) ?></span><span class="rt-shelf__n" data-lsn><?= $on ?></span></h2>
        <ul class="rt-docrows">
          <?php foreach ($groups[$key] as $doc): ?>
          <li class="rt-docrow" data-s="<?= htmlspecialchars($doc['shelf']) ?>" data-t="<?= htmlspecialchars($doc['type']) ?>" data-h="<?= htmlspecialchars($doc['hay']) ?>"<?= $doc['on'] ? '' : ' hidden' ?>>
            <a class="rt-docrow__main" href="<?= htmlspecialchars($doc['url']) ?>" target="_blank" rel="noopener">
              <span class="rt-docrow__ic<?= $doc['type'] === 'Catalog' ? ' is-cat' : '' ?>"><?= rt_icon($doc['type'] === 'Catalog' ? 'book' : 'file') ?></span>
              <span class="rt-docrow__t"><strong><?= htmlspecialchars($doc['name']) ?></strong><span><?= htmlspecialchars($typeNames[$doc['type']] ?? $doc['type']) ?><?= $doc['sub'] !== '' ? ' · ' . htmlspecialchars($doc['sub']) : '' ?> · PDF, <?= htmlspecialchars($size($doc['size'])) ?></span></span>
              <span class="rt-docrow__go">Open<?= rt_icon('up-right') ?></span>
            </a>
            <a class="rt-docrow__dl" href="<?= htmlspecialchars($doc['url']) ?>" download aria-label="Download <?= htmlspecialchars($doc['name']) ?>" title="Download"><?= rt_icon('download') ?></a>
          </li>
          <?php endforeach; ?>
        </ul>
      </section>
      <?php endforeach; ?>
    </div>

    <div class="rt-empty rt-tempty" data-lempty<?= $shown ? ' hidden' : '' ?>>
      <p class="rt-h3">No documents match <span data-lempty-q>“<?= htmlspecialchars($q) ?>”</span>.</p>
      <p class="rt-p">Dodge publishes more than we list here. Tell us the product or part number and we will send the right manual or drawing.</p>
      <div class="rt-prod__acts">
        <a class="rt-btn rt-btn--primary rt-btn--sm" href="contact.php?doc=<?= urlencode($q) ?>#quote" data-lempty-ask><?= rt_icon('mail') ?><span>Ask us for it</span></a>
        <a class="rt-btn rt-btn--line rt-btn--sm" href="library.php#docs" data-lclear>Show all documents</a>
      </div>
    </div>
  </div>
</section>

<?php include 'footer.php'; ?>

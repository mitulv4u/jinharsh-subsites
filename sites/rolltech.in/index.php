<?php
include 'header.php';
require_once __DIR__ . '/inc/bearing.php';
require_once __DIR__ . '/inc/parts.php';
require_once __DIR__ . '/inc/india-map.php';
require_once __DIR__ . '/inc/catalog.php';
@include_once 'tools_data.php';
@include_once 'library_data.php';
@include_once 'products_data.php';

$GROZ_TOOLS = $GROZ_TOOLS ?? [];
$GROZ_CATEGORIES = $GROZ_CATEGORIES ?? [];
$LIBRARY_PDFS = $LIBRARY_PDFS ?? [];
$DODGE_CATALOG = $DODGE_CATALOG ?? [];

$nTools = count($GROZ_TOOLS);
$libDocs = rt_library_docs($LIBRARY_PDFS); // repeats removed, names tidied: the same list the library page shows
$nDocs = count($libDocs);
$nAll = $nTools + $nDocs + count($DODGE_CATALOG);

$grozCount = [];
foreach ($GROZ_TOOLS as $t) { $grozCount[$t['cat']] = ($grozCount[$t['cat']] ?? 0) + 1; }
$grozMax = $grozCount ? max($grozCount) : 1;

// Library shortcuts open a shelf of the library page
$shelfCount = [];
foreach ($libDocs as $doc) { $shelfCount[$doc['shelf']] = ($shelfCount[$doc['shelf']] ?? 0) + 1; }
$libLinks = [
  ['shelf' => 'Mounted Bearings', 'label' => 'Mounted bearings', 'icon' => 'bearing'],
  ['shelf' => 'Gearing',          'label' => 'Gearing',          'icon' => 'gear'],
  ['shelf' => 'Couplings',        'label' => 'Couplings',        'icon' => 'coupling'],
  ['shelf' => 'Industry',         'label' => 'Industry guides',  'icon' => 'file'],
];

// "What's inside": the scroll takes a part apart. Three parts to choose from (8 Dec 2026: bearing, gearbox, coupling).
// Each part sits in the same 600 drawing. cx/cy = its centre there (default 300, 280); either tx/ty = move as a share of
// the drawing, or at = where its centre ends up; s = final size; a→b = the part of the scroll during which it moves;
// below = how far it reaches below its centre (drawing units), for placing its name tag; z = stacking when it is not the list order.
$inSets = [
  'bearing' => [
    'tab' => 'Bearing', 'icon' => 'bearing', 'h' => 'What’s inside a mounted bearing.', 'hl' => ['bearing.'],
    'cta' => ['catalog.php?cat=mounted', 'Browse mounted bearings'], 'cl' => 'M14 280H586M300 60V520',
    'parts' => [
      ['id' => 'housing', 'name' => 'Housing',      'tx' => -.215, 'ty' => -.14, 's' => .66, 'a' => .08, 'b' => .27, 'below' => 212, 'spin' => ''],
      ['id' => 'outer',   'name' => 'Outer ring',   'tx' => .29,  'ty' => -.14, 's' => .66, 'a' => .25, 'b' => .42, 'below' => 118, 'spin' => ''],
      ['id' => 'cage',    'name' => 'Balls & cage', 'tx' => -.30, 'ty' => .28,  's' => .66, 'a' => .40, 'b' => .57, 'below' => 96,  'spin' => 'rt-spin rt-spin--slow'],
      ['id' => 'inner',   'name' => 'Inner ring',   'tx' => 0,    'ty' => .28,  's' => .66, 'a' => .55, 'b' => .71, 'below' => 72,  'spin' => 'rt-spin'],
      ['id' => 'shaft',   'name' => 'Shaft',        'tx' => .29,  'ty' => .28,  's' => .66, 'a' => .69, 'b' => .84, 'below' => 52,  'spin' => 'rt-spin'],
    ],
    'steps' => [
      ['from' => 0,   't' => 'Housing',          'd' => 'Cast-iron pillow block bolted to your frame. It keeps the bearing square to the shaft.'],
      ['from' => .25, 't' => 'Outer ring',       'd' => 'Hardened steel ring seated in the housing. It takes the load.'],
      ['from' => .40, 't' => 'Rolling elements', 'd' => 'Balls or rollers held in a cage, so the shaft turns with very little friction.'],
      ['from' => .55, 't' => 'Inner ring',       'd' => 'Locks onto the shaft and turns with it. Set screws or an adapter hold it tight.'],
      ['from' => .69, 't' => 'Shaft',            'd' => 'Your machine’s shaft. Its diameter (the bore) is how you choose the bearing.'],
    ],
  ],
  'gearbox' => [
    'tab' => 'Gearbox', 'icon' => 'gear', 'h' => 'What’s inside a gearbox.', 'hl' => ['gearbox.'],
    'cta' => ['catalog.php?cat=gear', 'Browse enclosed gearing'], 'cl' => 'M305 40V440M90 238H520M208.6 300V460M120 375.6H300',
    'parts' => [
      ['id' => 'housing',  'name' => 'Housing',       'cx' => 333, 'cy' => 264, 'at' => [168, 178], 's' => .5,  'a' => .08, 'b' => .27, 'below' => 202],
      ['id' => 'gear',     'name' => 'Output gear',   'cx' => 305, 'cy' => 238, 'at' => [448, 168], 's' => .62, 'a' => .25, 'b' => .42, 'below' => 126],
      ['id' => 'pinion',   'name' => 'Pinion',        'cx' => 208.6, 'cy' => 375.6, 'at' => [112, 452], 's' => .9, 'a' => .40, 'b' => .57, 'below' => 54],
      ['id' => 'bearings', 'name' => 'Bearings',      'cx' => 257, 'cy' => 307, 'at' => [292, 446], 's' => .62, 'a' => .55, 'b' => .71, 'below' => 105],
      ['id' => 'hub',      'name' => 'Taper bushing', 'cx' => 305, 'cy' => 238, 'at' => [478, 452], 's' => 1.1, 'a' => .69, 'b' => .84, 'below' => 44],
    ],
    'steps' => [
      ['from' => 0,   't' => 'Housing',       'd' => 'Cast-iron case that holds the gears in line and keeps them running in oil.'],
      ['from' => .25, 't' => 'Output gear',   'd' => 'The big gear. It turns slowly and carries the full torque to your machine.'],
      ['from' => .40, 't' => 'Pinion',        'd' => 'The small gear on the input shaft. Several of its turns make one turn of the big gear: that is the reduction.'],
      ['from' => .55, 't' => 'Bearings',      'd' => 'Carry each shaft, so the gears stay meshed under load.'],
      ['from' => .69, 't' => 'Taper bushing', 'd' => 'Locks the reducer straight onto your driven shaft. Shaft mounted: no base plate, no coupling.'],
    ],
  ],
  'coupling' => [
    'tab' => 'Coupling', 'icon' => 'coupling', 'h' => 'What’s inside a coupling.', 'hl' => ['coupling.'],
    'cta' => ['catalog.php?cat=coupling', 'Browse couplings'], 'cl' => 'M14 280H586M300 150V410',
    'parts' => [
      ['id' => 'element', 'name' => 'Flexible element', 'cx' => 300, 'cy' => 280, 'at' => [300, 150], 's' => .8,  'a' => .08, 'b' => .27, 'below' => 92, 'z' => 3],
      ['id' => 'hub-a',   'name' => 'Motor hub',        'cx' => 201, 'cy' => 280, 'at' => [138, 322], 's' => .8,  'a' => .25, 'b' => .42, 'below' => 84, 'z' => 2],
      ['id' => 'hub-b',   'name' => 'Machine hub',      'cx' => 399, 'cy' => 280, 'at' => [462, 322], 's' => .8,  'a' => .40, 'b' => .57, 'below' => 84, 'z' => 2],
      ['id' => 'shaft-a', 'name' => 'Motor shaft',      'cx' => 135, 'cy' => 280, 'at' => [150, 478], 's' => .78, 'a' => .55, 'b' => .71, 'below' => 26],
      ['id' => 'shaft-b', 'name' => 'Machine shaft',    'cx' => 465, 'cy' => 280, 'at' => [450, 478], 's' => .78, 'a' => .69, 'b' => .84, 'below' => 26],
    ],
    'steps' => [
      ['from' => 0,   't' => 'Flexible element', 'd' => 'Rubber or urethane between the two hubs. It carries the torque and soaks up shock, vibration and misalignment.'],
      ['from' => .25, 't' => 'Motor hub',        'd' => 'Bored and keyed to the motor shaft, then locked with a set screw.'],
      ['from' => .40, 't' => 'Machine hub',      'd' => 'The same on the driven side. The two hubs never touch: only the element joins them.'],
      ['from' => .55, 't' => 'Motor shaft',      'd' => 'The driving shaft. Its diameter sets the bore of the motor hub.'],
      ['from' => .69, 't' => 'Machine shaft',    'd' => 'The driven shaft of your pump, fan, gearbox or conveyor.'],
    ],
  ],
];
// where each part ends up (move, and its name tag), worked out once here
foreach ($inSets as $k => $set) {
  foreach ($set['parts'] as $i => $p) {
    $cx = $p['cx'] ?? 300; $cy = $p['cy'] ?? 280; $s = $p['s'];
    if (isset($p['at'])) { $p['tx'] = ($p['at'][0] - 300 - ($cx - 300) * $s) / 600; $p['ty'] = ($p['at'][1] - 280 - ($cy - 280) * $s) / 600; }
    $fx = 300 + ($cx - 300) * $s + $p['tx'] * 600; $fy = 280 + ($cy - 280) * $s + $p['ty'] * 600;
    $p['tagx'] = round($fx / 6, 2); $p['tagy'] = round(($fy + $p['below'] * $s) / 6 + 3, 2);
    $p['n'] = sprintf('%02d', $i + 1);
    $inSets[$k]['parts'][$i] = $p;
  }
}
$inPart = function (string $set, array $p) {
  if ($set === 'gearbox') return rt_gearbox_part($p['id']);
  if ($set === 'coupling') return rt_coupling_part($p['id']);
  return $p['spin'] ? '<div class="' . $p['spin'] . '">' . rt_part($p['id']) . '</div>' : rt_part($p['id']);
};

// Reach map: Surat head office plus the support hubs. Positions come from real longitude/latitude.
$places = [
  'surat'     => ['name' => 'Surat',     'lon' => 72.8311, 'lat' => 21.1702, 'side' => 'l', 'hq' => true],
  'ahmedabad' => ['name' => 'Ahmedabad', 'lon' => 72.5714, 'lat' => 23.0225, 'side' => 'r'],
  'mumbai'    => ['name' => 'Mumbai',    'lon' => 72.8777, 'lat' => 19.0760, 'side' => 'l'],
  'pune'      => ['name' => 'Pune',      'lon' => 73.8567, 'lat' => 18.5204, 'side' => 'r'],
  'delhi'     => ['name' => 'Delhi NCR', 'lon' => 77.2090, 'lat' => 28.6139, 'side' => 'r'],
  'chennai'   => ['name' => 'Chennai',   'lon' => 80.2707, 'lat' => 13.0827, 'side' => 'r'],
];
$kmFrom = function ($a, $b) {
  $r = 6371; $p1 = deg2rad($a['lat']); $p2 = deg2rad($b['lat']);
  $h = sin(($p2 - $p1) / 2) ** 2 + cos($p1) * cos($p2) * sin(deg2rad($b['lon'] - $a['lon']) / 2) ** 2;
  return (int)round(2 * $r * asin(sqrt($h)) / 10) * 10;
};
foreach ($places as $k => &$p) {
  [$p['x'], $p['y']] = rt_india_xy($p['lon'], $p['lat']);
  $p['km'] = empty($p['hq']) ? $kmFrom($places['surat'], $p) : 0;
}
unset($p);
$hq = $places['surat'];
$route = function ($c) use ($hq) {
  $vx = $c['x'] - $hq['x']; $vy = $c['y'] - $hq['y']; $len = sqrt($vx * $vx + $vy * $vy) ?: 1;
  $bend = .24 * $len; $mx = ($hq['x'] + $c['x']) / 2 + $vy / $len * $bend; $my = ($hq['y'] + $c['y']) / 2 - $vx / $len * $bend;
  return sprintf('M%.1f %.1fQ%.1f %.1f %.1f %.1f', $hq['x'], $hq['y'], $mx, $my, $c['x'], $c['y']);
};

// A looping sensor trace for the condition-monitoring tile (whole waves only, so two copies join seamlessly)
$wave = function ($parts, $mid = 65) {
  $d = '';
  for ($x = 0; $x <= 800; $x += 5) {
    $y = $mid;
    foreach ($parts as [$amp, $n, $ph]) { $y += $amp * sin(2 * M_PI * $n * $x / 800 + $ph); }
    $d .= ($x ? 'L' : 'M') . $x . ' ' . round($y, 1);
  }
  return $d;
};
$waveMain = $wave([[24, 3, 0], [10, 11, 1.3], [5, 29, .4]]);
$waveSoft = $wave([[16, 2, 2], [7, 7, 0]]);

$marquee = ['Type E-Xtra', 'S-2000', 'Grip-Tight', 'Torque-Arm II', 'Quantis', 'Raptor', 'Para-Flex', 'Optify', 'Groz Tools'];
$star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" stroke="#111" stroke-width="3.4" stroke-linecap="round" fill="none"/></svg>';
?>
<?= rt_bearing_sprite() ?>

<!-- 01 Hero -->
<section class="rt-hero rt-dark rt-gridbg" data-live>
  <div class="rt-wrap rt-hero__grid">
    <div class="rt-hero__copy">
      <p class="rt-label rt-now">Authorized Dodge distributor · Surat · Since 1985</p>
      <h1 class="rt-display rt-words" data-now><?= rt_words('Keep India’s machines turning.', ['turning.']) ?></h1>
      <p class="rt-lead rt-now" style="--d:3">Genuine Dodge bearings, gearing and couplings, plus <?= number_format($nTools) ?> Groz tools at official MRP. Stocked in Surat, shipped across India.</p>
      <form class="rt-hsearch rt-now" style="--d:4" action="search.php" method="get" role="search" data-pal-form>
        <?= rt_icon('search') ?>
        <input type="search" name="q" placeholder="Search <?= number_format($nAll) ?> parts, tools and manuals" aria-label="Search parts, tools and manuals" autocomplete="off" data-pal-input>
        <kbd>/</kbd>
        <button class="rt-btn rt-btn--primary" type="submit" aria-label="Search"><?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></button>
      </form>
      <div class="rt-chips rt-now" style="--d:5">
        <span class="rt-chips__label">Popular</span>
        <a class="rt-chip" href="search.php?q=Type+E" data-pal-q="Type E">Type E</a>
        <a class="rt-chip" href="search.php?q=Torque-Arm" data-pal-q="Torque-Arm">Torque-Arm II</a>
        <a class="rt-chip" href="search.php?q=Raptor" data-pal-q="Raptor">Raptor</a>
        <a class="rt-chip" href="search.php?q=grease+gun" data-pal-q="grease gun">Grease guns</a>
      </div>
      <ul class="rt-ticks rt-now" style="--d:6">
        <li><?= rt_icon('check') ?>100% genuine</li>
        <li><?= rt_icon('shield') ?>Factory warranty</li>
        <li><?= rt_icon('truck') ?>24-hour dispatch on stocked items</li>
      </ul>
    </div>

    <div class="rt-stage" role="img" aria-label="Animated drawing of a Dodge mounted bearing">
      <div class="rt-bear__rig" data-tilt>
        <div class="rt-part" style="--z:0px"><div class="rt-part__in" style="--k:0"><?= rt_part('housing') ?></div></div>
        <div class="rt-part" style="--z:18px"><div class="rt-part__in" style="--k:1"><?= rt_part('outer') ?></div></div>
        <div class="rt-part" style="--z:34px"><div class="rt-part__in" style="--k:2"><div class="rt-spin rt-spin--slow"><?= rt_part('cage') ?></div></div></div>
        <div class="rt-part" style="--z:48px"><div class="rt-part__in" style="--k:3"><div class="rt-spin"><?= rt_part('inner') ?></div></div></div>
        <div class="rt-part" style="--z:62px"><div class="rt-part__in" style="--k:4"><div class="rt-spin"><?= rt_part('shaft') ?></div></div></div>
        <svg class="rt-blue" viewBox="0 0 600 600" aria-hidden="true">
          <defs><marker id="rt-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 1.5 10 5 0 8.5z" fill="#ff6b00"/></marker></defs>
          <path class="ln cl" d="M14 280H586M300 60V520"/>
          <path class="ln" d="M50 500V544M550 500V544M556 492H600"/>
          <path class="ln dim" d="M52 532H548" marker-start="url(#rt-ar)" marker-end="url(#rt-ar)"/>
          <path class="ln dim" d="M592 282V490" marker-start="url(#rt-ar)" marker-end="url(#rt-ar)"/>
          <path class="ln dim" d="M336 244 430 150H520"/>
          <text x="300" y="524" text-anchor="middle">A</text>
          <text x="604" y="392">H</text>
          <text x="474" y="142" text-anchor="middle">Ø d</text>
        </svg>
        <div class="rt-spec"><b>Mounted bearings</b><span><em>Bore</em>1-3/16 – 7 in</span><span><em>Housing</em>Cast iron</span><span><em>Seal</em>XTS triple-lip</span></div>
        <div class="rt-live"><span class="rt-dot"></span>Ready stock · Surat</div>
      </div>
    </div>
  </div>
</section>

<!-- 02 Marquee -->
<div class="rt-marquee" role="marquee" data-live aria-label="Product lines">
  <div class="rt-marquee__track">
    <?php for ($copy = 0; $copy < 2; $copy++): ?>
    <div class="rt-marquee__set"<?= $copy ? ' aria-hidden="true"' : '' ?>>
      <?php foreach ($marquee as $m): ?><span class="rt-marquee__it"><?= htmlspecialchars($m) ?><?= $star ?></span><?php endforeach; ?>
    </div>
    <?php endfor; ?>
  </div>
</div>

<!-- 03 What's inside: the scroll takes the chosen part apart (bearing, gearbox or coupling) -->
<?= rt_parts_defs() ?>
<section class="rt-inside rt-dark" data-inside data-live>
  <div class="rt-inside__stick">
    <div class="rt-wrap rt-inside__grid">
      <div class="rt-inside__copy">
        <p class="rt-label">Inside the part</p>
        <div class="rt-inswitch" role="group" aria-label="Choose a part">
          <span class="rt-inswitch__pill" aria-hidden="true"></span>
          <?php $first = true; foreach ($inSets as $key => $set): ?>
          <button class="rt-inswitch__b" type="button" data-inset-go="<?= $key ?>" aria-pressed="<?= $first ? 'true' : 'false' ?>"><?= rt_icon($set['icon']) ?><span><?= $set['tab'] ?></span></button>
          <?php $first = false; endforeach; ?>
        </div>
        <?php $first = true; foreach ($inSets as $key => $set): ?>
        <div class="rt-incopy" data-inset="<?= $key ?>"<?= $first ? '' : ' hidden' ?>>
          <h2 class="rt-h2 rt-words"><?= rt_words($set['h'], $set['hl']) ?></h2>
          <ol class="rt-steps">
            <li class="rt-steps__rail" aria-hidden="true"><span class="rt-steps__fill"></span></li>
            <?php foreach ($set['steps'] as $i => $s): ?>
            <li class="rt-step<?= $i === 0 ? ' is-on' : '' ?>" data-from="<?= $s['from'] ?>">
              <span class="rt-step__n"><?= sprintf('%02d', $i + 1) ?></span>
              <span class="rt-step__t"><?= $s['t'] ?></span>
              <span class="rt-step__d"><?= $s['d'] ?></span>
            </li>
            <?php endforeach; ?>
          </ol>
          <a class="rt-btn rt-btn--primary rt-inside__cta" href="<?= $set['cta'][0] ?>"><?= $set['cta'][1] ?> <?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></a>
        </div>
        <?php $first = false; endforeach; ?>
      </div>
      <div class="rt-stage" aria-hidden="true">
        <?php $first = true; foreach ($inSets as $key => $set): ?>
        <div class="rt-inset<?= $first ? ' is-cur' : '' ?>" data-inset="<?= $key ?>">
          <svg class="rt-stage__cl" viewBox="0 0 600 600"><path d="<?= $set['cl'] ?>" stroke="rgba(255,255,255,.25)" stroke-dasharray="18 5 3 5" fill="none"/></svg>
          <?php foreach ($set['parts'] as $p): ?>
          <div class="rt-part" data-to="<?= round($p['tx'], 4) . ',' . round($p['ty'], 4) . ",{$p['s']},{$p['a']},{$p['b']}" ?>"<?= isset($p['z']) ? ' style="z-index:' . $p['z'] . '"' : '' ?>><?= $inPart($key, $p) ?></div>
          <?php endforeach; ?>
          <?php foreach ($set['parts'] as $p): ?>
          <span class="rt-tag" data-at="<?= $p['b'] ?>" style="--x:<?= $p['tagx'] ?>%;--y:<?= $p['tagy'] ?>%"><b><?= $p['n'] ?></b><?= $p['name'] ?></span>
          <?php endforeach; ?>
        </div>
        <?php $first = false; endforeach; ?>
      </div>
    </div>
  </div>
</section>

<!-- 04 Products -->
<section class="rt-sec rt-paper">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Products</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('Every link in the drive train.', ['drive', 'train.']) ?></h2>
      </div>
      <a class="rt-more rt-rv" href="catalog.php">View full catalog <?= rt_icon('arrow') ?></a>
    </div>
    <div class="rt-bento">
      <a class="rt-tile rt-tile--a rt-tile--photo rt-rv" href="catalog.php?cat=mounted">
        <span class="rt-tile__img"><img src="images/web/bearing.webp" alt="Dodge mounted bearing" width="640" height="640" loading="lazy" decoding="async"></span>
        <span class="rt-tile__top"><span>01 · Bearings</span><span class="rt-tile__go"><?= rt_icon('arrow') ?></span></span>
        <span><span class="rt-tile__title">Mounted bearings</span><span class="rt-tile__sub">Type E-Xtra · S-2000 · Grip-Tight</span></span>
      </a>
      <a class="rt-tile rt-tile--b rt-tile--photo rt-rv" style="--d:1" href="catalog.php?cat=gear">
        <span class="rt-tile__img"><img src="images/web/gearing.webp" alt="Dodge enclosed gear reducers" width="512" height="512" loading="lazy" decoding="async"></span>
        <span class="rt-tile__top"><span>02 · Gearing</span><span class="rt-tile__go"><?= rt_icon('arrow') ?></span></span>
        <span><span class="rt-tile__title">Enclosed gearing</span><span class="rt-tile__sub">Torque-Arm II · Quantis</span></span>
      </a>
      <a class="rt-tile rt-tile--c rt-tile--photo rt-rv" style="--d:2" href="catalog.php?cat=coupling">
        <span class="rt-tile__img"><img src="images/web/drive-train.webp" alt="Motor, coupling and gearbox on a test stand" width="1184" height="880" loading="lazy" decoding="async"></span>
        <span class="rt-tile__top"><span>03 · Couplings</span><span class="rt-tile__go"><?= rt_icon('arrow') ?></span></span>
        <span><span class="rt-tile__title">Couplings</span><span class="rt-tile__sub">Raptor · Para-Flex</span></span>
      </a>
      <a class="rt-tile rt-tile--d rt-rv" href="catalog.php?cat=iiot" data-live>
        <span class="rt-wave" aria-hidden="true"><span class="rt-wave__track">
          <?php for ($copy = 0; $copy < 2; $copy++): ?>
          <svg viewBox="0 0 800 130" preserveAspectRatio="none"><path class="g" d="M0 65H800M0 25H800M0 105H800"/><path class="s2" d="<?= $waveSoft ?>"/><path class="s" d="<?= $waveMain ?>"/></svg>
          <?php endfor; ?>
        </span></span>
        <span class="rt-tile__top"><span>04 · Monitoring</span><span class="rt-tile__go"><?= rt_icon('arrow') ?></span></span>
        <span>
          <span class="rt-tile__title">Optify sensors</span>
          <span class="rt-tile__chips"><span>Tri-axial vibration</span><span>Temperature</span><span>Up to 3-year battery</span><span>IP69K</span></span>
        </span>
      </a>
      <a class="rt-tile rt-tile--e rt-tile--photo rt-rv" style="--d:1" href="tools.php">
        <span class="rt-tile__img"><img src="images/web/groz-wall.webp" alt="Groz tools on display at Rolltech" width="1024" height="1024" loading="lazy" decoding="async"></span>
        <span class="rt-tile__top"><span>05 · Groz tools</span><span class="rt-tile__go"><?= rt_icon('arrow') ?></span></span>
        <span><span class="rt-tile__title"><?= number_format($nTools) ?> Groz tools</span><span class="rt-tile__sub"><?= count($GROZ_CATEGORIES) ?> categories · official MRP</span></span>
      </a>
    </div>
  </div>
</section>

<!-- 05 Numbers -->
<section class="rt-sec rt-dark" style="padding-block:clamp(72px,9vw,130px)">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Why Rolltech</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('Uptime insurance for your plant.', ['plant.']) ?></h2>
      </div>
      <p class="rt-lead rt-rv" style="--d:2">Leading Indian industries trust Rolltech and Dodge because we provide more than parts. We provide reliability.</p>
    </div>
    <div class="rt-stats rt-rv">
      <div class="rt-stat"><span class="rt-stat__num" data-odo>1985</span><span class="rt-stat__label">Serving industry since</span></div>
      <div class="rt-stat"><span class="rt-stat__num"><span data-odo><?= number_format($nTools) ?></span></span><span class="rt-stat__label">Groz tools listed with MRP</span></div>
      <div class="rt-stat"><span class="rt-stat__num" data-odo><?= $nDocs ?></span><span class="rt-stat__label">Manuals, catalogues and drawings</span></div>
      <div class="rt-stat"><span class="rt-stat__num" data-odo><?= count($places) ?></span><span class="rt-stat__label">Cities with Rolltech support</span></div>
    </div>
  </div>
</section>

<!-- 06 Groz -->
<section class="rt-sec rt-paper">
  <div class="rt-wrap rt-groz">
    <div class="rt-groz__media rt-rv">
      <img src="images/web/groz-wall.webp" alt="Groz tool wall in the Rolltech store" width="1024" height="1024" loading="lazy" decoding="async">
      <div class="rt-groz__badge"><strong>MRP</strong><span>Official Groz prices</span></div>
    </div>
    <div class="rt-groz__copy">
      <p class="rt-label rt-rv">Groz tools</p>
      <h2 class="rt-h2 rt-words"><?= rt_words(number_format($nTools) . ' Groz tools. Official MRP.', [number_format($nTools)]) ?></h2>
      <p class="rt-lead rt-rv">Hand and precision tools, lubrication, fluid handling and workshop equipment, sourced through Rolltech with genuine warranty.</p>
      <div class="rt-bars" data-reveal>
        <?php $i = 0; foreach ($GROZ_CATEGORIES as $key => $name): $n = (int)($grozCount[$key] ?? 0); ?>
        <a class="rt-bar" href="tools.php?cat=<?= urlencode($key) ?>#tools" style="--d:<?= $i++ ?>">
          <span class="rt-bar__name"><?= htmlspecialchars($name) ?><?= rt_icon('arrow') ?></span>
          <span class="rt-bar__n"><?= $n ?></span>
          <span class="rt-bar__track"><span class="rt-bar__fill" style="--v:<?= round(max($n / $grozMax, .02), 3) ?>"></span></span>
        </a>
        <?php endforeach; ?>
      </div>
      <a class="rt-btn rt-btn--dark rt-rv" href="tools.php">See all Groz tools <?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></a>
    </div>
  </div>
</section>

<!-- 07 Reach across India (interactive map) -->
<section class="rt-sec rt-dark rt-reach" id="reach" data-live>
  <div class="rt-wrap rt-reach__grid">
    <div class="rt-reach__copy">
      <p class="rt-label rt-rv">Nationwide support</p>
      <h2 class="rt-h2 rt-words"><?= rt_words('Our reach across India.', ['India.']) ?></h2>
      <p class="rt-lead rt-rv">Head office and warehouse in Surat, with Rolltech engineers in India’s industrial hubs. Move over the map, or tap a city, to see the support nearest your plant.</p>
      <div class="rt-cities rt-rv">
        <?php foreach ($places as $key => $p): ?>
        <button class="rt-cityb<?= !empty($p['hq']) ? ' rt-cityb--hq' : '' ?>" type="button" data-city="<?= $key ?>">
          <i></i><strong><?= $p['name'] ?></strong>
          <small><?= !empty($p['hq']) ? 'Head office · warehouse' : '≈ ' . number_format($p['km']) . ' km from Surat' ?></small>
        </button>
        <?php endforeach; ?>
      </div>
      <div class="rt-hero__actions rt-rv">
        <a class="rt-btn rt-btn--primary" href="contact.php">Contact nearest branch <?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></a>
        <a class="rt-btn rt-btn--ghost" href="tel:+918000104000"><?= rt_icon('phone') ?> +91 80001 04000</a>
      </div>
    </div>

    <div class="rt-map rt-rv" data-map data-proj="<?= rt_india_proj() ?>">
      <div class="rt-map__area">
        <svg class="rt-map__india" viewBox="0 0 <?= RT_INDIA_W ?> <?= RT_INDIA_H ?>" aria-hidden="true">
          <defs><pattern id="rt-dotpat" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="6.5" cy="6.5" r="1.7" fill="rgba(255,255,255,.17)"/></pattern></defs>
          <path id="rt-in-main" class="rt-map__land" pathLength="1" d="<?= RT_INDIA_MAIN ?>"/>
          <use href="#rt-in-main" class="rt-map__dotfill"/>
          <path class="rt-map__isl" d="<?= RT_INDIA_ISLANDS ?>"/>
          <g class="rt-map__dots"><?= RT_INDIA_DOTS ?></g>
        </svg>
        <svg class="rt-map__routes" viewBox="0 0 <?= RT_INDIA_W ?> <?= RT_INDIA_H ?>" aria-hidden="true">
          <?php foreach ($places as $key => $p): if (!empty($p['hq'])) continue; ?>
          <path id="rt-r-<?= $key ?>" class="rt-route" data-city="<?= $key ?>" d="<?= $route($p) ?>"/>
          <?php endforeach; ?>
          <line class="rt-probe" x1="0" y1="0" x2="0" y2="0"/>
          <circle class="rt-probe-dot" r="10" cx="-50" cy="-50"/>
          <?php $j = 0; foreach ($places as $key => $p): if (!empty($p['hq'])) continue; $dur = round(1.5 + $p['km'] / 700, 2); ?>
          <circle class="rt-parcel" r="7" opacity="0">
            <animateMotion dur="<?= $dur ?>s" begin="<?= 2.2 + $j * .35 ?>s" repeatCount="indefinite"><mpath href="#rt-r-<?= $key ?>"/></animateMotion>
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.12;.82;1" dur="<?= $dur ?>s" begin="<?= 2.2 + $j++ * .35 ?>s" repeatCount="indefinite"/>
          </circle>
          <?php endforeach; ?>
        </svg>
        <div class="rt-pins">
          <?php foreach ($places as $key => $p): $hqp = !empty($p['hq']); ?>
          <button class="rt-pin<?= $hqp ? ' rt-pin--hq' : '' ?><?= $p['side'] === 'l' ? ' rt-pin--l' : '' ?>" type="button" data-city="<?= $key ?>"
            data-x="<?= $p['x'] ?>" data-y="<?= $p['y'] ?>" data-lat="<?= $p['lat'] ?>" data-lon="<?= $p['lon'] ?>" data-km="<?= $p['km'] ?>" data-name="<?= $p['name'] ?>"
            style="--x:<?= round($p['x'] / RT_INDIA_W * 100, 3) ?>%;--y:<?= round($p['y'] / RT_INDIA_H * 100, 3) ?>%"
            aria-label="<?= $p['name'] ?><?= $hqp ? ', head office and warehouse' : ', support hub' ?>">
            <span class="rt-pin__ring"></span><span class="rt-pin__dot"></span><span class="rt-pin__label"><?= $p['name'] ?><?= $hqp ? '<b>HQ</b>' : '' ?></span>
          </button>
          <?php endforeach; ?>
        </div>
        <div class="rt-map__read" aria-hidden="true"><span data-read-a><?= sprintf('%.2f°N · %.2f°E', $hq['lat'], $hq['lon']) ?></span><span data-read-b>Rolltech HQ · <b>Surat</b></span></div>
      </div>
      <div class="rt-map__card" aria-live="polite">
        <div class="in">
          <span class="k">Head office · Warehouse</span>
          <span class="n">Surat</span>
          <span class="m">A-Wing, Industrial Estate, Surat 395010, Gujarat</span>
          <div class="a"><a class="rt-btn rt-btn--primary" href="tel:+918000104000"><?= rt_icon('phone') ?><span class="t">Call</span></a><a class="rt-btn rt-btn--ghost" href="https://www.google.com/maps/search/?api=1&amp;query=A-Wing%20Industrial%20Estate%20Surat%20395010" target="_blank" rel="noopener">Directions</a></div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 08 Technical library -->
<section class="rt-sec rt-paper" style="padding-bottom:clamp(84px,10vw,140px)">
  <div class="rt-wrap">
    <div class="rt-lib rt-rv">
      <div class="rt-lib__copy">
        <p class="rt-label">Technical library</p>
        <h2 class="rt-h2">Every manual, one search away.</h2>
        <p class="rt-lead">Installation manuals, engineering catalogues and drawings for Dodge products, free to download.</p>
        <form class="rt-lsearch" action="library.php#docs" method="get" role="search">
          <?= rt_icon('search') ?>
          <input type="search" name="q" placeholder="e.g. Torque-Arm, S-2000, Raptor" aria-label="Search the technical library">
          <button class="rt-btn rt-btn--dark" type="submit">Search</button>
        </form>
      </div>
      <div class="rt-docs">
        <?php foreach ($libLinks as $l): ?>
        <a class="rt-doc" href="library.php?shelf=<?= urlencode($l['shelf']) ?>#docs">
          <span class="rt-doc__icon"><?= rt_icon($l['icon']) ?></span>
          <span><strong><?= $l['label'] ?></strong><span><?= (int)($shelfCount[$l['shelf']] ?? 0) ?> files</span></span>
        </a>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>

<!-- 09 Call to action -->
<section class="rt-sec rt-final">
  <div class="rt-wrap rt-final__grid">
    <div>
      <p class="rt-label rt-rv">Talk to Rolltech</p>
      <h2 class="rt-final__h rt-words" style="margin-top:22px"><?= rt_words('Need a part today?') ?></h2>
      <p class="rt-lead rt-rv">Send us your part list or call the sales desk in Surat. Our engineers help you pick the right Dodge part.</p>
    </div>
    <div class="rt-acts rt-rv" style="--d:2">
      <a class="rt-act" href="tel:+918000104000"><span class="rt-act__icon"><?= rt_icon('phone') ?></span><span><strong>+91 80001 04000</strong><span>Call the sales desk</span></span><?= rt_icon('arrow') ?></a>
      <a class="rt-act" href="mailto:crm@rolltech.in"><span class="rt-act__icon"><?= rt_icon('mail') ?></span><span><strong>crm@rolltech.in</strong><span>Email your enquiry or part list</span></span><?= rt_icon('arrow') ?></a>
      <a class="rt-act" href="contact.php"><span class="rt-act__icon"><?= rt_icon('tag') ?></span><span><strong>Request a quote</strong><span>Tell us the parts you need</span></span><?= rt_icon('arrow') ?></a>
    </div>
  </div>
</section>

<?php include 'footer.php'; ?>

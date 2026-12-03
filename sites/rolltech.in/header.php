<?php
require_once __DIR__ . '/inc/icons.php';

$page = basename($_SERVER['PHP_SELF'], '.php');
$titles = [
  'index'   => 'Rolltech x Dodge | Authorized Industrial Distributor India',
  'catalog' => 'Dodge Products – Rolltech Inc.',
  'tools'   => 'Groz Tools at Official MRP – Rolltech Inc.',
  'library' => 'Technical Library – Rolltech Inc.',
  'about'   => 'About Rolltech Inc. – Surat, since 1985',
  'contact' => 'Contact & Quote – Rolltech Inc.',
  'search'  => 'Search – Rolltech Inc.',
];
$descriptions = [
  'index'  => 'Rolltech Inc., Surat: authorized Dodge distributor for genuine mounted bearings, enclosed gearing and couplings, plus Groz tools at official MRP. Serving Indian industry since 1985.',
  'search'  => 'Search Dodge products, Groz tools and technical documents from Rolltech Inc.',
  'catalog' => 'Genuine Dodge mounted bearings, enclosed gearing, couplings and OPTIFY condition monitoring from Rolltech Inc., authorized Dodge distributor in Surat.',
  'tools'   => 'Groz hand tools, lubrication, fluid handling and workshop equipment at official MRP, from Rolltech Inc., Surat.',
  'library' => 'Free Dodge installation manuals, engineering catalogues and drawings: search and download from the Rolltech technical library.',
  'about'   => 'Rolltech Inc. has supplied Indian industry from Surat since 1985: authorized Dodge distributor and Groz tools partner.',
  'contact' => 'Call, email or send a quote request to Rolltech Inc., A-Wing, Industrial Estate, Surat 395010, Gujarat.',
];
$title = $titles[$page] ?? 'Rolltech Inc.';
$description = $descriptions[$page] ?? 'Rolltech Inc. — authorized Dodge distributor and Groz tools partner in Surat, Gujarat.';

$RT_V = '20261203t4'; // bump when assets/rt.css or assets/rt.js change

$nav = [
  'catalog' => 'Products',
  'tools'   => 'Groz Tools',
  'library' => 'Library',
  'about'   => 'About',
  'contact' => 'Contact',
];
?>
<!DOCTYPE html>
<html lang="en" class="no-js" data-v="<?= $RT_V ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= htmlspecialchars($title) ?></title>
<meta name="description" content="<?= htmlspecialchars($description) ?>">
<meta name="theme-color" content="#ffffff">
<meta property="og:title" content="<?= htmlspecialchars($title) ?>">
<meta property="og:description" content="<?= htmlspecialchars($description) ?>">
<meta property="og:image" content="images/web/warehouse.webp">
<link rel="icon" href="images/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=JetBrains+Mono:wght@400;500;600&display=swap">
<link rel="stylesheet" href="assets/rt.css?v=<?= $RT_V ?>">
<script>
// Turn on the motion styles. If the site script never arrives, show everything plainly after 3 seconds.
document.documentElement.className = document.documentElement.className.replace('no-js', 'js');
// White is the default look; a visitor who picked dark gets it back before the page paints.
try { if (localStorage.getItem('rt-theme') === 'dark') { document.documentElement.setAttribute('data-theme', 'dark'); document.querySelector('meta[name="theme-color"]').content = '#0b0c0e'; } } catch (e) {}
setTimeout(function () { if (!window.RT_READY) document.documentElement.classList.remove('js'); }, 3000);
</script>
</head>
<body class="rt rt-p-<?= htmlspecialchars($page) ?>">
<a class="rt-skip" href="#main">Skip to content</a>

<header class="rt-nav" id="rt-header">
  <div class="rt-nav__bar">
    <a class="rt-nav__brand" href="index.php" aria-label="Rolltech Inc. — home">
      <img src="images/web/rolltech-logo.png" alt="Rolltech Inc." width="94" height="40">
    </a>
    <nav class="rt-nav__links" aria-label="Main">
      <span class="rt-nav__blob" aria-hidden="true"></span>
      <?php foreach ($nav as $key => $label): ?>
      <a href="<?= $key ?>.php"<?= $page === $key ? ' aria-current="page"' : '' ?>><?= $label ?></a>
      <?php endforeach; ?>
    </nav>
    <button class="rt-nav__search" type="button" data-palette aria-label="Search parts, tools and manuals">
      <?= rt_icon('search') ?><span>Search</span><kbd>/</kbd>
    </button>
    <button class="rt-nav__theme" type="button" data-theme-toggle aria-label="Switch to dark mode" title="Switch to dark mode"><?= rt_icon('moon', 'rt-i rt-nav__moon') ?><?= rt_icon('sun', 'rt-i rt-nav__sun') ?></button>
    <a class="rt-btn rt-btn--primary rt-btn--sm rt-nav__cta" href="contact.php#quote" data-quote-link>Get a quote<span class="rt-qn" data-qn hidden></span></a>
    <button class="rt-nav__menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="rt-menu"><?= rt_icon('menu') ?></button>
  </div>
</header>

<div class="rt-menu" id="rt-menu" role="dialog" aria-modal="true" aria-label="Menu" hidden>
  <div class="rt-menu__top">
    <a class="rt-nav__brand" href="index.php"><img src="images/web/rolltech-logo.png" alt="Rolltech Inc." width="94" height="40"></a>
    <button class="rt-nav__menu rt-menu__close" type="button" aria-label="Close menu"><?= rt_icon('close') ?></button>
  </div>
  <nav class="rt-menu__links" aria-label="Menu">
    <a href="index.php" style="--i:0"<?= $page === 'index' ? ' aria-current="page"' : '' ?>><span>00</span>Home</a>
    <?php $i = 1; foreach ($nav as $key => $label): ?>
    <a href="<?= $key ?>.php" style="--i:<?= $i ?>"<?= $page === $key ? ' aria-current="page"' : '' ?>><span><?= sprintf('%02d', $i++) ?></span><?= $label ?></a>
    <?php endforeach; ?>
  </nav>
  <div class="rt-menu__foot">
    <a class="rt-btn rt-btn--primary" href="contact.php">Get a quote <?= rt_icon('arrow', 'rt-i rt-i--arrow') ?></a>
    <a class="rt-btn rt-btn--ghost" href="tel:+918000104000"><?= rt_icon('phone') ?> +91 80001 04000</a>
  </div>
</div>

<div class="rt-pal" id="rt-pal" role="dialog" aria-modal="true" aria-label="Search" hidden>
  <div class="rt-pal__scrim" data-pal-close></div>
  <div class="rt-pal__box">
    <form class="rt-pal__form" action="search.php" method="get" role="search">
      <?= rt_icon('search', 'rt-i rt-pal__icon') ?>
      <input id="rt-pal-q" name="q" type="search" placeholder="Part number, series, tool or manual" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" aria-label="Search" aria-controls="rt-pal-list" aria-autocomplete="list" role="combobox" aria-expanded="true">
      <button class="rt-pal__esc" type="button" data-pal-close aria-label="Close search">Esc</button>
    </form>
    <div class="rt-pal__list" id="rt-pal-list" role="listbox" aria-label="Results"></div>
    <div class="rt-pal__foot" aria-hidden="true">
      <span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span>
      <span class="rt-pal__hint">Press <kbd>/</kbd> anywhere to search</span>
    </div>
  </div>
</div>

<div id="main" tabindex="-1"></div>

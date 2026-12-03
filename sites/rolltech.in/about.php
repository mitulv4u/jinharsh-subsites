<?php
include 'header.php';
require_once __DIR__ . '/inc/catalog.php';
require_once __DIR__ . '/inc/drawings.php';
@include_once 'tools_data.php';
@include_once 'library_data.php';
@include_once 'products_data.php';

$years = (int)date('Y') - 1985;
$nTools = count($GROZ_TOOLS ?? []);
$nDocs = count(rt_library_docs($LIBRARY_PDFS ?? []));
$nDodge = count($DODGE_CATALOG ?? []);

$brands = ['Dodge', 'Groz', 'Timken', 'ABC', 'Rollix', 'NRB', 'PowerBuild', 'Baldor', 'Stearns', 'Philadelphia Gear', 'Falk', 'Pidilite', 'Finishol'];
$star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" stroke="#111" stroke-width="3.4" stroke-linecap="round" fill="none"/></svg>';

// dial ticks: a long one every 5 years, short ones between
$ticks = '';
for ($k = 0; $k < 60; $k++) {
    $a = deg2rad($k * 6 - 90); $long = $k % 5 === 0;
    $r1 = $long ? 82 : 87; $r2 = 94;
    $ticks .= sprintf('<path d="M%.2f %.2fL%.2f %.2f"%s/>', 100 + $r1 * cos($a), 100 + $r1 * sin($a), 100 + $r2 * cos($a), 100 + $r2 * sin($a), $long ? ' class="l"' : '');
}

$team = [
    ['Vikram Doshi', 'Business Head', 'Leads the Dodge and Groz business and the team that serves it.'],
    ['Chetan Patil', 'Engineering Manager', 'Technical help on MagnaGear drives, Type E bearings and load calculations.'],
    ['Nainesh Patel', 'Customer Service', 'Orders, dispatch and delivery updates, so you know when your parts arrive.'],
];
$initials = function ($n) { return implode('', array_map(function ($w) { return strtoupper($w[0]); }, array_slice(explode(' ', $n), 0, 2))); };
?>
<?= rt_bearing_sprite() ?>

<section class="rt-pagehead rt-dark rt-gridbg rt-about-head" data-live>
  <div class="rt-wrap rt-pagehead__grid">
    <div class="rt-pagehead__copy">
      <p class="rt-label rt-now">About Rolltech · Surat</p>
      <h1 class="rt-display rt-display--page rt-words" data-now><?= rt_words('Keeping India’s machines turning since 1985.', ['turning']) ?></h1>
      <p class="rt-lead rt-now" style="--d:1">Authorized channel partner for Dodge Industrial and Groz Tools in India. Stock in Surat, engineers on the phone, parts shipped across the country.</p>
    </div>
    <div class="rt-pagehead__art rt-dial" aria-hidden="true" data-reveal>
      <svg class="rt-dial__svg" viewBox="0 0 200 200" focusable="false">
        <circle cx="100" cy="100" r="97" class="rt-dial__rim"/>
        <g class="rt-dial__ticks"><?= $ticks ?></g>
        <circle cx="100" cy="100" r="70" class="rt-dial__in"/>
        <circle cx="100" cy="100" r="76" class="rt-dial__arc" pathLength="100" style="--p:<?= min(100, max(8, round($years / 50 * 100))) ?>"/>
      </svg>
      <div class="rt-dial__mid">
        <span class="rt-dial__n"><span data-odo><?= $years ?></span></span>
        <span class="rt-dial__l">years in Surat</span>
        <span class="rt-dial__y">1985 — <?= date('Y') ?></span>
      </div>
    </div>
  </div>
</section>

<div class="rt-marquee" role="marquee" data-live aria-label="Brands we supply">
  <div class="rt-marquee__track">
    <?php for ($copy = 0; $copy < 2; $copy++): ?>
    <div class="rt-marquee__set"<?= $copy ? ' aria-hidden="true"' : '' ?>>
      <?php foreach ($brands as $b): ?><span class="rt-marquee__it"><?= htmlspecialchars($b) ?><?= $star ?></span><?php endforeach; ?>
    </div>
    <?php endfor; ?>
  </div>
</div>

<section class="rt-sec rt-paper">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">What we do</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('The right part, the first time.', ['first', 'time.']) ?></h2>
      </div>
      <p class="rt-lead rt-rv" style="--d:2">A plant that stops costs money every hour. We keep genuine parts on the shelf and help you choose them, so the machine runs again quickly.</p>
    </div>
    <ol class="rt-pillars">
      <li class="rt-rv"><span class="rt-pillars__n" aria-hidden="true" data-n="01"></span><?= rt_icon('box', 'rt-i rt-i--lg') ?><strong>Stock in Surat</strong><span>Dodge pillow blocks, MagnaGear drives, Raptor couplings and Groz tools on our shelves, ready to ship across India.</span></li>
      <li class="rt-rv" style="--d:1"><span class="rt-pillars__n" aria-hidden="true" data-n="02"></span><?= rt_icon('wrench', 'rt-i rt-i--lg') ?><strong>Engineering help</strong><span>We check the application, load and shaft size with you, so the part fits and lasts.</span></li>
      <li class="rt-rv" style="--d:2"><span class="rt-pillars__n" aria-hidden="true" data-n="03"></span><?= rt_icon('shield', 'rt-i rt-i--lg') ?><strong>Genuine parts only</strong><span>Authorized channel partner for Dodge Industrial and Groz Tools in India: no grey-market stock.</span></li>
    </ol>
  </div>
</section>

<section class="rt-sec rt-dark rt-partners">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Our partners</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('Two brands we stand behind.', ['stand', 'behind.']) ?></h2>
      </div>
    </div>
    <div class="rt-partners__grid">
      <a class="rt-partner rt-rv" href="catalog.php" data-live>
        <div class="rt-partner__art rt-gridbg"><?= rt_bearing_drawing('cage-t', 'Dodge Type E bearing') ?></div>
        <div class="rt-partner__body">
          <span class="rt-partner__k">Authorized distributor</span>
          <strong class="rt-partner__t">Dodge Industrial</strong>
          <span class="rt-partner__p">For over 145 years Dodge has been a global leader in mechanical power transmission: mounted bearings, enclosed gearing, couplings and OPTIFY condition monitoring.</span>
          <span class="rt-more">See <?= $nDodge ?> Dodge product families <?= rt_icon('arrow') ?></span>
        </div>
      </a>
      <a class="rt-partner rt-rv" style="--d:1" href="tools.php" data-live>
        <div class="rt-partner__art rt-gridbg">
          <svg class="rt-stamp rt-stamp--big" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
            <defs><path id="rt-stamp-a" d="M100 100m-74 0a74 74 0 1 1 148 0a74 74 0 1 1-148 0"/></defs>
            <circle cx="100" cy="100" r="96" class="rt-stamp__bg"/>
            <g class="rt-stamp__turn"><text><textPath href="#rt-stamp-a">GROZ TOOLS · OFFICIAL MRP · ROLLTECH SURAT · </textPath></text></g>
            <text x="100" y="98" class="rt-stamp__big">GROZ</text>
            <text x="100" y="122" class="rt-stamp__small"><?= number_format($nTools) ?> TOOLS</text>
          </svg>
        </div>
        <div class="rt-partner__body">
          <span class="rt-partner__k">Channel partner</span>
          <strong class="rt-partner__t">Groz Tools</strong>
          <span class="rt-partner__p">Hand tools, lubrication, fluid handling, workshop and automotive equipment, listed here at the official Groz MRP.</span>
          <span class="rt-more">See <?= number_format($nTools) ?> Groz tools <?= rt_icon('arrow') ?></span>
        </div>
      </a>
    </div>
    <div class="rt-stats rt-rv">
      <div class="rt-stat"><span class="rt-stat__num" data-odo>1985</span><span class="rt-stat__label">Serving industry since</span></div>
      <div class="rt-stat"><span class="rt-stat__num" data-odo><?= $nDodge ?></span><span class="rt-stat__label">Dodge product families</span></div>
      <div class="rt-stat"><span class="rt-stat__num"><span data-odo><?= number_format($nTools) ?></span></span><span class="rt-stat__label">Groz tools listed with MRP</span></div>
      <div class="rt-stat"><span class="rt-stat__num" data-odo><?= $nDocs ?></span><span class="rt-stat__label">Free manuals and catalogues</span></div>
    </div>
  </div>
</section>

<section class="rt-sec rt-paper">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Also from Rolltech</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('One supplier for the whole drive.', ['whole', 'drive.']) ?></h2>
      </div>
      <p class="rt-lead rt-rv" style="--d:2">Beyond Dodge and Groz we supply these brands, so one order covers the bearing, the motor and the adhesive.</p>
    </div>
    <div class="rt-groups">
      <div class="rt-group rt-rv"><span class="rt-group__ic"><?= rt_icon('bearing', 'rt-i rt-i--lg') ?></span><strong>Bearings</strong><ul class="rt-group__b"><li>Timken</li><li>ABC</li><li>Rollix</li><li>NRB</li></ul></div>
      <div class="rt-group rt-rv" style="--d:1"><span class="rt-group__ic"><?= rt_icon('gear', 'rt-i rt-i--lg') ?></span><strong>Geared motors &amp; brakes</strong><ul class="rt-group__b"><li>PowerBuild</li><li>Baldor</li><li>Stearns</li><li>Philadelphia Gear</li><li>Falk</li></ul></div>
      <div class="rt-group rt-rv" style="--d:2"><span class="rt-group__ic"><?= rt_icon('drop', 'rt-i rt-i--lg') ?></span><strong>Industrial chemicals</strong><ul class="rt-group__b"><li>Pidilite</li><li>Finishol</li></ul></div>
    </div>
    <p class="rt-fine">All product and company names are trademarks or registered trademarks of their owners.</p>
  </div>
</section>

<section class="rt-sec rt-paper rt-team-sec" data-live>
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Our team</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('People who pick up the phone.', ['phone.']) ?></h2>
      </div>
      <p class="rt-lead rt-rv" style="--d:2">Engineers and support staff serving cement, power, steel, paper and process plants across India.</p>
    </div>
    <div class="rt-team">
      <?php foreach ($team as $k => [$name, $role, $line]): ?>
      <article class="rt-person rt-rv" style="--d:<?= $k ?>">
        <span class="rt-person__mono" aria-hidden="true"><span class="rt-person__ring"></span><?= htmlspecialchars($initials($name)) ?></span>
        <span class="rt-person__role"><?= htmlspecialchars($role) ?></span>
        <h3 class="rt-h3"><?= htmlspecialchars($name) ?></h3>
        <p><?= htmlspecialchars($line) ?></p>
      </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="rt-sec rt-final">
  <div class="rt-wrap rt-final__grid">
    <div>
      <p class="rt-label rt-rv">Talk to Rolltech</p>
      <h2 class="rt-final__h rt-words" style="margin-top:22px"><?= rt_words('Let’s keep your plant running.') ?></h2>
      <p class="rt-lead rt-rv">Call the sales desk in Surat, email your part list, or build a quote list on this site and send it in one go.</p>
    </div>
    <div class="rt-acts rt-rv" style="--d:2">
      <a class="rt-act" href="tel:+918000104000"><span class="rt-act__icon"><?= rt_icon('phone') ?></span><span><strong>+91 80001 04000</strong><span>Call the sales desk</span></span><?= rt_icon('arrow') ?></a>
      <a class="rt-act" href="mailto:crm@rolltech.in"><span class="rt-act__icon"><?= rt_icon('mail') ?></span><span><strong>crm@rolltech.in</strong><span>Email your enquiry or part list</span></span><?= rt_icon('arrow') ?></a>
      <a class="rt-act" href="contact.php#quote"><span class="rt-act__icon"><?= rt_icon('tag') ?></span><span><strong>Request a quote</strong><span>Send your quote list</span></span><?= rt_icon('arrow') ?></a>
    </div>
  </div>
</section>

<?php include 'footer.php'; ?>

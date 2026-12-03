
</main>

<footer class="rt-foot">
  <div class="rt-wrap">
    <div class="rt-foot__grid">
      <div class="rt-foot__brand">
        <img src="images/web/rolltech-logo.png" alt="Rolltech Inc." width="94" height="40" loading="lazy">
        <p>Authorized distributor of Dodge Industrial power transmission components and partner for Groz tools. Serving Indian industry from Surat since 1985.</p>
      </div>
      <div>
        <p class="rt-foot__title">Products</p>
        <ul class="rt-foot__links">
          <li><a href="catalog.php?cat=mounted">Mounted bearings</a></li>
          <li><a href="catalog.php?cat=gear">Enclosed gearing</a></li>
          <li><a href="catalog.php?cat=coupling">Couplings</a></li>
          <li><a href="catalog.php?cat=iiot">Condition monitoring</a></li>
          <li><a href="tools.php">Groz tools</a></li>
        </ul>
      </div>
      <div>
        <p class="rt-foot__title">Company</p>
        <ul class="rt-foot__links">
          <li><a href="about.php">About us</a></li>
          <li><a href="library.php">Technical library</a></li>
          <li><a href="search.php">Search</a></li>
          <li><a href="contact.php">Contact</a></li>
        </ul>
      </div>
      <div>
        <p class="rt-foot__title">Get in touch</p>
        <ul class="rt-foot__links rt-foot__contact">
          <li><a href="tel:+918000104000"><?= rt_icon('phone') ?> +91 80001 04000</a></li>
          <li><a href="mailto:crm@rolltech.in"><?= rt_icon('mail') ?> crm@rolltech.in</a></li>
          <li><span><?= rt_icon('pin') ?> A-Wing, Industrial Estate, Surat 395010, Gujarat</span></li>
        </ul>
      </div>
    </div>
  </div>
  <p class="rt-foot__word" aria-hidden="true" data-word="ROLLTECH"></p>
  <div class="rt-wrap">
    <div class="rt-foot__bottom">
      <span>© <?= date('Y') ?> Rolltech Inc. All rights reserved.</span>
      <span>Dodge®, Groz® and other product names are trademarks of their respective owners.</span>
    </div>
  </div>
</footer>

<nav class="rt-dock" aria-label="Quick actions">
  <button type="button" data-palette><?= rt_icon('search') ?><span>Search</span></button>
  <a href="tel:+918000104000"><?= rt_icon('phone') ?><span>Call</span></a>
  <a class="rt-dock__main" href="contact.php#quote" data-quote-link><?= rt_icon('tag') ?><span>Get a quote</span><span class="rt-qn" data-qn hidden></span></a>
</nav>

<?php if ($page !== 'contact'): ?>
<a class="rt-qpill" href="contact.php#quote" data-qpill hidden>
  <span class="rt-qpill__icon"><?= rt_icon('tag') ?></span>
  <span class="rt-qpill__t">Quote list</span>
  <span class="rt-qpill__n" data-qn>0</span>
  <?= rt_icon('arrow', 'rt-i rt-i--arrow') ?>
</a>
<?php endif; ?>
<p class="rt-sr" aria-live="polite" data-announce></p>
<script src="assets/rt.js?v=<?= $RT_V ?>" defer></script>
</body>
</html>

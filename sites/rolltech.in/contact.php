<?php
include 'header.php';

$mapUrl = 'https://www.google.com/maps/search/?api=1&query=A-Wing%20Industrial%20Estate%20Surat%20395010';
// ?part= (from the "Ask about a part" boxes) and ?doc= (from the library) are read by the page script.
// Without the script they still land in the message box below.
$part = isset($_GET['part']) && is_string($_GET['part']) ? trim((string)preg_replace('/^(.{0,120}).*$/su', '$1', $_GET['part'])) : '';
$doc  = isset($_GET['doc']) && is_string($_GET['doc']) ? trim((string)preg_replace('/^(.{0,120}).*$/su', '$1', $_GET['doc'])) : '';
$msg  = $doc !== '' ? 'Please send the manual or drawing for: ' . $doc : ($part !== '' ? 'Please quote for: ' . $part : '');
?>
<section class="rt-pagehead rt-dark rt-gridbg rt-contact-head" data-live>
  <div class="rt-wrap rt-pagehead__grid">
    <div class="rt-pagehead__copy">
      <p class="rt-label rt-now">Contact · Surat</p>
      <h1 class="rt-display rt-display--page rt-words" data-now><?= rt_words('Tell us the part. We’ll do the rest.', ['rest.']) ?></h1>
      <p class="rt-lead rt-now" style="--d:1">Call the sales desk, email your part list, or send the quote list you built on this site. One message is enough.</p>
    </div>
    <ul class="rt-cways">
      <li class="rt-rv" style="--d:1">
        <a class="rt-cway" href="tel:+918000104000">
          <span class="rt-cway__ic"><?= rt_icon('phone') ?></span>
          <span class="rt-cway__t"><span>Call the sales desk</span><strong>+91 80001 04000</strong></span>
          <?= rt_icon('arrow') ?>
        </a>
      </li>
      <li class="rt-rv" style="--d:2">
        <a class="rt-cway" href="mailto:crm@rolltech.in">
          <span class="rt-cway__ic"><?= rt_icon('mail') ?></span>
          <span class="rt-cway__t"><span>Email your enquiry</span><strong>crm@rolltech.in</strong></span>
          <?= rt_icon('arrow') ?>
        </a>
        <button class="rt-cway__copy" type="button" data-copy="crm@rolltech.in" aria-label="Copy the email address"><?= rt_icon('copy') ?><span>Copy</span></button>
      </li>
      <li class="rt-rv" style="--d:3">
        <a class="rt-cway" href="<?= $mapUrl ?>" target="_blank" rel="noopener">
          <span class="rt-cway__ic"><?= rt_icon('pin') ?></span>
          <span class="rt-cway__t"><span>Visit · opens Google Maps</span><strong>A-Wing, Industrial Estate, Surat 395010</strong></span>
          <?= rt_icon('up-right') ?>
        </a>
      </li>
    </ul>
  </div>
</section>

<section class="rt-paper rt-qsec" id="quote">
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">Request a quote</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('Your list, your details, one send.', ['one', 'send.']) ?></h2>
      </div>
      <p class="rt-lead rt-rv" style="--d:2">Check the parts and quantities, add anything missing, then send. Your email app opens with everything filled in.</p>
    </div>

    <div class="rt-qgrid">
      <div class="rt-qbox rt-rv" data-qbox>
        <div class="rt-qbox__h">
          <h3 class="rt-h3">Quote list <span class="rt-qbox__n" data-qn>0</span></h3>
          <button class="rt-qbox__clear" type="button" data-qclear hidden><?= rt_icon('trash') ?><span>Clear list</span></button>
        </div>

        <ul class="rt-qrows" data-qrows aria-label="Parts in your quote list"></ul>

        <div class="rt-qempty" data-qempty hidden>
          <span class="rt-qempty__ic"><?= rt_icon('tag', 'rt-i rt-i--lg') ?></span>
          <p class="rt-h3">Nothing in the list yet.</p>
          <p class="rt-p">Press “Add to quote” on any Dodge product or Groz tool, or type a part number below.</p>
          <div class="rt-qempty__a">
            <a class="rt-btn rt-btn--line rt-btn--sm" href="catalog.php"><?= rt_icon('bearing') ?><span>Dodge products</span></a>
            <a class="rt-btn rt-btn--line rt-btn--sm" href="tools.php"><?= rt_icon('wrench') ?><span>Groz tools</span></a>
          </div>
        </div>

        <p class="rt-qundo" data-qundo hidden><span data-qundo-t></span><button type="button" data-qundo-b><?= rt_icon('return') ?>Undo</button></p>

        <form class="rt-qadd" data-qadd autocomplete="off">
          <label class="rt-qadd__in">
            <?= rt_icon('plus') ?>
            <span class="rt-sr">Add a part number or description</span>
            <input type="text" name="part" maxlength="120" placeholder="Add a part number or description" autocapitalize="off" spellcheck="false">
          </label>
          <button class="rt-btn rt-btn--primary rt-btn--sm" type="submit"><span>Add</span></button>
        </form>
      </div>

      <form class="rt-qform rt-rv" style="--d:1" action="mailto:crm@rolltech.in" method="get" enctype="text/plain" data-qform novalidate>
        <div class="rt-qform__main" data-qform-main>
          <h3 class="rt-h3">Your details</h3>
          <div class="rt-fields">
            <label class="rt-field"><span>Name <em>required</em></span><input name="name" autocomplete="name" maxlength="80" required></label>
            <label class="rt-field"><span>Company</span><input name="company" autocomplete="organization" maxlength="100"></label>
            <label class="rt-field"><span>Phone</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20"></label>
            <label class="rt-field"><span>Email</span><input name="email" type="email" autocomplete="email" maxlength="120" autocapitalize="off" spellcheck="false"></label>
            <label class="rt-field rt-field--wide"><span>City</span><input name="city" autocomplete="address-level2" maxlength="60"></label>
            <label class="rt-field rt-field--wide"><span>Message</span><textarea name="body" rows="4" maxlength="1500" placeholder="Application, shaft size, delivery place, anything that helps"><?= htmlspecialchars($msg) ?></textarea></label>
          </div>
          <p class="rt-ferr" data-ferr role="alert" hidden></p>
          <label class="rt-check"><input type="checkbox" data-remember checked><span class="rt-check__box"><?= rt_icon('check') ?></span><span>Remember my details on this device</span></label>
          <div class="rt-qform__a">
            <button class="rt-btn rt-btn--primary" type="submit"><?= rt_icon('send') ?><span>Send by email</span></button>
            <button class="rt-btn rt-btn--ghost" type="button" data-qcopy><?= rt_icon('copy') ?><span>Copy request</span></button>
          </div>
          <p class="rt-qform__fine">Name and a phone number or email are enough. Prefer to talk? Call <a href="tel:+918000104000">+91 80001 04000</a>.</p>
        </div>

        <div class="rt-qdone" data-qdone hidden tabindex="-1">
          <span class="rt-qdone__tick"><?= rt_icon('check') ?></span>
          <p class="rt-h3">Your email is ready.</p>
          <p class="rt-p">Your email app should now show the request to crm@rolltech.in. Press send there and we will reply with prices and delivery.</p>
          <div class="rt-qform__a">
            <button class="rt-btn rt-btn--primary rt-btn--sm" type="button" data-qcopy><?= rt_icon('copy') ?><span>No email app? Copy the request</span></button>
            <button class="rt-btn rt-btn--ghost rt-btn--sm" type="button" data-qback><?= rt_icon('return') ?><span>Back to the form</span></button>
          </div>
          <button class="rt-qdone__new" type="button" data-qnew>Sent it? Start a new list</button>
        </div>
      </form>
    </div>
  </div>
</section>

<section class="rt-sec rt-dark rt-next" data-live>
  <div class="rt-wrap">
    <div class="rt-sechead">
      <div>
        <p class="rt-label rt-rv">What happens next</p>
        <h2 class="rt-h2 rt-words"><?= rt_words('From your list to your plant.', ['plant.']) ?></h2>
      </div>
    </div>
    <ol class="rt-steps3" data-reveal>
      <li><span class="rt-steps3__n">01</span><strong>We read your list</strong><span>An engineer checks each part number and asks if anything is unclear.</span></li>
      <li><span class="rt-steps3__n">02</span><strong>Price and stock</strong><span>You get the price, stock in Surat and the delivery time for every line.</span></li>
      <li><span class="rt-steps3__n">03</span><strong>Shipped across India</strong><span>Once you confirm, the parts are packed and sent to your plant.</span></li>
    </ol>
  </div>
</section>

<template id="rt-qrow-tpl"><li class="rt-qrow"><span class="rt-qrow__mk" aria-hidden="true"></span><span class="rt-qrow__t"><strong></strong><span></span></span><span class="rt-qrow__qty"><button type="button" data-qd="-1"><?= rt_icon('minus') ?></button><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"><button type="button" data-qd="1"><?= rt_icon('plus') ?></button></span><button class="rt-qrow__rm" type="button"><?= rt_icon('trash') ?></button></li></template>

<?php include 'footer.php'; ?>

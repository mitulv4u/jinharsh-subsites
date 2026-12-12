/* Rolltech Inc. — site script.
   Everything here is polish: without this file every page still works and shows all of its content.
   Motion only changes transform and opacity (the graphics card does that work), every scroll effect shares one
   frame-synced handler, and looping effects pause while they are off screen. */
(function () {
  'use strict';
  var d = document, w = window, root = d.documentElement;
  w.RT_READY = true;

  var mq = function (q) { return !!(w.matchMedia && w.matchMedia(q).matches); };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var fine = mq('(hover: hover) and (pointer: fine)');
  var V = root.getAttribute('data-v') || '';
  var raf = function (f) { return w.requestAnimationFrame(f); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || d).querySelectorAll(sel)); };
  var mk = function (tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  /* ---------- one scroll handler, one resize handler ---------- */
  var scrollJobs = [], resizeJobs = [], ticking = false, ranY = -1;
  var runScroll = function () { ticking = false; var y = w.pageYOffset; ranY = y; for (var i = 0; i < scrollJobs.length; i++) scrollJobs[i](y); };
  w.addEventListener('scroll', function () { if (!ticking && w.pageYOffset !== ranY) { ticking = true; raf(runScroll); } }, { passive: true });
  var resizeT = 0;
  var runResize = function () { for (var i = 0; i < resizeJobs.length; i++) resizeJobs[i](); runScroll(); };
  w.addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(runResize, 100); });
  if ('ResizeObserver' in w) { var lastH = 0; new ResizeObserver(function () { var h = d.body.scrollHeight; if (h !== lastH) { lastH = h; clearTimeout(resizeT); resizeT = setTimeout(runResize, 60); } }).observe(d.body); }

  /* ---------- overlays (menu, search) lock the page behind them ---------- */
  var overlays = 0;
  var lock = function (on) { overlays = Math.max(0, overlays + (on ? 1 : -1)); root.classList.toggle('rt-lock', overlays > 0); };

  /* ---------- gentle wheel scrolling ----------
     On a computer one mouse-wheel notch throws the page a long way at once. Here a notch only says where the page
     should go, and the page glides there and slows down softly, like a phone. Phones and tablets keep their own
     scrolling (fingers send no wheel events). Off for visitors who ask for less motion, while the menu, search or
     tool panel is open, and over anything that scrolls by itself (lists, panels, the message box). Keys, the scroll
     bar, links and the page's own jumps take over at once. */
  if (!reduce && fine) {
    var gOn = false, gPos = 0, gTo = 0, gLast = 0, gT = 0, gEase = 4.6;
    var gMax = function () { return Math.max(0, (d.scrollingElement || root).scrollHeight - w.innerHeight); };
    var scrollsItself = function (el, dy) {
      for (; el && el.nodeType === 1 && el !== d.body && el !== root; el = el.parentElement) {
        if (!(el.scrollHeight > el.clientHeight + 1)) continue;
        var oy = getComputedStyle(el).overflowY;
        if (oy !== 'auto' && oy !== 'scroll') continue;
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
      return false;
    };
    var glide = function (now) {
      if (!gOn) return;
      if (Math.abs(w.pageYOffset - gLast) > 2) { gOn = false; return; } // something else moved the page: let it
      var dt = gT ? clamp(now - gT, 0, 100) / 1000 : 1 / 60; gT = now;
      gPos += (gTo - gPos) * (1 - Math.exp(-gEase * dt)); // the same glide at 60, 120 or 240 frames a second
      if (Math.abs(gTo - gPos) < .4) { gPos = gTo; gOn = false; }
      w.scrollTo(0, gPos);
      gLast = w.pageYOffset;
      runScroll(); // scroll effects move in this same frame, not one frame behind the page
      if (gOn) raf(glide);
    };
    w.addEventListener('wheel', function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || overlays || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (scrollsItself(e.target, e.deltaY)) return;
      e.preventDefault();
      var notch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50; // a mouse wheel; touchpads send many small steps
      var dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? w.innerHeight * .8 : 1);
      gEase = notch ? 4.6 : 9;
      if (!gOn) { gPos = gTo = gLast = w.pageYOffset; gT = 0; gOn = true; raf(glide); }
      gTo = clamp(gTo + dy * (notch ? .6 : 1), 0, gMax());
    }, { passive: false });
  }

  /* ---------- header: slides away on the way down, back on the way up ---------- */
  var header = d.getElementById('rt-header');
  if (header) {
    var lastY = w.pageYOffset;
    scrollJobs.push(function (y) {
      var dy = y - lastY;
      if (Math.abs(dy) < 4) return;
      var away = dy > 0 && y > 160 && !overlays;
      header.classList.toggle('is-hidden', away);
      root.classList.toggle('rt-navaway', away); // sticky bars below the header move up with it
      lastY = y;
    });
  }

  /* nav: a soft pill glides to the link under the pointer */
  var links = d.querySelector('.rt-nav__links');
  var blob = links && links.querySelector('.rt-nav__blob');
  if (links && blob) {
    links.addEventListener('pointerover', function (e) {
      var a = e.target.closest && e.target.closest('a');
      if (!a) return;
      if (!links.classList.contains('is-hover')) { blob.style.transition = 'none'; }
      blob.style.width = a.offsetWidth + 'px';
      blob.style.transform = 'translate3d(' + a.offsetLeft + 'px,-50%,0)';
      if (blob.style.transition === 'none') { void blob.offsetWidth; blob.style.transition = ''; }
      links.classList.add('is-hover');
    });
    links.addEventListener('pointerleave', function () { links.classList.remove('is-hover'); });
  }

  /* ---------- phone menu ---------- */
  var menu = d.getElementById('rt-menu');
  var menuBtn = d.querySelector('.rt-nav__bar .rt-nav__menu');
  var menuOpen = false;
  var closeMenu = function () {
    if (!menuOpen) return;
    menuOpen = false; menu.classList.remove('is-open'); lock(false);
    menuBtn.setAttribute('aria-expanded', 'false');
    setTimeout(function () { if (!menuOpen) menu.hidden = true; }, 320);
    menuBtn.focus();
  };
  if (menu && menuBtn) {
    menuBtn.addEventListener('click', function () {
      menuOpen = true; menu.hidden = false; void menu.offsetWidth; menu.classList.add('is-open'); lock(true);
      menuBtn.setAttribute('aria-expanded', 'true');
      var c = menu.querySelector('.rt-menu__close'); if (c) c.focus();
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('.rt-menu__close') || e.target.closest('a')) closeMenu(); });
    w.addEventListener('resize', function () { if (w.innerWidth > 1080) closeMenu(); });
  }

  /* ---------- instant search ---------- */
  var pal = d.getElementById('rt-pal');
  var palOpen = false;
  var openPal = function () {};
  var closePal = function () {};
  if (pal) {
    var input = d.getElementById('rt-pal-q');
    var list = d.getElementById('rt-pal-list');
    var form = pal.querySelector('form');
    var opener = null, idx = null, idxP = null, active = -1, items = [];
    var ICON = {
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
      arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
      file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h5"/>',
      bearing: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="5.8" r="1.1"/><circle cx="17.4" cy="8.9" r="1.1"/><circle cx="17.4" cy="15.1" r="1.1"/><circle cx="12" cy="18.2" r="1.1"/><circle cx="6.6" cy="15.1" r="1.1"/><circle cx="6.6" cy="8.9" r="1.1"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/><circle cx="12" cy="12" r="6.6"/>',
      coupling: '<rect x="2.5" y="7.5" width="7" height="9" rx="1.6"/><rect x="14.5" y="7.5" width="7" height="9" rx="1.6"/><path d="M9.5 10.5h5M9.5 13.5h5"/>',
      pulse: '<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',
      wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
      book: '<path d="M3.5 5.5A1.5 1.5 0 0 1 5 4h5a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H3.5z"/><path d="M20.5 5.5A1.5 1.5 0 0 0 19 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6.5z"/>',
      phone: '<path d="M5 4h3.5l2 5-2.4 1.5a11 11 0 0 0 5.4 5.4L15 13.5l5 2V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
      tag: '<path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.4"/>'
    };
    var icon = function (n) { var s = mk('span'); s.innerHTML = '<svg class="rt-i" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[n] || '') + '</svg>'; return s.firstChild; };
    var catIcon = { mounted: 'bearing', gear: 'gear', coupling: 'coupling', iiot: 'pulse' };

    var fold = function (s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
    var squash = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
    var prep = function (key, hay, o) { o.f = fold(hay); o.s = squash(hay); o.k = squash(key); return o; };

    var loadIndex = function () {
      if (idxP) return idxP;
      idxP = fetch('search-index.php?v=' + encodeURIComponent(V), { credentials: 'same-origin' })
        .then(function (r) { if (!r.ok) throw new Error('index ' + r.status); return r.json(); })
        .then(function (j) {
          idx = {
            d: (j.d || []).map(function (r) { return prep(r[0], r.join(' '), { kind: 'd', sku: r[0], name: r[1], cat: r[2], catName: r[3], sub: r[4], href: 'catalog.php?cat=' + encodeURIComponent(r[2]) }); }),
            t: (j.t || []).map(function (r) { return prep(r[0], [r[0], r[1], r[2], r[3]].join(' '), { kind: 't', sku: r[0], name: r[1], catName: r[2], desc: r[3], mrp: r[4], img: r[5], href: 'tools.php?tool=' + encodeURIComponent(r[0]) + '#tools' }); }),
            l: (j.l || []).map(function (r) { return prep(r[0], [r[0], r[4], r[2]].join(' '), { kind: 'l', name: r[0], href: r[1], type: r[2], size: r[3], cat: r[4] }); })
          };
          return idx;
        })
        .catch(function (e) { idxP = null; throw e; });
      return idxP;
    };

    var find = function (q) {
      var toks = fold(q).trim().split(' ').filter(Boolean), sq = squash(q);
      var score = function (it) {
        var all = toks.every(function (t) { return it.f.indexOf(' ' + t) >= 0; });
        var sqHit = sq.length >= 3 && it.s.indexOf(sq) >= 0;
        if (!all && !sqHit) return 0;
        if (it.k && it.k === sq) return 100;
        if (it.k && sq.length >= 2 && it.k.indexOf(sq) === 0) return 70;
        return all ? 30 : 10;
      };
      var run = function (arr, lim) {
        var out = [];
        for (var i = 0; i < arr.length; i++) { var s = score(arr[i]); if (s) out.push([s, i, arr[i]]); }
        out.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
        return { total: out.length, items: out.slice(0, lim).map(function (x) { return x[2]; }) };
      };
      return { toks: toks, d: run(idx.d, 4), t: run(idx.t, 6), l: run(idx.l, 4) };
    };

    // highlight matched words without ever inserting page text as HTML
    var hl = function (text, toks) {
      var frag = d.createDocumentFragment();
      var ts = toks.filter(function (t) { return t.length >= 2; }).sort(function (a, b) { return b.length - a.length; });
      if (!ts.length) { frag.appendChild(d.createTextNode(text)); return frag; }
      var re = new RegExp('(' + ts.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'ig');
      String(text).split(re).forEach(function (part, i) { frag.appendChild(i % 2 ? mk('mark', '', part) : d.createTextNode(part)); });
      return frag;
    };

    var addItem = function (o) {
      var a = mk('a', 'rt-pal__it');
      a.href = o.href; a.id = 'rt-pal-o' + items.length; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', 'false');
      a.setAttribute('data-i', items.length);
      if (o.blank) { a.target = '_blank'; a.rel = 'noopener'; }
      if (o.fill) a.setAttribute('data-fill', o.fill);
      var th = mk('span', 'rt-pal__th');
      if (o.img) { var im = mk('img'); im.src = o.img; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.onerror = function () { th.textContent = ''; th.appendChild(icon('wrench')); }; th.appendChild(im); }
      else th.appendChild(icon(o.icon || 'search'));
      var tx = mk('span'); var t = mk('span', 'rt-pal__t'); t.appendChild(o.title); tx.appendChild(t);
      if (o.meta) { var m = mk('span', 'rt-pal__m'); if (o.sku) { var sk = mk('span', 'rt-pal__sku'); sk.appendChild(o.sku); m.appendChild(sk); } m.appendChild(o.meta); tx.appendChild(m); }
      var r = mk('span', 'rt-pal__r');
      if (o.price) { var sm = mk('small', '', 'MRP'); r.appendChild(sm); r.appendChild(d.createTextNode('₹' + o.price)); }
      var go = icon('arrow'); go.setAttribute('class', 'rt-i rt-pal__go'); r.appendChild(go);
      a.appendChild(th); a.appendChild(tx); a.appendChild(r);
      list.appendChild(a); items.push(a);
    };
    var txt = function (s) { return d.createTextNode(s); };
    var group = function (label, n) { var g = mk('div', 'rt-pal__group'); g.appendChild(mk('span', '', label)); if (n != null) g.appendChild(mk('span', '', String(n))); list.appendChild(g); };

    var setActive = function (i, scroll) {
      if (active >= 0 && items[active]) items[active].setAttribute('aria-selected', 'false');
      active = items.length ? clamp(i, 0, items.length - 1) : -1;
      if (active >= 0) {
        items[active].setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', items[active].id);
        if (scroll) items[active].scrollIntoView({ block: 'nearest' });
      } else input.removeAttribute('aria-activedescendant');
    };

    var renderHome = function () {
      group('Popular searches');
      [['Type E', 'bearing'], ['Torque-Arm', 'gear'], ['Raptor', 'coupling'], ['grease gun', 'wrench'], ['torque wrench', 'wrench']].forEach(function (p) {
        addItem({ href: 'search.php?q=' + encodeURIComponent(p[0]), fill: p[0], icon: p[1], title: txt(p[0]), meta: txt('Search') });
      });
      group('Go to');
      [['catalog.php', 'Dodge product catalog', 'bearing'], ['tools.php', 'Groz tools with MRP', 'wrench'], ['library.php', 'Technical library', 'book'], ['contact.php', 'Request a quote', 'tag']].forEach(function (p) {
        addItem({ href: p[0], icon: p[2], title: txt(p[1]) });
      });
      setActive(0);
    };

    var renderEmpty = function (q) {
      var box = mk('div', 'rt-pal__empty');
      var p = mk('p'); p.appendChild(mk('strong', '', 'No match for “' + q + '”')); p.appendChild(txt('We source many parts that are not listed here. Ask us and we will check.'));
      var acts = mk('div', 'rt-pal__acts');
      var a1 = mk('a', 'rt-btn rt-btn--primary rt-btn--sm'); a1.href = 'mailto:crm@rolltech.in?subject=' + encodeURIComponent('Part enquiry: ' + q); a1.appendChild(icon('mail')); a1.appendChild(txt(' Email us this part'));
      var a2 = mk('a', 'rt-btn rt-btn--ghost rt-btn--sm'); a2.href = 'tel:+918000104000'; a2.appendChild(icon('phone')); a2.appendChild(txt(' +91 80001 04000'));
      acts.appendChild(a1); acts.appendChild(a2); box.appendChild(p); box.appendChild(acts); list.appendChild(box);
    };

    var render = function () {
      var q = input.value.trim();
      list.textContent = ''; items = []; active = -1;
      if (!q) { renderHome(); return; }
      if (!idx) {
        list.appendChild(mk('div', 'rt-pal__state', 'Loading the catalogue…'));
        loadIndex().then(function () { if (palOpen) render(); }, function () {
          list.textContent = ''; list.appendChild(mk('div', 'rt-pal__state', 'Instant search is not available right now. Press Enter to search the full catalogue.'));
        });
        return;
      }
      var r = find(q), total = r.d.total + r.t.total + r.l.total;
      if (!total) { renderEmpty(q); return; }
      if (r.d.items.length) {
        group('Dodge products', r.d.total);
        r.d.items.forEach(function (it) { addItem({ href: it.href, icon: catIcon[it.cat] || 'bearing', title: hl(it.name, r.toks), sku: hl(it.sku, r.toks), meta: txt(it.catName + (it.sub ? ' · ' + it.sub : '')) }); });
      }
      if (r.t.items.length) {
        group('Groz tools', r.t.total);
        r.t.items.forEach(function (it) { addItem({ href: it.href, img: it.img, icon: 'wrench', title: hl(it.name, r.toks), sku: hl(it.sku, r.toks), meta: hl(it.desc || it.catName, r.toks), price: it.mrp }); });
      }
      if (r.l.items.length) {
        group('Technical library', r.l.total);
        r.l.items.forEach(function (it) { addItem({ href: it.href, blank: true, icon: 'file', title: hl(it.name, r.toks), meta: txt(it.type + ' · PDF ' + it.size) }); });
      }
      group('');
      addItem({ href: 'search.php?q=' + encodeURIComponent(q), icon: 'search', title: txt('See all ' + total + ' results for “' + q + '”') });
      setActive(0);
    };

    var go = function (a) {
      if (!a) return;
      var f = a.getAttribute('data-fill');
      if (f) { input.value = f; render(); input.focus(); return; }
      if (a.target === '_blank') w.open(a.href, '_blank', 'noopener'); else w.location.href = a.href;
    };

    openPal = function (q) {
      if (palOpen) { if (q != null) { input.value = q; render(); } return; }
      palOpen = true; opener = d.activeElement;
      pal.hidden = false; void pal.offsetWidth; pal.classList.add('is-open'); lock(true);
      input.value = q || ''; input.focus(); render(); loadIndex().catch(function () {});
    };
    closePal = function () {
      if (!palOpen) return;
      palOpen = false; pal.classList.remove('is-open'); lock(false);
      setTimeout(function () { if (!palOpen) pal.hidden = true; }, 260);
      if (opener && opener.focus && !(opener.hasAttribute && opener.hasAttribute('data-pal-input'))) opener.focus();
    };

    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1, true); }
      else if (e.key === 'Enter') { if (active >= 0) { e.preventDefault(); go(items[active]); } else if (!input.value.trim()) e.preventDefault(); }
      else if (e.key === 'Escape') { e.preventDefault(); closePal(); }
    });
    list.addEventListener('pointermove', function (e) { var a = e.target.closest('[data-i]'); if (a) { var i = +a.getAttribute('data-i'); if (i !== active) setActive(i); } });
    list.addEventListener('click', function (e) { var a = e.target.closest('[data-fill]'); if (a) { e.preventDefault(); go(a); } });
    pal.addEventListener('click', function (e) { if (e.target.closest('[data-pal-close]')) closePal(); });
    form.addEventListener('submit', function (e) { if (!input.value.trim()) e.preventDefault(); });

    // things that open search: buttons, the hero search box, popular chips, "/" and Ctrl/⌘+K
    var warm = function () { loadIndex().catch(function () {}); };
    $$('[data-palette]').forEach(function (b) {
      b.addEventListener('click', function () { openPal(''); });
      b.addEventListener('pointerenter', warm, { once: true });
    });
    $$('[data-pal-input]').forEach(function (inp) {
      inp.addEventListener('click', function () { openPal(inp.value); inp.value = ''; });
      inp.addEventListener('input', function () { openPal(inp.value); inp.value = ''; });
      inp.addEventListener('pointerenter', warm, { once: true });
    });
    $$('[data-pal-form]').forEach(function (f) {
      f.addEventListener('submit', function (e) { var i = f.querySelector('input'); e.preventDefault(); openPal(i ? i.value : ''); if (i) i.value = ''; });
    });
    $$('[data-pal-q]').forEach(function (a) {
      a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openPal(a.getAttribute('data-pal-q')); });
    });
    d.addEventListener('keydown', function (e) {
      if (palOpen) return;
      var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openPal(''); }
      else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openPal(''); }
    });
  }
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (palOpen) closePal(); else closeMenu(); } });

  /* ---------- rolling digits ---------- */
  var odos = $$('[data-odo]');
  odos.forEach(function (el) {
    var t = el.textContent.trim(), c = 0;
    // screen readers get the number as plain text; the rolling digits are only for the eye
    el.textContent = ''; el.classList.add('rt-odo'); el.appendChild(mk('span', 'rt-sr', t));
    t.split('').forEach(function (ch) {
      if (/\d/.test(ch)) {
        var col = mk('span', 'rt-odo__col'), strip = mk('span', 'rt-odo__strip');
        col.setAttribute('aria-hidden', 'true'); strip.style.setProperty('--c', c++); strip.setAttribute('data-to', String(10 + +ch));
        for (var k = 0; k < 20; k++) strip.appendChild(mk('span', '', String(k % 10)));
        col.appendChild(strip); el.appendChild(col);
      } else { var s = mk('span', 'rt-odo__sep', ch); s.setAttribute('aria-hidden', 'true'); el.appendChild(s); }
    });
  });
  var roll = function (scope) {
    $$('.rt-odo__strip', scope).forEach(function (s) { s.style.transform = 'translate3d(0,' + (-5 * +s.getAttribute('data-to')) + '%,0)'; });
  };

  /* ---------- reveal on scroll ---------- */
  var revealables = $$('.rt-rv, .rt-words, [data-reveal], .rt-stats, [data-map]');
  var show = function (el) {
    if (el.classList.contains('is-in')) return;
    el.classList.add('is-in');
    if (el.querySelector && el.querySelector('.rt-odo__strip')) roll(el);
    if (el.hasAttribute('data-map') && el.rtMapIn) el.rtMapIn();
  };
  // the hero headline plays straight away
  $$('[data-now]').forEach(function (el) { raf(function () { raf(function () { show(el); }); }); });
  if (reduce || !('IntersectionObserver' in w)) {
    revealables.forEach(show);
  } else {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { show(e.target); rio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    revealables.forEach(function (el) { rio.observe(el); });
    // safety net: anything already above the bottom of the screen is shown even if the observer was late
    var sweep = function () { var h = w.innerHeight; revealables.forEach(function (el) { if (!el.classList.contains('is-in') && el.getBoundingClientRect().top < h) show(el); }); };
    setTimeout(sweep, 1600);
    var sweepT = 0;
    scrollJobs.push(function () { clearTimeout(sweepT); sweepT = setTimeout(sweep, 300); });
  }

  /* ---------- pause looping motion off screen ---------- */
  var lives = $$('[data-live]');
  if ('IntersectionObserver' in w) {
    var lio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        e.target.classList.toggle('is-off', !e.isIntersecting);
        if (e.target.rtLive) e.target.rtLive(e.isIntersecting);
      });
    }, { rootMargin: '80px 0px' });
    lives.forEach(function (el) { lio.observe(el); });
  }

  /* ---------- hero bearing tilts toward the pointer ---------- */
  var rig = d.querySelector('[data-tilt]');
  if (rig && fine && !reduce) {
    var zone = rig.closest('section') || rig;
    var stage = rig.parentNode;
    var tx = 0, ty = 0, cx = 0, cy = 0, running = false, box = null;
    var measureStage = function () { var r = stage.getBoundingClientRect(); box = { x: r.left + w.pageXOffset + r.width / 2, y: r.top + w.pageYOffset + r.height / 2, w: r.width, h: r.height }; };
    resizeJobs.push(measureStage);
    var loop = function () {
      cx += (tx - cx) * .085; cy += (ty - cy) * .085;
      rig.style.transform = 'rotateX(' + cy.toFixed(3) + 'deg) rotateY(' + cx.toFixed(3) + 'deg)';
      if (Math.abs(tx - cx) > .01 || Math.abs(ty - cy) > .01) raf(loop); else running = false;
    };
    var kick = function () { if (!running) { running = true; raf(loop); } };
    zone.addEventListener('pointermove', function (e) {
      if (!box) measureStage();
      tx = clamp((e.pageX - box.x) / box.w, -1, 1) * 16;
      ty = clamp((e.pageY - box.y) / box.h, -1, 1) * -11;
      kick();
    });
    zone.addEventListener('pointerleave', function () { tx = 0; ty = 0; kick(); });
  }

  /* ---------- "what's inside": three parts to choose from (bearing, gearbox, coupling); the scroll takes the chosen one apart ---------- */
  var ins = d.querySelector('[data-inside]');
  if (ins) {
    var iStage = ins.querySelector('.rt-stage');
    var sets = {}, firstSet = null;
    $$('.rt-inset', ins).forEach(function (el) {
      var key = el.getAttribute('data-inset'), copy = ins.querySelector('.rt-incopy[data-inset="' + key + '"]');
      sets[key] = {
        el: el, copy: copy, h: copy && copy.querySelector('.rt-words'),
        parts: $$('[data-to]', el).map(function (x) { var v = x.getAttribute('data-to').split(',').map(Number); return { el: x, tx: v[0], ty: v[1], s: v[2], a: v[3], b: v[4], last: -1 }; }),
        tags: $$('[data-at]', el).map(function (x) { return { el: x, at: +x.getAttribute('data-at'), on: false }; }),
        steps: copy ? $$('[data-from]', copy).map(function (x) { return { el: x, from: +x.getAttribute('data-from') }; }) : [],
        fill: copy && copy.querySelector('.rt-steps__fill')
      };
      if (!firstSet || el.classList.contains('is-cur')) firstSet = sets[key];
    });
    var cur = firstSet;
    var top = 0, span = 1, size = 600, lastStep = -1, lastP = -1, rawP = 0, grow = 1, growT = 0;
    var measureIns = function () {
      var r = ins.getBoundingClientRect();
      top = r.top + w.pageYOffset; span = Math.max(1, ins.offsetHeight - w.innerHeight); size = iStage.offsetWidth;
      Object.keys(sets).forEach(function (k) { sets[k].parts.forEach(function (p) { p.last = -1; }); }); lastP = -1;
    };
    var paintIns = function (p) {
      if (!cur || p === lastP) return;
      lastP = p;
      for (var i = 0; i < cur.parts.length; i++) {
        var pt = cur.parts[i], e = easeIO(clamp((p - pt.a) / (pt.b - pt.a), 0, 1));
        if (e === pt.last) continue;
        pt.last = e;
        pt.el.style.transform = 'translate3d(' + (pt.tx * e * size).toFixed(2) + 'px,' + (pt.ty * e * size).toFixed(2) + 'px,0) scale(' + (1 + (pt.s - 1) * e).toFixed(4) + ')';
      }
      cur.tags.forEach(function (t) { var on = p >= t.at - .01; if (on !== t.on) { t.on = on; t.el.classList.toggle('is-on', on); } });
      var st = 0;
      cur.steps.forEach(function (s, i) { if (p >= s.from) st = i; });
      if (st !== lastStep) { lastStep = st; cur.steps.forEach(function (s, i) { s.el.classList.toggle('is-on', i === st); }); }
      if (cur.fill) cur.fill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
      ins.classList.toggle('is-apart', p > .06);
      ins.classList.toggle('is-done', p > .86);
    };
    var updIns = function (y) {
      rawP = reduce ? 1 : clamp((y - top) / span, 0, 1);
      paintIns(rawP * grow);
    };
    // a newly chosen part appears whole, then comes apart to where the scroll is
    var growIn = function () {
      w.cancelAnimationFrame(growT);
      if (reduce || rawP < .02) { grow = 1; paintIns(rawP); return; }
      var t0 = 0;
      grow = 0; paintIns(0);
      var tick = function (now) {
        if (!t0) t0 = now;
        var k = clamp((now - t0) / 1200, 0, 1);
        grow = easeIO(k); paintIns(rawP * grow);
        if (k < 1) growT = raf(tick);
      };
      growT = raf(tick);
    };
    var inPill = ins.querySelector('.rt-inswitch__pill'), inBtns = $$('[data-inset-go]', ins);
    var movePillIns = function () {
      var on = ins.querySelector('[data-inset-go][aria-pressed="true"]');
      if (!inPill || !on) return;
      inPill.style.width = on.offsetWidth + 'px';
      inPill.style.transform = 'translate3d(' + on.offsetLeft + 'px,0,0)';
    };
    var chooseSet = function (key) {
      var next = sets[key];
      if (!next || next === cur) return;
      inBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-inset-go') === key ? 'true' : 'false'); });
      movePillIns();
      cur.el.classList.remove('is-cur');
      if (cur.copy) cur.copy.hidden = true;
      cur = next;
      cur.parts.forEach(function (p) { p.last = -1; });
      cur.tags.forEach(function (t) { t.on = false; t.el.classList.remove('is-on'); });
      lastStep = -1; lastP = -1;
      cur.el.classList.add('is-cur');
      if (cur.copy) cur.copy.hidden = false;
      if (cur.h) { cur.h.classList.remove('is-in'); void cur.h.offsetWidth; cur.h.classList.add('is-in'); } // its heading rises again
      growIn();
    };
    inBtns.forEach(function (b) { b.addEventListener('click', function () { chooseSet(b.getAttribute('data-inset-go')); }); });
    measureIns();
    movePillIns();
    resizeJobs.push(measureIns, movePillIns);
    scrollJobs.push(updIns);
    updIns(w.pageYOffset);
  }

  /* ---------- reach map: playable India map ---------- */
  var map = d.querySelector('[data-map]');
  if (map) {
    var area = map.querySelector('.rt-map__area');
    var proj = (map.getAttribute('data-proj') || '').split(',').map(Number);
    var LON0 = proj[0], LAT0 = proj[1], K = proj[2], COS = Math.cos(23 * Math.PI / 180);
    var VW = 1000, VH = 1127.7;
    var vb = (map.querySelector('svg') || {}).viewBox;
    if (vb && vb.baseVal && vb.baseVal.width) { VW = vb.baseVal.width; VH = vb.baseVal.height; }
    var routesSvg = map.querySelector('.rt-map__routes');
    var probe = map.querySelector('.rt-probe'), probeDot = map.querySelector('.rt-probe-dot');
    var readA = map.querySelector('[data-read-a]'), readB = map.querySelector('[data-read-b]');
    var card = map.querySelector('.rt-map__card'), cardIn = card && card.querySelector('.in');
    var pinEls = $$('.rt-pin', map);
    var cityBtns = $$('.rt-cityb');
    var routes = {};
    $$('.rt-route', map).forEach(function (r) { routes[r.getAttribute('data-city')] = r; });
    var cities = pinEls.map(function (p) {
      return { key: p.getAttribute('data-city'), x: +p.getAttribute('data-x'), y: +p.getAttribute('data-y'), lat: +p.getAttribute('data-lat'), lon: +p.getAttribute('data-lon'), km: +p.getAttribute('data-km'), name: p.getAttribute('data-name') };
    });
    var byKey = {}; cities.forEach(function (c) { byKey[c.key] = c; });
    var km = function (a, b) {
      var R = 6371, r = Math.PI / 180, p1 = a.lat * r, p2 = b.lat * r;
      var h = Math.pow(Math.sin((p2 - p1) / 2), 2) + Math.cos(p1) * Math.cos(p2) * Math.pow(Math.sin((b.lon - a.lon) * r / 2), 2);
      return 2 * R * Math.asin(Math.sqrt(h));
    };
    var fmtKm = function (n) { return '≈ ' + (Math.round(n / 10) * 10).toLocaleString('en-IN') + ' km'; };
    var ll = function (lat, lon) { return lat.toFixed(2) + '°N · ' + lon.toFixed(2) + '°E'; };
    var setRead = function (a, pre, strong, post) {
      if (readA) readA.textContent = a;
      if (readB) { readB.textContent = pre; readB.appendChild(mk('b', '', strong)); if (post) readB.appendChild(d.createTextNode(post)); }
    };

    var fillCard = function (c) {
      if (!cardIn) return;
      cardIn.textContent = '';
      var hq = c.key === 'surat';
      cardIn.appendChild(mk('span', 'k', hq ? 'Head office · Warehouse' : 'Support hub'));
      cardIn.appendChild(mk('span', 'n', c.name));
      cardIn.appendChild(mk('span', 'm', hq ? 'A-Wing, Industrial Estate, Surat 395010, Gujarat' : 'Rolltech technical support · ' + fmtKm(c.km) + ' from Surat HQ'));
      var a = mk('div', 'a');
      var b1 = mk('a', 'rt-btn rt-btn--primary'); b1.href = 'tel:+918000104000'; if (icon) b1.appendChild(icon('phone')); b1.appendChild(mk('span', 't', hq ? 'Call' : 'Call support'));
      var b2 = mk('a', 'rt-btn rt-btn--ghost');
      if (hq) { b2.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('A-Wing Industrial Estate Surat 395010'); b2.target = '_blank'; b2.rel = 'noopener'; b2.textContent = 'Directions'; }
      else { b2.href = 'contact.php'; b2.textContent = 'Ask for a visit'; }
      a.appendChild(b1); a.appendChild(b2); cardIn.appendChild(a);
    };

    var activeCity = 'surat', swapT = 0;
    var showActiveRead = function () {
      var c = byKey[activeCity];
      if (c) setRead(ll(c.lat, c.lon), c.key === 'surat' ? 'Rolltech HQ · ' : 'Surat → ', c.name, c.key === 'surat' ? '' : ' · ' + fmtKm(c.km));
    };
    var setCity = function (key) {
      if (!byKey[key] || key === activeCity) return;
      activeCity = key;
      pinEls.forEach(function (p) { p.classList.toggle('is-on', p.getAttribute('data-city') === key); });
      cityBtns.forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-city') === key); });
      Object.keys(routes).forEach(function (k) { routes[k].classList.toggle('is-on', k === key); });
      map.classList.toggle('has-active', key !== 'surat');
      if (card) {
        card.classList.add('is-swap'); clearTimeout(swapT);
        swapT = setTimeout(function () { fillCard(byKey[key]); card.classList.remove('is-swap'); }, 120);
      }
      if (!map.classList.contains('is-probing')) showActiveRead();
    };
    // first state: Surat on
    pinEls.forEach(function (p) { if (p.getAttribute('data-city') === 'surat') p.classList.add('is-on'); });
    cityBtns.forEach(function (b) { if (b.getAttribute('data-city') === 'surat') b.classList.add('is-on'); });

    // auto tour until the visitor takes over; after that the map only ever does what they do
    var order = ['surat', 'ahmedabad', 'mumbai', 'pune', 'delhi', 'chennai'];
    var tourI = 0, tourT = 0, inView = false, touched = false;
    var stopTour = function () { clearInterval(tourT); tourT = 0; };
    var startTour = function () {
      if (tourT || reduce || touched || !inView || !map.classList.contains('is-in')) return;
      tourI = order.indexOf(activeCity);
      tourT = setInterval(function () { tourI = (tourI + 1) % order.length; setCity(order[tourI]); }, 2600);
    };
    var userTouch = function () { touched = true; stopTour(); };

    // the pointer: lat/long readout, dashed line to the nearest Rolltech city (worked out once per screen refresh)
    var probeAt = function (cx, cy) {
      var r = area.getBoundingClientRect();
      if (!r.width) return;
      var x = (cx - r.left) / r.width * VW, y = (cy - r.top) / r.height * VH;
      var best = null, bd = 1e12;
      cities.forEach(function (c) { var dd = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y); if (dd < bd) { bd = dd; best = c; } });
      if (!best) return;
      setCity(best.key);
      if (probe) { probe.setAttribute('x1', x.toFixed(1)); probe.setAttribute('y1', y.toFixed(1)); probe.setAttribute('x2', best.x); probe.setAttribute('y2', best.y); }
      if (probeDot) { probeDot.setAttribute('cx', x.toFixed(1)); probeDot.setAttribute('cy', y.toFixed(1)); }
      var lat = LAT0 - y / K, lon = x / (COS * K) + LON0;
      setRead(ll(lat, lon), 'Nearest ', best.name, ' · ' + fmtKm(km({ lat: lat, lon: lon }, best)));
    };
    var pX = 0, pY = 0, pOn = false, pQueued = false;
    var probeFrame = function () { pQueued = false; if (pOn) probeAt(pX, pY); };
    area.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { map.classList.add('is-probing'); userTouch(); } });
    area.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      pX = e.clientX; pY = e.clientY; pOn = true; userTouch();
      if (!map.classList.contains('is-probing')) map.classList.add('is-probing');
      if (!pQueued) { pQueued = true; raf(probeFrame); }
    });
    area.addEventListener('pointerleave', function () { pOn = false; map.classList.remove('is-probing'); showActiveRead(); });
    area.addEventListener('click', function (e) {
      var pin = e.target.closest('.rt-pin');
      if (pin) { setCity(pin.getAttribute('data-city')); userTouch(); return; }
      if (!fine) { map.classList.add('is-probing'); probeAt(e.clientX, e.clientY); userTouch(); setTimeout(function () { map.classList.remove('is-probing'); showActiveRead(); }, 1800); }
    });
    // the city list changes the map only when a city is clicked or reached with the keyboard, not when the mouse passes over it
    var pick = function (el) { userTouch(); setCity(el.getAttribute('data-city')); };
    cityBtns.concat(pinEls).forEach(function (b) {
      b.addEventListener('click', function () { pick(b); });
      b.addEventListener('focus', function () { if (b.matches(':focus-visible')) pick(b); });
    });

    map.rtMapIn = function () { setTimeout(startTour, 3200); };
    var reach = map.closest('[data-live]');
    if (reach) reach.rtLive = function (on) {
      inView = on;
      if (routesSvg && routesSvg.pauseAnimations) { if (on) routesSvg.unpauseAnimations(); else routesSvg.pauseAnimations(); }
      if (on) startTour(); else stopTour();
    };
  }

  /* ---------- quote list: parts collected on any page, sent from the contact page ----------
     Kept in this browser only (localStorage). Items: { k: key, n: name, m: maker/part line, q: quantity }. */
  var QKEY = 'rt-quote-v1';
  var qList = (function () {
    try { var a = JSON.parse(w.localStorage.getItem(QKEY) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.k && x.n; }).slice(0, 60) : []; } catch (e) { return []; }
  })();
  var qHooks = [];
  var qSave = function () { try { w.localStorage.setItem(QKEY, JSON.stringify(qList)); } catch (e) { /* private mode: the list lives for this page only */ } };
  var qHas = function (k) { return qList.some(function (x) { return x.k === k; }); };
  var announcer = d.querySelector('[data-announce]');
  var announce = function (t) { if (!announcer) return; announcer.textContent = ''; setTimeout(function () { announcer.textContent = t; }, 40); };
  var qPill = d.querySelector('[data-qpill]');
  var qPaint = function () {
    var n = qList.length;
    $$('[data-qn]').forEach(function (b) { b.textContent = String(n); if (b.classList.contains('rt-qn')) b.hidden = n === 0; });
    if (qPill) {
      if (n && qPill.hidden) { qPill.hidden = false; void qPill.offsetWidth; qPill.classList.add('is-in'); }
      else if (!n && !qPill.hidden) { qPill.classList.remove('is-in'); setTimeout(function () { if (!qList.length) qPill.hidden = true; }, 450); }
    }
    $$('[data-quote-add]').forEach(function (b) {
      var on = qHas(b.getAttribute('data-k'));
      b.classList.toggle('is-added', on);
      var l = b.querySelector('[data-qlabel]'); if (l) l.textContent = on ? 'In quote list · view' : 'Add to quote';
    });
    qHooks.forEach(function (f) { f(); });
  };
  var qBump = function () {
    $$('[data-qn]').forEach(function (b) { b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); });
  };
  // a small orange dot arcs from the button to the quote list (two layers: one moves across, one up and down)
  var qFly = function (from, done) {
    var tgt = null;
    [qPill, d.querySelector('.rt-dock__main'), d.querySelector('.rt-nav__cta')].some(function (e) {
      if (e && !e.hidden && e.getClientRects().length && w.getComputedStyle(e).visibility !== 'hidden') { tgt = e; return true; }
      return false;
    });
    if (!tgt || reduce || !from || !d.body.animate) { done(); return; }
    var a = from.getBoundingClientRect(), b = tgt.getBoundingClientRect();
    var x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    var peak = Math.min(y0, y1) - 110;
    var outer = mk('span', 'rt-fly'), dot = mk('span');
    outer.appendChild(dot); d.body.appendChild(outer);
    outer.animate([{ transform: 'translate3d(' + x0 + 'px,0,0)' }, { transform: 'translate3d(' + x1 + 'px,0,0)' }], { duration: 720, easing: 'cubic-bezier(.35,0,.65,1)', fill: 'forwards' });
    var an = dot.animate([
      { transform: 'translate3d(0,' + y0 + 'px,0) scale(.5)', opacity: 0, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: 'translate3d(0,' + peak + 'px,0) scale(1.2)', opacity: 1, offset: .42, easing: 'cubic-bezier(.6,0,.85,.45)' },
      { transform: 'translate3d(0,' + y1 + 'px,0) scale(.55)', opacity: 1 }
    ], { duration: 720, fill: 'forwards' });
    an.onfinish = function () { outer.remove(); done(); };
  };
  var qAdd = function (it, from) {
    if (!it || !it.k || !it.n || qHas(it.k)) return false;
    qList.push({ k: String(it.k).slice(0, 140), n: String(it.n).slice(0, 140), m: String(it.m || '').slice(0, 140), q: Math.max(1, Math.min(9999, parseInt(it.q, 10) || 1)) });
    qSave(); qPaint();
    qFly(from, qBump);
    announce(it.n + ' added to your quote list. ' + qList.length + (qList.length === 1 ? ' item.' : ' items.'));
    return true;
  };
  var qRemove = function (k) { qList = qList.filter(function (x) { return x.k !== k; }); qSave(); qPaint(); };
  qPaint();
  // another tab changed the list
  w.addEventListener('storage', function (e) {
    if (e.key !== QKEY) return;
    try { var a = JSON.parse(e.newValue || '[]'); if (Array.isArray(a)) { qList = a; qPaint(); } } catch (err) {}
  });
  // "Add to quote": first press adds it (no page change); once it is in the list the same button opens the quote form
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-quote-add]');
    if (!b || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var k = b.getAttribute('data-k');
    if (qHas(k)) return;
    e.preventDefault();
    qAdd({ k: k, n: b.getAttribute('data-n'), m: b.getAttribute('data-m') }, b);
  });

  /* ---------- product families: the tabs filter the list without loading a new page ---------- */
  var tabs = d.querySelector('[data-tabs]');
  var prods = d.querySelector('[data-prods]');
  if (tabs && prods) {
    var tPill = tabs.querySelector('.rt-tabs__pill');
    var placePill = function (instant) {
      var a = tabs.querySelector('[aria-current]');
      if (!a || !tPill) return;
      if (instant) tPill.style.transition = 'none';
      tPill.style.width = a.offsetWidth + 'px';
      tPill.style.transform = 'translate3d(' + a.offsetLeft + 'px,0,0)';
      if (instant) { void tPill.offsetWidth; tPill.style.transition = ''; }
      // phones: the tabs scroll sideways, keep the chosen one in view
      if (tabs.scrollWidth > tabs.clientWidth + 2) {
        var to = a.offsetLeft - (tabs.clientWidth - a.offsetWidth) / 2;
        if (tabs.scrollTo) tabs.scrollTo({ left: to, behavior: instant || reduce ? 'auto' : 'smooth' }); else tabs.scrollLeft = to;
      }
    };
    tabs.classList.add('is-ready');
    placePill(true);
    resizeJobs.push(function () { placePill(true); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { placePill(true); });
    var swapT = 0;
    tabs.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-tab]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (a.hasAttribute('aria-current')) return;
      $$('a[data-tab]', tabs).forEach(function (x) { x.removeAttribute('aria-current'); });
      a.setAttribute('aria-current', 'true');
      placePill(false);
      var cat = a.getAttribute('data-tab');
      try { history.replaceState(null, '', a.getAttribute('href')); } catch (err) {}
      clearTimeout(swapT);
      prods.classList.add('is-swap');
      swapT = setTimeout(function () {
        var shown = 0;
        $$('.rt-prod', prods).forEach(function (p) {
          var on = cat === 'all' || p.getAttribute('data-cat') === cat;
          p.hidden = !on;
          if (on) { shown++; p.classList.add('is-in'); }
        });
        // if the reader had scrolled past the top of the list, bring it back under the tabs
        var top = prods.getBoundingClientRect().top + w.pageYOffset - 150;
        if (w.pageYOffset > top) w.scrollTo(0, top);
        raf(function () { raf(function () { prods.classList.remove('is-swap'); }); });
        announce(shown + (shown === 1 ? ' product shown.' : ' products shown.'));
      }, reduce ? 0 : 200);
    });
  }

  /* ---------- Groz tools: search as you type, category, sort, and a list that keeps loading as you scroll ---------- */
  var tData = d.getElementById('rt-tools-data');
  var tGrid = d.querySelector('[data-tgrid]');
  if (tData && tGrid) (function () {
    var T;
    try { T = JSON.parse(tData.textContent); } catch (e) { return; }
    var cats = T.c || {}, PER = T.per || 36;
    var makes = T.m || { groz: 'Groz' }, catMake = T.cm || {};
    // ?tool=PART opens that tool's details (read now: the list below rewrites the address without it)
    var startTool = (/[?&]tool=([^&#]*)/.exec(w.location.search) || [])[1] || '';
    var openTool = null;
    var foldT = function (s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
    var sqT = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
    var all = (T.t || []).map(function (r, i) {
      var mk = r[7] || 'groz';
      var hay = r[0] + ' ' + r[1] + ' ' + r[3] + ' ' + (cats[r[2]] || '') + ' ' + (makes[mk] || '');
      return { i: i, sku: r[0], name: r[1], cat: r[2], desc: r[3], mrp: r[4], img: r[5], big: r[6] || '', make: mk, mkName: makes[mk] || 'Groz', qk: (mk === 'dodge' ? 'd:' : 't:') + r[0], p: parseFloat(String(r[4]).replace(/,/g, '')) || 0, f: foldT(hay), s: sqT(hay), k: sqT(r[0]) };
    });
    var makeCount = {};
    all.forEach(function (t) { makeCount[t.make] = (makeCount[t.make] || 0) + 1; });
    var form = d.querySelector('[data-tbar]');
    var qIn = form && form.querySelector('input[name="q"]');
    var catSel = form && form.querySelector('select[name="cat"]');
    var sortSel = form && form.querySelector('select[name="sort"]');
    var countEl = d.querySelector('[data-tcount]');
    var more = d.querySelector('[data-tmore]'), moreBtn = d.querySelector('[data-tmore-btn]'), moreN = d.querySelector('[data-tmore-n]');
    var empty = d.querySelector('[data-tempty]'), emptyQ = d.querySelector('[data-tempty-q]'), emptyAsk = d.querySelector('[data-tempty-ask]');
    var catLinks = $$('[data-tcat]');
    var makeLinks = $$('[data-tmake]'), makeIn = d.querySelector('[data-tmake-in]'), catAllN = d.querySelector('[data-tcat-all]');
    var makeSeg = d.querySelector('.rt-makes__seg'), makePill = d.querySelector('.rt-makes__pill');
    var st = { q: qIn ? qIn.value : '', cat: catSel ? catSel.value : '', sort: sortSel ? sortSel.value : '', make: makeIn ? makeIn.value : '' };
    var list = [], shown = 0;
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
    var svg = function (p, c) { return '<svg class="rt-i ' + c + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + p + '</svg>'; };
    var plusSvg = svg('<path d="M12 5v14M5 12h14"/>', 'rt-i--plus');
    var okSvg = svg('<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>', 'rt-i--ok');
    var noPic = svg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>', 'rt-tool__none'); // a tool with no picture yet
    var nf = w.Intl && Intl.NumberFormat ? new Intl.NumberFormat('en-IN') : null; // one formatter, made once (toLocaleString builds a new one each call)
    var fmt = function (n) { return nf ? nf.format(n) : String(n); };

    var cardHtml = function (t, k, anim) {
      return '<article class="rt-tool rt-tool--' + t.make + (anim ? ' is-new' : '') + '" style="--i:' + (k % 12) + '">' +
        '<div class="rt-tool__img"><span class="rt-tool__make">' + esc(t.mkName) + '</span>' + (t.img ? '<img src="' + esc(t.img) + '" alt="" loading="lazy" decoding="async" width="300" height="300">' : noPic) + '</div>' +
        '<div class="rt-tool__body"><p class="rt-tool__sku">' + esc(t.sku) + '</p><h3 class="rt-tool__name"><a class="rt-tool__open" href="tools.php?tool=' + encodeURIComponent(t.sku) + '#tools" data-tool="' + esc(t.sku) + '">' + esc(t.name) + '</a></h3>' +
        (t.desc ? '<p class="rt-tool__desc">' + esc(t.desc) + '</p>' : '') +
        '<div class="rt-tool__foot">' + (t.mrp ? '<span class="rt-tool__mrp"><small>MRP</small>₹' + esc(t.mrp) + '</span>' : '<span class="rt-tool__mrp rt-tool__mrp--ask"><small>Price</small>On request</span>') +
        '<a class="rt-tool__add' + (qHas(t.qk) ? ' is-added' : '') + '" href="contact.php?part=' + encodeURIComponent(t.mkName + ' ' + t.sku) + '#quote" data-quote-add data-k="' + esc(t.qk) +
        '" data-n="' + esc(t.name) + '" data-m="' + esc(t.mkName + ' ' + t.sku) + '" aria-label="Add ' + esc(t.sku) + ' to quote" title="Add to quote">' + plusSvg + okSvg + '</a></div></div></article>';
    };

    // the category list follows the make: only that make's categories, and a category of the other make is dropped
    var paintMake = function () {
      if (st.cat && st.make && catMake[st.cat] !== st.make) st.cat = '';
      makeLinks.forEach(function (a) { if ((a.getAttribute('data-tmake') || '') === st.make) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      catLinks.forEach(function (a) { var m = a.getAttribute('data-tcat-make'); a.hidden = !!(m && st.make && m !== st.make); });
      if (catAllN) catAllN.textContent = fmt(st.make ? makeCount[st.make] || 0 : all.length);
      if (makeIn) makeIn.value = st.make;
      if (catSel) {
        var html = '<option value="">All categories</option>';
        Object.keys(makes).forEach(function (m) {
          if (st.make && st.make !== m) return;
          html += '<optgroup label="' + esc(makes[m]) + '">';
          Object.keys(cats).forEach(function (c) { if (catMake[c] === m) html += '<option value="' + esc(c) + '">' + esc(cats[c]) + '</option>'; });
          html += '</optgroup>';
        });
        if (catSel.getAttribute('data-for') !== st.make) { catSel.innerHTML = html; catSel.setAttribute('data-for', st.make); }
      }
      movePill();
    };
    // the dark pill slides under the chosen make
    var movePill = function () {
      if (!makeSeg || !makePill) return;
      var on = makeSeg.querySelector('[aria-current]');
      if (!on) { makePill.style.opacity = '0'; return; }
      makePill.style.opacity = '';
      makePill.style.width = on.offsetWidth + 'px';
      makePill.style.transform = 'translate3d(' + on.offsetLeft + 'px,0,0)';
    };
    resizeJobs.push(movePill);

    var compute = function () {
      var q = st.q.trim(), toks = foldT(q).trim().split(' ').filter(Boolean), sq = sqT(q);
      list = [];
      all.forEach(function (t) {
        if (st.make && t.make !== st.make) return;
        if (st.cat && t.cat !== st.cat) return;
        var sc = 1;
        if (q) {
          var allTok = toks.every(function (x) { return t.f.indexOf(' ' + x) >= 0; });
          var sqHit = sq.length >= 3 && t.s.indexOf(sq) >= 0;
          if (!allTok && !sqHit) return;
          sc = t.k === sq ? 100 : (sq.length >= 2 && t.k.indexOf(sq) === 0) ? 70 : allTok ? 30 : 10;
        }
        list.push({ t: t, sc: sc });
      });
      // price orders: items without a price (Dodge, on request) come after the priced ones
      var by = st.sort === 'low' ? function (a, b) { return (!a.t.p - !b.t.p) || a.t.p - b.t.p || a.t.i - b.t.i; }
        : st.sort === 'high' ? function (a, b) { return (!a.t.p - !b.t.p) || b.t.p - a.t.p || a.t.i - b.t.i; }
        : st.sort === 'part' ? function (a, b) { return a.t.sku.localeCompare(b.t.sku, undefined, { numeric: true, sensitivity: 'base' }); }
        : q ? function (a, b) { return b.sc - a.sc || a.t.i - b.t.i; } : null;
      if (by) list.sort(by);
    };
    var paintMore = function () {
      if (more) more.hidden = shown >= list.length;
      if (moreN) moreN.textContent = '(' + shown + ' of ' + list.length + ')';
    };
    var renderNext = function (anim) {
      var end = Math.min(list.length, shown + PER), html = '';
      for (var k = shown; k < end; k++) html += cardHtml(list[k].t, k - shown, anim && !reduce);
      tGrid.insertAdjacentHTML('beforeend', html);
      shown = end;
      paintMore();
    };
    // keep loading while the end of the list is near the bottom of the screen
    var fillT = 0;
    var fill = function () {
      clearTimeout(fillT);
      fillT = setTimeout(function () {
        if (!more || more.hidden || shown >= list.length) return;
        if (more.getBoundingClientRect().top < w.innerHeight + 700) { renderNext(true); fill(); }
      }, 80);
    };
    // on first load the page already holds the right cards (drawn by the server): keep them instead of drawing them again
    var keepServer = function () {
      var have = tGrid.querySelectorAll('[data-tool]');
      if (!have.length || have.length > list.length) return false;
      for (var k = 0; k < have.length; k++) if (have[k].getAttribute('data-tool') !== list[k].t.sku) return false;
      shown = have.length; paintMore(); return true;
    };
    var apply = function (opt) {
      opt = opt || {};
      paintMake();
      compute();
      if (!(opt.keep && keepServer())) {
        tGrid.textContent = '';
        shown = 0;
        renderNext(opt.anim !== false);
      }
      var total = list.length, q = st.q.trim(), inMake = st.make ? makeCount[st.make] || 0 : all.length;
      if (countEl) countEl.textContent = total === inMake ? 'All ' + fmt(total) + (st.make ? ' ' + makes[st.make] : '') + ' products' : fmt(total) + ' of ' + fmt(inMake) + ' products';
      if (empty) {
        empty.hidden = total > 0;
        if (emptyQ) emptyQ.textContent = '“' + q + '”';
        if (emptyAsk) emptyAsk.href = 'contact.php?part=' + encodeURIComponent(q) + '#quote';
      }
      catLinks.forEach(function (a) { if (a.getAttribute('data-tcat') === st.cat) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (catSel) catSel.value = st.cat;
      if (sortSel) sortSel.value = st.sort;
      var p = [];
      if (st.make) p.push('make=' + encodeURIComponent(st.make));
      if (st.cat) p.push('cat=' + encodeURIComponent(st.cat));
      if (q) p.push('q=' + encodeURIComponent(q));
      if (st.sort) p.push('sort=' + st.sort);
      try { history.replaceState(null, '', 'tools.php' + (p.length ? '?' + p.join('&') : '') + (location.hash || '')); } catch (e) {}
      // if the reader had scrolled into the list, bring its top back under the search bar
      if (opt.scroll && countEl) {
        var top = countEl.getBoundingClientRect().top + w.pageYOffset - (w.innerWidth > 760 ? 170 : 150);
        if (w.pageYOffset > top) w.scrollTo(0, top);
      }
      if (opt.say) announce(total ? fmt(total) + (total === 1 ? ' product' : ' products') + ' found.' : 'Nothing found.');
      fill();
    };

    var tq = 0;
    if (qIn) qIn.addEventListener('input', function () {
      clearTimeout(tq);
      tq = setTimeout(function () { st.q = qIn.value; apply({ scroll: true, say: true }); }, 140);
    });
    if (catSel) catSel.addEventListener('change', function () { st.cat = catSel.value; apply({ scroll: true, say: true }); });
    if (sortSel) sortSel.addEventListener('change', function () { st.sort = sortSel.value; apply({ scroll: true }); });
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault(); clearTimeout(tq);
      if (qIn) { st.q = qIn.value; qIn.blur(); }
      apply({ scroll: true, say: true });
    });
    catLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        st.cat = a.getAttribute('data-tcat') || '';
        apply({ scroll: true, say: true });
      });
    });
    makeLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        var m = a.getAttribute('data-tmake') || '';
        if (m === st.make) return;
        st.make = m;
        apply({ scroll: true, say: true });
      });
    });
    var clearBtn = d.querySelector('[data-tclear]');
    if (clearBtn) clearBtn.addEventListener('click', function (e) {
      e.preventDefault(); st.q = ''; if (qIn) qIn.value = '';
      apply({ scroll: true, say: true }); if (qIn) qIn.focus();
    });
    if (moreBtn) moreBtn.addEventListener('click', function (e) { e.preventDefault(); renderNext(true); fill(); });
    if ('IntersectionObserver' in w && more) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) fill(); }, { rootMargin: '0px 0px 700px 0px' }).observe(more);
    }
    apply({ anim: false, keep: true });

    // price ticket in the page head: a different tool every few seconds
    var tk = d.querySelector('[data-ticker]');
    if (tk) {
      var pool = all.filter(function (t) { return t.img && t.p > 0 && t.name.indexOf('Groz ') !== 0; }); // skip items still waiting for a real name
      var tImg = tk.querySelector('img'), tSku = tk.querySelector('[data-tk-sku]'), tName = tk.querySelector('[data-tk-name]'), tMrp = tk.querySelector('[data-tk-mrp]');
      var tkT = 0, tkOn = true;
      var tkCur = null;
      var put = function (it) { tkCur = it; tSku.textContent = it.sku; tName.textContent = it.name; tMrp.textContent = '₹' + it.mrp; tImg.src = it.img; tImg.hidden = false; };
      // pressing the ticket opens the tool it shows
      tk.addEventListener('click', function () { if (tkCur && openTool) openTool(tkCur, null); });
      var nextTk = function (first) {
        if (!pool.length) return;
        var it = pool[Math.floor(Math.random() * pool.length)];
        if (first || reduce) { put(it); return; }
        var im = new Image(), done = false;
        var go = function () {
          if (done) return; done = true;
          tk.classList.add('is-swap');
          setTimeout(function () { put(it); tk.classList.remove('is-swap'); }, 330);
        };
        im.onload = im.onerror = go; setTimeout(go, 1500); im.src = it.img;
      };
      var loop = function () {
        clearTimeout(tkT);
        if (!tkOn || d.hidden || reduce) return;
        tkT = setTimeout(function () { nextTk(false); loop(); }, 3000);
      };
      nextTk(true);
      var tHead = tk.closest('[data-live]');
      if (tHead) tHead.rtLive = function (on) { tkOn = on; if (on) loop(); else clearTimeout(tkT); };
      d.addEventListener('visibilitychange', loop);
      loop();
    }

    /* tool details: pressing a card opens a panel with the big picture, the other sizes, quantity and Add to quote.
       Phones get a sheet from the bottom (swipe the picture for the next tool, pull it down to close);
       the browser's Back button closes it, and the address carries ?tool= so a tool can be shared. */
    var ts = d.getElementById('rt-tsheet');
    if (ts) (function () {
      var panel = ts.querySelector('[data-ts-panel]'), art = ts.querySelector('[data-ts-art]'), img = ts.querySelector('[data-ts-img]');
      var info = ts.querySelector('[data-ts-info]');
      var el = function (n) { return ts.querySelector('[data-ts-' + n + ']'); };
      var cEl = el('cat'), nEl = el('name'), sEl = el('sku'), dEl = el('desc'), mEl = el('mrp'), mLab = el('mrplab'), posEl = el('pos');
      var fam = el('fam'), famLab = el('famlab'), sizes = el('sizes');
      var qtyIn = el('qty'), addB = el('add'), addL = el('addl'), copyB = el('copy'), shareB = el('share');
      var prevB = ts.querySelector('[data-ts-step="-1"]'), nextB = ts.querySelector('[data-ts-step="1"]');
      var bySku = {};
      all.forEach(function (t) { bySku[t.sku.toLowerCase()] = t; });
      // tools that share a name are sizes of one family (items still waiting for a real name are left alone)
      var fams = {};
      all.forEach(function (t) { if (t.name.indexOf('Groz ') === 0) return; var k = t.name.toLowerCase(); (fams[k] = fams[k] || []).push(t); });
      var famOf = function (t) { var f = t.name.indexOf('Groz ') === 0 ? null : fams[t.name.toLowerCase()]; return f && f.length > 1 ? f : null; };
      var cur = null, seq = [], isOpen = false, pushed = false, swapTok = 0, phone = w.matchMedia ? w.matchMedia('(max-width: 760px)') : { matches: false };

      var key = function (t) { return t.qk; };
      var qItem = function (t) { var k = key(t); for (var i = 0; i < qList.length; i++) if (qList[i].k === k) return qList[i]; return null; };
      var getQ = function () { return clamp(parseInt(qtyIn.value, 10) || 1, 1, 9999); };
      var setQ = function (n, keepField) {
        n = clamp(n || 1, 1, 9999);
        if (!keepField) qtyIn.value = String(n);
        var it = cur && qItem(cur);
        if (it && it.q !== n) { it.q = n; qSave(); qPaint(); } // already in the list: the list follows the box
      };
      var paintBuy = function () {
        var it = cur && qItem(cur);
        addB.classList.toggle('is-added', !!it);
        addL.textContent = it ? 'In quote list · view' : 'Add to quote';
        if (it && d.activeElement !== qtyIn) qtyIn.value = String(it.q || 1);
      };
      qHooks.push(function () { if (isOpen) paintBuy(); });

      var urlWith = function (t) {
        var s = w.location.search.replace(/^\?/, '').split('&').filter(function (p) { return p && p.indexOf('tool=') !== 0; });
        if (t) s.push('tool=' + encodeURIComponent(t.sku));
        return w.location.pathname + (s.length ? '?' + s.join('&') : '') + w.location.hash;
      };
      var setUrl = function (t, push) {
        try { if (push) history.pushState({ rtTool: t.sku }, '', urlWith(t)); else history.replaceState(t ? { rtTool: t.sku } : null, '', urlWith(t)); } catch (e) {}
      };

      var fill = function (t) {
        cur = t;
        cEl.textContent = t.mkName + ' · ' + (cats[t.cat] || 'Tools');
        nEl.textContent = t.name;
        sEl.textContent = t.sku;
        dEl.textContent = t.desc || '';
        dEl.hidden = !t.desc;
        mEl.textContent = t.mrp ? '₹' + t.mrp : 'On request';
        if (mLab) mLab.textContent = t.mrp ? 'MRP' : 'Price';
        var pic = t.big || t.img; // the larger copy when there is one
        if (pic) { img.src = pic; img.hidden = false; } else { img.removeAttribute('src'); img.hidden = true; }
        img.alt = t.name + ', ' + t.sku;
        var it = qItem(t);
        qtyIn.value = String(it ? it.q || 1 : 1);
        paintBuy();
        var f = famOf(t);
        sizes.textContent = '';
        fam.hidden = !f;
        if (f) {
          famLab.textContent = f.length + ' sizes · pick one';
          f.forEach(function (o) {
            var li = mk('li'), b = mk('button', 'rt-tsheet__size');
            b.type = 'button'; b.setAttribute('data-ts-go', o.sku);
            if (o === t) b.setAttribute('aria-current', 'true');
            b.appendChild(mk('b', '', o.sku));
            b.appendChild(mk('span', '', o.desc || o.name));
            b.appendChild(mk('em', '', o.mrp ? '₹' + o.mrp : ''));
            li.appendChild(b); sizes.appendChild(li);
          });
          var on = sizes.querySelector('[aria-current]');
          if (on) raf(function () { var r = on.offsetTop - sizes.offsetTop; if (r < sizes.scrollTop || r > sizes.scrollTop + sizes.clientHeight - on.offsetHeight) sizes.scrollTop = r - 8; });
        }
        var i = seq.indexOf(t), many = i >= 0 && seq.length > 1;
        posEl.textContent = many ? (i + 1) + ' of ' + fmt(seq.length) : '';
        prevB.hidden = nextB.hidden = !many;
        prevB.disabled = !many || i === 0;
        nextB.disabled = !many || i === seq.length - 1;
      };

      // the card's picture flies into the panel
      var fly = function (fromImg) {
        if (reduce || !fromImg || !fromImg.naturalWidth || !img.animate || img.hidden) return;
        var a = fromImg.getBoundingClientRect();
        if (a.bottom < 0 || a.top > w.innerHeight || !a.width) return;
        panel.style.transition = 'none';
        ts.classList.add('is-measure');
        var b = img.getBoundingClientRect();
        ts.classList.remove('is-measure');
        void panel.offsetWidth;
        panel.style.transition = '';
        if (!b.width) return;
        var pa = parseFloat(w.getComputedStyle(fromImg).paddingLeft) || 0, pb = parseFloat(w.getComputedStyle(img).paddingLeft) || 0;
        var s = (Math.min(a.width, a.height) - 2 * pa) / Math.max(1, Math.min(b.width, b.height) - 2 * pb);
        var dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
        var c = mk('img', 'rt-tsheet__fly'); c.src = img.src; c.alt = '';
        c.style.cssText = 'left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px;padding:' + pb + 'px';
        d.body.appendChild(c);
        ts.classList.add('is-fly');
        var an = c.animate([{ transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + s + ')' }, { transform: 'none' }], { duration: phone.matches ? 520 : 600, easing: 'cubic-bezier(.2,.85,.25,1)' });
        var end = function () { ts.classList.remove('is-fly'); if (c.parentNode) c.parentNode.removeChild(c); };
        an.onfinish = end; an.oncancel = end;
      };

      openTool = function (t, from, opt) {
        if (!t) return;
        opt = opt || {};
        var s = list.map(function (x) { return x.t; });
        seq = s.indexOf(t) >= 0 ? s : all;
        if (isOpen) { swap(t, 0); return; }
        fill(t);
        isOpen = true;
        ts.hidden = false;
        lock(true);
        var card = from && from.closest && from.closest('.rt-tool');
        fly(card && card.querySelector('.rt-tool__img img'));
        void ts.offsetWidth;
        ts.classList.add('is-open');
        panel.scrollTop = 0; info.scrollTop = 0;
        panel.focus({ preventScroll: true });
        if (!opt.noPush) { setUrl(t, true); pushed = true; }
      };

      var close = function (fromHistory) {
        if (!isOpen) return;
        isOpen = false;
        ts.classList.remove('is-open', 'is-drag');
        panel.style.transform = '';
        lock(false);
        setTimeout(function () { if (!isOpen) ts.hidden = true; }, 420);
        if (!fromHistory) { if (pushed) { pushed = false; try { history.back(); } catch (e) {} } else setUrl(null, false); }
        pushed = false;
        // back on the list: bring the last tool you looked at into view and give it the focus
        var a = null;
        $$('[data-tool]', tGrid).some(function (x) { if (cur && x.getAttribute('data-tool') === cur.sku) { a = x; return true; } return false; });
        if (a) {
          var card = a.closest('.rt-tool'), r = card.getBoundingClientRect();
          if (r.top < 90 || r.bottom > w.innerHeight - 20) w.scrollTo(0, r.top + w.pageYOffset - w.innerHeight / 2 + r.height / 2);
          a.focus({ preventScroll: true });
          card.classList.remove('is-seen'); void card.offsetWidth; card.classList.add('is-seen');
        }
      };

      // a different tool in the open panel: the picture slides out one way and the next one in from the other
      var swap = function (t, dir, fromX) {
        if (!t || t === cur) return;
        var tok = ++swapTok;
        if (reduce || !img.animate) { fill(t); setUrl(t, false); return; }
        img.getAnimations && img.getAnimations().forEach(function (a) { a.cancel(); });
        info.getAnimations && info.getAnimations().forEach(function (a) { a.cancel(); });
        var x = dir > 0 ? 1 : dir < 0 ? -1 : 0;
        cur = t;
        var o1 = img.animate([{ transform: 'translate3d(' + (fromX || 0) + 'px,0,0)', opacity: 1 }, { transform: 'translate3d(' + (-x * 46 + (fromX || 0)) + 'px,0,0) scale(.96)', opacity: 0 }], { duration: 150, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
        var o2 = info.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' });
        o1.onfinish = function () {
          if (tok !== swapTok) return;
          fill(t); setUrl(t, false);
          img.animate([{ transform: 'translate3d(' + (x * 46) + 'px,0,0) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
          info.animate([{ opacity: 0, transform: 'translate3d(0,8px,0)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
          o1.cancel(); o2.cancel();
        };
      };
      var step = function (dir, fromX) {
        if (!cur) return;
        var i = seq.indexOf(cur), j = i + dir;
        if (i < 0 || j < 0 || j >= seq.length) {
          // the end of the list: a small bump says so
          if (!reduce && img.animate) img.animate([{ transform: 'translate3d(' + (fromX || 0) + 'px,0,0)' }, { transform: 'translate3d(' + (-dir * 10) + 'px,0,0)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
          return;
        }
        swap(seq[j], dir, fromX);
      };

      // opening from the list (the + button keeps doing its own thing)
      tGrid.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
        if (e.target.closest('[data-quote-add]')) return;
        var card = e.target.closest('.rt-tool'), a = card && card.querySelector('[data-tool]');
        var t = a && bySku[a.getAttribute('data-tool').toLowerCase()];
        if (!t) return;
        e.preventDefault();
        openTool(t, a);
      });

      ts.addEventListener('click', function (e) {
        var x = e.target;
        if (x.closest('[data-ts-close]')) { close(); return; }
        var s = x.closest('[data-ts-step]');
        if (s) { step(+s.getAttribute('data-ts-step')); return; }
        var g = x.closest('[data-ts-go]');
        if (g) {
          var o = bySku[g.getAttribute('data-ts-go').toLowerCase()], f = o && famOf(o);
          if (o && o !== cur) swap(o, f ? (f.indexOf(o) > f.indexOf(cur) ? 1 : -1) : 0);
          return;
        }
        var q = x.closest('[data-ts-qd]');
        if (q) setQ(getQ() + +q.getAttribute('data-ts-qd'));
      });
      qtyIn.addEventListener('input', function () {
        var v = qtyIn.value.replace(/\D/g, '').slice(0, 4);
        if (v !== qtyIn.value) qtyIn.value = v;
        if (v) setQ(+v, true);
      });
      qtyIn.addEventListener('blur', function () { setQ(getQ()); });
      qtyIn.addEventListener('focus', function () { qtyIn.select(); });
      qtyIn.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setQ(getQ() + (e.key === 'ArrowUp' ? 1 : -1)); }
        else if (e.key === 'Enter') { e.preventDefault(); setQ(getQ()); addB.click(); }
      });
      // first press adds it with the quantity in the box; once it is in the list the button opens the quote form
      addB.addEventListener('click', function (e) {
        if (!cur || e.metaKey || e.ctrlKey || e.shiftKey || qItem(cur)) return;
        e.preventDefault();
        qAdd({ k: key(cur), n: cur.name, m: cur.mkName + ' ' + cur.sku, q: getQ() }, addB);
      });
      copyB.addEventListener('click', function () { if (cur) copyText(cur.sku).then(function (ok) { copyFeedback(copyB, ok); }); });
      shareB.addEventListener('click', function () {
        if (!cur) return;
        var u = w.location.origin + w.location.pathname + '?tool=' + encodeURIComponent(cur.sku);
        var line = cur.mkName + ' ' + cur.sku + ' · ' + cur.name + (cur.mrp ? ' · MRP ₹' + cur.mrp : '');
        if (w.navigator.share) { w.navigator.share({ title: line, text: line, url: u }).catch(function () {}); return; }
        copyText(line + '\n' + u).then(function (ok) { var l = shareB.querySelector('span'); copyFeedback(shareB, ok); if (ok && l) l.textContent = 'Link copied'; });
      });

      // keys: Esc closes, ← → move through the list, Tab stays inside the panel
      ts.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target !== qtyIn) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); return; }
        if (e.key !== 'Tab') return;
        var f = $$('button, a[href], input', panel).filter(function (n) { return !n.disabled && !n.hidden && n.getClientRects().length && !n.closest('[hidden]'); });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1], at = d.activeElement;
        if (e.shiftKey && (at === first || at === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
      });

      // touch on the picture: sideways = next or previous tool, down = close (phones), up = scroll the sheet
      var drag = null;
      art.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' || e.button || e.target.closest('button')) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: '', st: panel.scrollTop, t: e.timeStamp };
      });
      art.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.ax) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          drag.ax = Math.abs(dx) > Math.abs(dy) ? 'x' : dy > 0 && panel.scrollTop <= 0 && phone.matches ? 'down' : 'y';
          try { art.setPointerCapture(e.pointerId); } catch (er) {}
          if (drag.ax === 'down') ts.classList.add('is-drag');
        }
        if (drag.ax === 'x') img.style.transform = 'translate3d(' + dx * .6 + 'px,0,0)';
        else if (drag.ax === 'down') panel.style.transform = 'translate3d(0,' + Math.max(0, dy) + 'px,0)';
        else panel.scrollTop = drag.st - dy;
      });
      var endDrag = function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y, v = Math.max(1, e.timeStamp - drag.t), ax = drag.ax;
        drag = null;
        if (ax === 'x') {
          img.style.transform = '';
          if (e.type === 'pointerup' && (Math.abs(dx) > 50 || Math.abs(dx) / v > .45)) step(dx < 0 ? 1 : -1, dx * .6);
          else if (!reduce && img.animate) img.animate([{ transform: 'translate3d(' + dx * .6 + 'px,0,0)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.16,1,.3,1)' });
        } else if (ax === 'down') {
          ts.classList.remove('is-drag');
          if (e.type === 'pointerup' && (dy > 110 || dy / v > .55)) close(); else panel.style.transform = '';
        }
      };
      art.addEventListener('pointerup', endDrag);
      art.addEventListener('pointercancel', endDrag);

      // the browser's Back closes the panel; Forward opens it again
      w.addEventListener('popstate', function (e) {
        var sku = e.state && e.state.rtTool, t = sku && bySku[String(sku).toLowerCase()];
        if (t) { if (!isOpen) { openTool(t, null, { noPush: true }); pushed = true; } else swap(t, 0); }
        else if (isOpen) close(true);
      });

      if (startTool) {
        var t0 = null;
        try { t0 = bySku[decodeURIComponent(startTool.replace(/\+/g, ' ')).toLowerCase()]; } catch (e) {}
        if (t0) openTool(t0, null);
      }
    })();
  })();

  /* ---------- library: filter as you type, by shelf and by type ---------- */
  var lForm = d.querySelector('[data-lbar]');
  var lDocs = d.querySelector('[data-ldocs]');
  if (lForm && lDocs) (function () {
    var foldL = function (s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
    var sqL = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); };
    var qIn = lForm.querySelector('input[name="q"]');
    var tSel = lForm.querySelector('select[name="type"]');
    var shelfIn = lForm.querySelector('[data-lshelf-in]');
    var rows = $$('.rt-docrow', lDocs).map(function (li) {
      var h = li.getAttribute('data-h') || '';
      return { el: li, s: li.getAttribute('data-s'), t: li.getAttribute('data-t'), f: foldL(h), q: sqL(h) };
    });
    var shelves = $$('.rt-shelf', lDocs);
    var links = $$('[data-lshelf]');
    var covers = d.querySelector('[data-lcovers]');
    var countEl = d.querySelector('[data-lcount]');
    var empty = d.querySelector('[data-lempty]'), emptyQ = d.querySelector('[data-lempty-q]'), emptyAsk = d.querySelector('[data-lempty-ask]');
    var cur = links.filter(function (a) { return a.hasAttribute('aria-current'); })[0];
    var st = { q: qIn ? qIn.value : '', shelf: cur ? cur.getAttribute('data-lshelf') : '', type: tSel ? tSel.value : '' };
    if (shelfIn) shelfIn.disabled = true; // the script keeps track of the shelf itself
    var swapT = 0;
    var apply = function (opt) {
      opt = opt || {};
      var q = st.q.trim(), toks = foldL(q).trim().split(' ').filter(Boolean), sq = sqL(q), hits = {}, all = 0, shown = 0;
      rows.forEach(function (r) {
        var text = !q || toks.every(function (x) { return r.f.indexOf(' ' + x) >= 0; }) || (sq.length >= 3 && r.q.indexOf(sq) >= 0);
        var ok = text && (!st.type || r.t === st.type);
        if (ok) { hits[r.s] = (hits[r.s] || 0) + 1; all++; }
        r.on = ok && (!st.shelf || r.s === st.shelf);
        if (r.on) shown++;
      });
      var paint = function () {
        rows.forEach(function (r) { r.el.hidden = !r.on; });
        shelves.forEach(function (sec) {
          var key = sec.getAttribute('data-shelf');
          var n = rows.filter(function (r) { return r.on && r.s === key; }).length;
          sec.hidden = !n;
          var b = sec.querySelector('[data-lsn]'); if (b) b.textContent = n;
        });
        $$('[data-ln]').forEach(function (b) { var k = b.getAttribute('data-ln'); b.textContent = k ? (hits[k] || 0) : all; });
        links.forEach(function (a) { if (a.getAttribute('data-lshelf') === st.shelf) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
        if (covers) covers.hidden = !!(q || st.shelf || st.type);
        if (countEl) countEl.textContent = shown === rows.length ? 'All ' + rows.length + ' documents' : shown + ' of ' + rows.length + ' documents';
        if (empty) {
          empty.hidden = shown > 0;
          if (emptyQ) emptyQ.textContent = q ? '“' + q + '”' : 'this filter';
          if (emptyAsk) emptyAsk.href = 'contact.php?doc=' + encodeURIComponent(q) + '#quote';
        }
        var p = [];
        if (q) p.push('q=' + encodeURIComponent(q));
        if (st.shelf) p.push('shelf=' + encodeURIComponent(st.shelf));
        if (st.type) p.push('type=' + encodeURIComponent(st.type));
        try { history.replaceState(null, '', 'library.php' + (p.length ? '?' + p.join('&') : '') + (location.hash || '')); } catch (e) {}
        if (opt.scroll && countEl) {
          var top = countEl.getBoundingClientRect().top + w.pageYOffset - (w.innerWidth > 760 ? 170 : 150);
          if (w.pageYOffset > top) w.scrollTo(0, top);
        }
        if (opt.say) announce(shown ? shown + (shown === 1 ? ' document' : ' documents') + ' shown.' : 'No documents found.');
      };
      clearTimeout(swapT);
      if (opt.fade && !reduce) {
        lDocs.classList.add('is-swap');
        swapT = setTimeout(function () { paint(); raf(function () { raf(function () { lDocs.classList.remove('is-swap'); }); }); }, 180);
      } else { lDocs.classList.remove('is-swap'); paint(); }
    };
    var tq = 0;
    if (qIn) qIn.addEventListener('input', function () { clearTimeout(tq); tq = setTimeout(function () { st.q = qIn.value; apply({ scroll: true, say: true }); }, 120); });
    if (tSel) tSel.addEventListener('change', function () { st.type = tSel.value; apply({ scroll: true, say: true, fade: true }); });
    lForm.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(tq); if (qIn) { st.q = qIn.value; qIn.blur(); } apply({ scroll: true, say: true }); });
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        st.shelf = a.getAttribute('data-lshelf') || '';
        apply({ scroll: true, say: true, fade: true });
      });
    });
    var lClear = d.querySelector('[data-lclear]');
    if (lClear) lClear.addEventListener('click', function (e) {
      e.preventDefault(); st.q = ''; st.shelf = ''; st.type = '';
      if (qIn) qIn.value = ''; if (tSel) tSel.value = '';
      apply({ scroll: true, say: true, fade: true });
    });
  })();

  /* ---------- white / dark switch (white is the default; the choice is kept on this device) ---------- */
  (function () {
    var btns = $$('[data-theme-toggle]'), meta = d.querySelector('meta[name="theme-color"]');
    if (!btns.length) return;
    var isDark = function () { return root.getAttribute('data-theme') === 'dark'; };
    var label = function () {
      var t = isDark() ? 'Switch to white mode' : 'Switch to dark mode';
      btns.forEach(function (b) { b.setAttribute('aria-label', t); b.title = t; });
    };
    var apply = function (dark) {
      if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
      if (meta) meta.content = dark ? '#0b0c0e' : '#ffffff';
      try { w.localStorage.setItem('rt-theme', dark ? 'dark' : 'light'); } catch (e) {}
      label();
    };
    label();
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var dark = !isDark();
        // the new look grows out of the button in a circle, where the browser can do it smoothly
        if (reduce || !d.startViewTransition) { apply(dark); announce(dark ? 'Dark mode on.' : 'White mode on.'); return; }
        var r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        var R = Math.hypot(Math.max(x, w.innerWidth - x), Math.max(y, w.innerHeight - y));
        var vt = d.startViewTransition(function () { apply(dark); });
        vt.ready.then(function () {
          root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + R + 'px at ' + x + 'px ' + y + 'px)'] },
            { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
        }).catch(function () {});
        announce(dark ? 'Dark mode on.' : 'White mode on.');
      });
    });
    // another tab switched
    w.addEventListener('storage', function (e) { if (e.key === 'rt-theme') { if (e.newValue === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme'); label(); } });
  })();

  /* ---------- copy to clipboard (email address, the quote request) ---------- */
  var copyText = function (t) {
    if (w.navigator.clipboard && w.isSecureContext) return w.navigator.clipboard.writeText(t).then(function () { return true; }, function () { return copyOld(t); });
    return Promise.resolve(copyOld(t));
  };
  var copyOld = function (t) {
    var ta = mk('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    d.body.appendChild(ta); ta.select();
    var ok = false; try { ok = d.execCommand('copy'); } catch (e) {}
    d.body.removeChild(ta); return ok;
  };
  // a button says "Copied" for two seconds
  var copyFeedback = function (b, ok) {
    var l = b.querySelector('span'); if (!l) return;
    if (!b.rtLabel) b.rtLabel = l.textContent;
    l.textContent = ok ? 'Copied' : 'Could not copy';
    b.classList.toggle('is-done', !!ok);
    clearTimeout(b.rtT); b.rtT = setTimeout(function () { l.textContent = b.rtLabel; b.classList.remove('is-done'); }, 2000);
  };
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-copy');
      copyText(t).then(function (ok) { copyFeedback(b, ok); announce(ok ? t + ' copied.' : 'Could not copy.'); });
    });
  });

  /* ---------- contact page: the quote list, the details form and the email it opens ---------- */
  (function () {
    var box = d.querySelector('[data-qbox]'), form = d.querySelector('[data-qform]'), tpl = d.getElementById('rt-qrow-tpl');
    if (!box || !form || !tpl || !tpl.content) return;
    var rows = box.querySelector('[data-qrows]'), empty = box.querySelector('[data-qempty]'), clearB = box.querySelector('[data-qclear]');
    var undoP = box.querySelector('[data-qundo]'), undoT = box.querySelector('[data-qundo-t]'), undoB = box.querySelector('[data-qundo-b]');
    var addF = box.querySelector('[data-qadd]'), addIn = addF.querySelector('input');
    var ferr = form.querySelector('[data-ferr]'), main = form.querySelector('[data-qform-main]'), done = form.querySelector('[data-qdone]');
    var remember = form.querySelector('[data-remember]');
    var F = {}; ['name', 'company', 'phone', 'email', 'city', 'body'].forEach(function (n) { F[n] = form.elements[n]; });
    var TO = 'crm@rolltech.in', MEKEY = 'rt-me-v1', ME = ['name', 'company', 'phone', 'email', 'city'];
    var undo = null, undoTimer = 0, fresh = {};

    var maker = function (k) { var p = String(k).slice(0, 2); return p === 'd:' ? ['D', 'is-d'] : p === 't:' ? ['G', 'is-t'] : ['#', 'is-p']; };
    var findIt = function (k) { for (var i = 0; i < qList.length; i++) if (qList[i].k === k) return qList[i]; return null; };

    // draw the rows; rows already on screen are kept, so a typing cursor is not lost
    var render = function () {
      var keep = {};
      $$('.rt-qrow', rows).forEach(function (li) { keep[li.getAttribute('data-k')] = li; });
      qList.forEach(function (it, i) {
        var li = keep[it.k];
        if (!li) {
          li = tpl.content.firstElementChild.cloneNode(true);
          var m = maker(it.k), badge = li.querySelector('.rt-qrow__mk');
          li.setAttribute('data-k', it.k);
          badge.textContent = m[0]; badge.classList.add(m[1]);
          li.querySelector('.rt-qrow__t strong').textContent = it.n;
          li.querySelector('.rt-qrow__t span').textContent = it.m || '';
          li.querySelector('input').setAttribute('aria-label', 'Quantity of ' + it.n);
          li.querySelector('[data-qd="-1"]').setAttribute('aria-label', 'One less ' + it.n);
          li.querySelector('[data-qd="1"]').setAttribute('aria-label', 'One more ' + it.n);
          li.querySelector('.rt-qrow__rm').setAttribute('aria-label', 'Remove ' + it.n);
          if (fresh[it.k] && !reduce) li.classList.add('is-new');
        }
        delete keep[it.k];
        var inp = li.querySelector('input');
        if (d.activeElement !== inp) inp.value = String(it.q);
        if (rows.children[i] !== li) rows.insertBefore(li, rows.children[i] || null);
      });
      Object.keys(keep).forEach(function (k) { if (keep[k].parentNode) keep[k].parentNode.removeChild(keep[k]); });
      fresh = {};
      var n = qList.length;
      rows.hidden = !n; empty.hidden = !!n; clearB.hidden = !n;
    };
    qHooks.push(render);

    var bump = function (el) { el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump'); };
    var setQty = function (li, v, anim) {
      var it = findIt(li.getAttribute('data-k')); if (!it) return;
      it.q = Math.max(1, Math.min(9999, v || 1)); qSave();
      var inp = li.querySelector('input'); inp.value = String(it.q);
      if (anim) bump(inp);
    };

    // "Removed … Undo" for seven seconds
    var hideUndo = function () { undo = null; undoP.hidden = true; };
    var showUndo = function (text, fn) {
      undo = fn; undoT.textContent = text; undoP.hidden = true; void undoP.offsetWidth; undoP.hidden = false;
      clearTimeout(undoTimer); undoTimer = setTimeout(hideUndo, 7000);
    };
    undoB.addEventListener('click', function () {
      if (!undo) return;
      undo(); qSave(); qPaint(); hideUndo(); announce('Put back in your quote list.');
      var first = rows.querySelector('.rt-qrow__rm'); if (first) first.focus();
    });

    rows.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      var li = b.closest('.rt-qrow'); if (!li || li.classList.contains('is-out')) return;
      var k = li.getAttribute('data-k'), it = findIt(k); if (!it) return;
      if (b.hasAttribute('data-qd')) { setQty(li, it.q + (+b.getAttribute('data-qd')), true); return; }
      var at = qList.indexOf(it), hadFocus = d.activeElement === b;
      showUndo('Removed “' + it.n + '”', function () { if (!findIt(k)) qList.splice(Math.min(at, qList.length), 0, it); });
      li.classList.add('is-out');
      setTimeout(function () { qRemove(k); if (hadFocus) undoB.focus(); }, reduce ? 0 : 230);
      announce(it.n + ' removed. Undo is available.');
    });
    rows.addEventListener('input', function (e) {
      var inp = e.target; if (inp.tagName !== 'INPUT') return;
      var clean = inp.value.replace(/\D/g, '').slice(0, 4); if (clean !== inp.value) inp.value = clean;
      var v = parseInt(clean, 10), it = findIt(inp.closest('.rt-qrow').getAttribute('data-k'));
      if (it && v > 0) { it.q = Math.min(9999, v); qSave(); }
    });
    rows.addEventListener('focusout', function (e) {
      var inp = e.target; if (inp.tagName !== 'INPUT') return;
      setQty(inp.closest('.rt-qrow'), parseInt(inp.value, 10), false);
    });
    rows.addEventListener('keydown', function (e) {
      var inp = e.target; if (inp.tagName !== 'INPUT') return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        setQty(inp.closest('.rt-qrow'), (parseInt(inp.value, 10) || 1) + (e.key === 'ArrowUp' ? 1 : -1), true);
      } else if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
    });

    clearB.addEventListener('click', function () {
      var old = qList.slice(); if (!old.length) return;
      qList = []; qSave(); qPaint();
      showUndo('List cleared (' + old.length + (old.length === 1 ? ' item)' : ' items)'), function () { qList = old.concat(qList.filter(function (x) { return !old.some(function (o) { return o.k === x.k; }); })); });
      undoB.focus();
      announce('Quote list cleared. Undo is available.');
    });

    // type a part number, press Enter: it joins the list (a repeat adds one to the quantity)
    var addPart = function (v, anim) {
      v = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!v) return false;
      var k = 'p:' + v.toLowerCase(), it = findIt(k);
      if (it) {
        it.q = Math.min(9999, it.q + 1); qSave(); qPaint();
        var li = rows.querySelector('.rt-qrow[data-k="' + k.replace(/["\\]/g, '\\$&') + '"]'); if (li && anim) bump(li.querySelector('input'));
        announce(v + ': quantity ' + it.q + '.');
        return true;
      }
      fresh[k] = 1;
      return qAdd({ k: k, n: v, m: 'Added by you', q: 1 }, null);
    };
    addF.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!addPart(addIn.value, true)) { addF.classList.remove('is-shake'); void addF.offsetWidth; addF.classList.add('is-shake'); }
      addIn.value = ''; addIn.focus();
    });

    // details: remembered on this device only when the box is ticked
    try {
      var me = JSON.parse(w.localStorage.getItem(MEKEY) || 'null');
      if (me && typeof me === 'object') ME.forEach(function (n) { if (me[n] && !F[n].value) F[n].value = String(me[n]).slice(0, 120); });
    } catch (e) {}
    var saveMe = function () {
      try {
        if (remember.checked) { var o = {}; ME.forEach(function (n) { o[n] = F[n].value.trim(); }); w.localStorage.setItem(MEKEY, JSON.stringify(o)); }
        else w.localStorage.removeItem(MEKEY);
      } catch (e) {}
    };
    remember.addEventListener('change', function () { if (!remember.checked) saveMe(); });

    var digits = function (s) { return String(s).replace(/\D/g, '').length; };
    var okEmail = function (s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); };
    var clearErr = function () { ferr.hidden = true; $$('[aria-invalid]', form).forEach(function (f) { f.removeAttribute('aria-invalid'); }); };
    var fail = function (msg, fields) {
      clearErr(); ferr.textContent = msg; ferr.hidden = false;
      fields.forEach(function (f) { f.setAttribute('aria-invalid', 'true'); });
      fields[0].focus();
      return false;
    };
    var validate = function () {
      var name = F.name.value.trim(), ph = F.phone.value.trim(), em = F.email.value.trim();
      if (!name) return fail('Please add your name.', [F.name]);
      if (em && !okEmail(em)) return fail('That email address looks incomplete.', [F.email]);
      if (ph && digits(ph) < 8) return fail('Please check the phone number: it looks too short.', [F.phone]);
      if (!ph && !em) return fail('Add a phone number or an email so we can reply.', [F.phone, F.email]);
      clearErr(); return true;
    };
    form.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); if (!form.querySelector('[aria-invalid]')) ferr.hidden = true; }
    });

    var subject = function () {
      var who = F.company.value.trim() || F.name.value.trim(), n = qList.length;
      return (n ? 'Quote request' : 'Enquiry') + (who ? ' – ' + who : '') + (n ? ' – ' + n + (n === 1 ? ' item' : ' items') : '');
    };
    var bodyText = function () {
      var L = ['Hello Rolltech,', ''];
      L.push(qList.length ? 'Please send a quote for these parts:' : 'I have an enquiry:', '');
      qList.forEach(function (it, i) {
        var ref = it.m && it.m !== 'Added by you' && it.m !== it.n ? ' (' + it.m + ')' : '';
        L.push((i + 1) + '. ' + it.n + ref + ' – qty ' + it.q);
      });
      var msg = F.body.value.trim();
      if (msg) { if (qList.length) L.push(''); L.push(msg); }
      L.push('', '—');
      [['Name', 'name'], ['Company', 'company'], ['Phone', 'phone'], ['Email', 'email'], ['City', 'city']].forEach(function (p) {
        var v = F[p[1]].value.trim(); if (v) L.push(p[0] + ': ' + v);
      });
      L.push('', 'Sent from the quote list on rolltech.in');
      return L.join('\r\n');
    };
    var enc = function (s) { return encodeURIComponent(s); };

    var showDone = function (note) {
      main.hidden = true; done.hidden = false;
      var p = done.querySelector('.rt-p');
      if (!p.rtText) p.rtText = p.textContent;
      p.textContent = p.rtText + (note ? ' ' + note : '');
      done.focus({ preventScroll: true });
      var r = form.getBoundingClientRect();
      if (r.top < 80 || r.top > w.innerHeight * .6) w.scrollTo({ top: r.top + w.pageYOffset - 100, behavior: reduce ? 'auto' : 'smooth' });
      announce('Your email app should open with the request. Press send there.');
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate()) return;
      saveMe();
      var body = bodyText(), url = 'mailto:' + TO + '?subject=' + enc(subject()) + '&body=' + enc(body), note = '';
      // very long lists can be cut off by some email apps: copy the full text too
      if (url.length > 1900) {
        copyText('To: ' + TO + '\r\nSubject: ' + subject() + '\r\n\r\n' + body);
        url = 'mailto:' + TO + '?subject=' + enc(subject()) + '&body=' + enc('Hello Rolltech,\r\n\r\nMy quote list is long, so I am pasting it below.\r\n\r\n');
        note = 'Your list is long, so we also copied it: paste it into the email.';
      }
      w.location.href = url;
      showDone(note);
    });
    $$('[data-qcopy]', form).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.closest('[data-qform-main]') && !F.name.value.trim() && !qList.length && !F.body.value.trim()) { validate(); return; }
        clearErr(); saveMe();
        copyText('To: ' + TO + '\r\nSubject: ' + subject() + '\r\n\r\n' + bodyText()).then(function (ok) {
          copyFeedback(b, ok);
          announce(ok ? 'Request copied. Paste it into an email to ' + TO + '.' : 'Could not copy.');
        });
      });
    });
    form.querySelector('[data-qback]').addEventListener('click', function () { done.hidden = true; main.hidden = false; F.name.focus(); });
    form.querySelector('[data-qnew]').addEventListener('click', function () {
      qList = []; qSave(); qPaint(); hideUndo(); F.body.value = '';
      done.hidden = true; main.hidden = false;
      var r = box.getBoundingClientRect(); w.scrollTo({ top: r.top + w.pageYOffset - 100, behavior: reduce ? 'auto' : 'smooth' });
      addIn.focus({ preventScroll: true });
      announce('New quote list started.');
    });

    // arriving from "Ask about a part" (?part=) or the library (?doc=)
    var qs = w.location.search;
    if (qs) {
      var part = '', m = /[?&]part=([^&]*)/.exec(qs);
      try { if (m) part = decodeURIComponent(m[1].replace(/\+/g, ' ')).trim().slice(0, 120); } catch (e) {}
      if (part) {
        addPart(part, false);
        if (F.body.value.trim() === 'Please quote for: ' + part) F.body.value = '';
      }
      if (w.history.replaceState) w.history.replaceState(null, '', w.location.pathname + '#quote');
    }
    render();
  })();

  runScroll();
})();

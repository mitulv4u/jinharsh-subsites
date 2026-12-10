// A catalogue's own page: what a scanned QR code opens. The server puts the catalogue's details into the page
// itself (id="boot"), so the cover and title show at once; the PDF pages are then drawn as they come near the screen.
import { icon } from '/hub/vendor/icons.js?v=3';
import { pdfjs, PDF_OPTS, fmtSize } from './pdfkit.js';
import * as M from './motion.js';
import { esc, ui, contactHtml, shareSheet, qrSheet, blankCover, coverImg, idle, warmModule, wireNav } from './site.js';
import { perf } from './lite.js';
import { swallow, warmFx } from './fx.js';
import { track, needsDetails, beforeDownload } from './visitor.js';
import { mediaHtml as renderMedia, wireMedia } from './media.js';
import { catPath, gate } from './backend.js';
import { watchLive } from './live.js';
import { configure } from './lookup.js';
import { watchGoodbye } from './goodbye.js';
import { querySheet } from './visitor.js';
import { depthSwitch } from './depth.js';

const $ = (s, el = document) => el.querySelector(s);

let BOOT = {};
try { BOOT = JSON.parse($('#boot').textContent); } catch {}
const SITE = BOOT.site || {};
const D = BOOT.doc;
const app = $('#app');
const preview = new URLSearchParams(location.search).has('preview');
// ?page=37 (from a search result or a Quick look page): the reader opens straight at that page
const START = Math.max(0, parseInt(new URLSearchParams(location.search).get('page') || '', 10) || 0);
const PUBLIC = (BOOT.publicUrl || location.origin).replace(/\/$/, '');
const linkOf = (code) => `${PUBLIC}${catPath(code)}`;
// product videos, installation videos, trials & recommendations (added by the team under Edit details)
const mediaHtml = () => renderMedia(D && D.media, D && D.code);
wireMedia();

// The catalogue hub: the first pages are free to read, and one sign-in (free) opens every page and the download
// (gate is null in this app; the team, signed in to their Team Portal in this tab, is never asked)
const TEAM = (() => { try { return sessionStorage.getItem('jh_team_token') || ''; } catch { return ''; } })();
const G = gate && !TEAM ? gate : null;
let GI = G ? null : { gate: false, me: null };   // what the server said (null until it answers, in a moment)
const gateReady = G ? G.info().then((i) => (GI = i), () => (GI = { gate: false, me: null })) : Promise.resolve(GI);
const locked = () => !!(GI && GI.gate && !GI.me);

// A scanned QR code's welcome: the Jinharsh mark, on screen before anything else had loaded (only for a phone that
// arrived from a scanned code, once per visit), for half a second, then it fades by itself (css/view.css). Taken away
// when the page is drawn. (Until 1.6 a 2.5-second card-turn, js/scanintro.js, played after the page was ready: on a
// phone far from the server that made a scan take about ten seconds. It no longer holds anything up.)
const dropIntro = () => { const o = document.getElementById('scanIntro'); if (o && !o.dataset.on) o.remove(); };

ui(() => { $('#brand b').textContent = SITE.company?.short || 'Jinharsh'; $('#brand small').textContent = 'Catalogues'; });
ui(() => wireNav(SITE, D ? { code: D.code, title: D.title } : {}));   // a site's extra top-bar buttons, if it has any
// the menu of every catalogue, from the top bar
ui(() => {
  const b = $('#menuTop');
  if (!(BOOT.menu || []).length) { b.hidden = true; return; }
  b.innerHTML = icon('menu');
  // the menu's code is fetched only when it is first needed (or quietly once the page has settled)
  b.addEventListener('click', () => import('./catmenu.js').then((m) => m.openMenu({ list: BOOT.menu, current: D ? D.code : '', from: b })).catch(() => {}));
  idle(() => import('./catmenu.js').catch(() => {}), 2000);
});

// the other catalogues, under every page (like the menu of the old catalogue hub)
function othersHtml() {
  const list = (BOOT.others || []).slice(0, 8);
  if (!list.length) return '';
  return `<section class="more-cats">
    <div class="mc-head"><h2>More catalogues</h2><a class="ju-btn sm ghost" href="/">${icon('book-open')}See all</a></div>
    <div class="mc-grid">${list.map((o) => `<a class="mc-card" href="${esc(catPath(o.code))}">
      <div class="mc-cover">${o.cover ? coverImg(o, ' loading="lazy" decoding="async"', true) : blankCover(o)}</div>
      <div class="mc-text">${o.brand ? `<span class="mc-brand">${esc(o.brand)}</span>` : ''}<b>${esc(o.title)}</b></div>
    </a>`).join('')}</div>
  </section>`;
}

function wireCommon(title, link) {
  const extra = { site: SITE, printable: BOOT.printable !== false, code: D ? D.code : '' };
  ui(() => { const s = $('#shareTop'); s.hidden = false; s.innerHTML = icon('share-2'); s.addEventListener('click', (e) => shareSheet({ link, title, from: e.currentTarget, ...extra })); });
  ui(() => $('#shareBtn').addEventListener('click', (e) => { M.bump(e.currentTarget.querySelector('.i'), 1.25); shareSheet({ link, title, from: e.currentTarget, ...extra }); }));
  ui(() => $('#qrBtn').addEventListener('click', () => qrSheet({ link, title })));
}

// ---------- not available ----------
if (!D || (BOOT.status !== 'live' && BOOT.status !== 'waiting')) {
  const t = {
    archived: ['This catalogue is no longer available', 'It may have been replaced by a newer one. Contact us and we will send you the latest.'],
    retired: ['This catalogue is no longer available', 'It may have been replaced by a newer one. Contact us and we will send you the latest.'],
    missing: ['Nothing is linked to this code', 'Please check the link, or have a look at all our catalogues.'],
  }[BOOT.status] || ['Something went wrong', 'Please try again in a moment.'];
  dropIntro();
  app.innerHTML = `<div class="ju-enter"><section class="ju-card gone"><div class="art">${icon('circle-alert')}</div><h1>${t[0]}</h1><p>${t[1]}</p>
    <p style="margin-top:18px"><a class="ju-btn primary" href="/">${icon('book-open')}See all catalogues</a></p></section>${othersHtml()}${contactHtml(SITE, BOOT.doc?.title, BOOT.doc?.code)}</div>`;
} else if (BOOT.status === 'waiting') {
  showWaiting();
} else {
  showDoc();
}

// ---------- a catalogue whose PDF is not uploaded yet ----------
function showWaiting() {
  dropIntro();
  let host = '';
  try { host = D.sourceUrl ? new URL(D.sourceUrl).hostname.replace(/^www\./, '') : ''; } catch {}
  // a link to an interactive guide (a website, not a PDF), like the colour-coating line or the borewell rig guides
  const portal = D.sourceUrl && !/\.pdf(\?|#|$)/i.test(D.sourceUrl);
  app.innerHTML = `
    <section class="v-hero">
      <div class="v-cover">${blankCover(D, 'big')}</div>
      <div class="v-text">
        <div class="ju-eyebrow">${D.brand ? `<span class="brand-pill">${esc(D.brand)}</span>` : ''}${D.category ? esc(D.category) : 'Catalogue'}</div>
        <h1>${esc(D.title)}</h1>
        <p class="sub">${D.note ? esc(D.note) : ''}</p>
        <div class="v-actions">
          ${D.sourceUrl ? `<a class="ju-btn accent" href="${esc(D.sourceUrl)}" target="_blank" rel="noopener" id="srcBtn">${icon('external-link')}${portal ? 'Open the interactive guide' : `Open the PDF (${esc(host)})`}</a>` : `<button class="ju-btn accent" type="button" data-ask data-code="${esc(D.code)}" data-title="${esc(D.title)}" data-message="Please send me a copy of this catalogue.">${icon('message-square-text')}Ask us for a copy</button>`}
          <button class="ju-btn" type="button" id="shareBtn">${icon('share-2')}Share</button>
          <button class="ju-btn" type="button" id="qrBtn">${icon('qr-code')}QR code</button>
        </div>
      </div>
    </section>
    ${mediaHtml()}
    ${othersHtml()}
    ${contactHtml(SITE, D.title, D.code)}`;
  wireCommon(D.title, linkOf(D.code));
  ui(() => $('#srcBtn').addEventListener('click', () => track(portal ? 'read' : 'download', D.code)));
  countVisit();
}

// ---------- the catalogue ----------
// "26 November 2026", written out by hand: asking the phone for an Indian-style date loads its whole language
// tables the first time (about a tenth of a second, longer on a slow phone), right while the page is opening
function longDate(iso) {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const d = new Date(iso);
  return isNaN(d) ? '' : `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function showDoc() {
  const updated = longDate(D.updatedAt);
  const ratio = D.coverW && D.coverH ? D.coverW / D.coverH : 210 / 297;
  const arrived = app.querySelector('.v-cover img'); // the cover the page came with (already on screen)
  // index.html asked for it by the catalogue's id (api.php?action=cover&s=t: the small cover, about a third of the
  // bytes, so on a slow line it is there seconds sooner). The page keeps that picture (no second download before the
  // page is there) and puts the sharp one in its place once the page has settled (below).
  const own = D.card ? D.card.src : D.cover;
  const early = arrived && arrived.dataset.cat === D.code && !(arrived.complete && !arrived.naturalWidth) ? arrived.getAttribute('src') : '';
  const cover = D.cover
    ? `<img src="${esc(early || own)}" alt="Cover of ${esc(D.title)}" width="${D.card ? D.card.w : D.coverW || 720}" height="${D.card ? D.card.h : D.coverH || 1018}" fetchpriority="high" style="view-transition-name:cover-${esc(D.code)}">`
    : blankCover(D, 'big');
  const dl = D.download || D.file + '?dl=1';
  app.innerHTML = `
    <section class="v-hero">
      <div class="v-cover"${D.previews && D.pages > 1 ? ` data-previews="${esc(D.previews)}" data-pages="${D.pages}"` : ''}>${cover}</div>
      <div class="v-text">
        <div class="ju-eyebrow">${D.brand ? `<span class="brand-pill">${esc(D.brand)}</span>` : ''}PDF${D.pages ? ' · ' + D.pages + (D.pages === 1 ? ' page' : ' pages') : ''} · ${fmtSize(D.size)}</div>
        <h1>${esc(D.title)}</h1>
        <p class="sub">${[D.note ? esc(D.note) : '', updated ? 'Updated ' + updated : ''].filter(Boolean).join(' · ')}</p>
        <div class="v-actions">
          <button class="ju-btn accent" type="button" id="readBtn">${icon('book-open')}Read now</button>
          <a class="ju-btn primary" href="${esc(dl)}" download="${esc(D.name)}" id="dlBtn">${icon('arrow-down-to-line')}Download</a>
          <button class="ju-btn" type="button" id="shareBtn">${icon('share-2')}Share</button>
          <button class="ju-btn icon-only" type="button" id="qrBtn" aria-label="QR code" title="QR code">${icon('qr-code')}</button>
        </div>
        <button class="ask-link" type="button" data-ask data-code="${esc(D.code)}" data-title="${esc(D.title)}">${icon('message-square-text')}Ask about price, stock or delivery${icon('chevron-right')}</button>
        <div class="member-line" id="memberLine" hidden></div>
      </div>
    </section>
    ${mediaHtml()}
    ${othersHtml()}
    ${contactHtml(SITE, D.title, D.code)}`;

  // keep that same picture rather than a new copy of it: no second decode, no flicker. It takes on this page's details
  // (if it ever fails, the page's own copy of the picture is asked for instead)
  const fresh = $('.v-cover img');
  if (arrived && fresh && arrived.getAttribute('src') === fresh.getAttribute('src')) {
    for (const a of [...fresh.attributes]) arrived.setAttribute(a.name, a.value);
    arrived.removeAttribute('onerror'); arrived.removeAttribute('data-cat');
    if (early && own) arrived.addEventListener('error', () => { arrived.src = own; }, { once: true });
    fresh.replaceWith(arrived);
  }
  dropIntro();
  // the sharp cover in place of the small one: at the first touch, scroll or key (on a phone that comes within moments).
  // Fetched and decoded first, then swapped in, so nothing flashes. (Not on a timer: speed tests such as Lighthouse
  // would count the swap as the page's "biggest paint" and report the page as seconds slower than it is.)
  const pic = $('.v-cover img');
  if (pic && own && pic.getAttribute('src') !== own) {
    const evs = ['pointerdown', 'touchstart', 'scroll', 'wheel', 'keydown'];
    const sharpen = () => {
      evs.forEach((t) => removeEventListener(t, sharpen, true));
      const big = new Image(); big.src = own;
      big.decode().then(() => { if (pic.isConnected) pic.src = own; }).catch(() => {});
    };
    evs.forEach((t) => addEventListener(t, sharpen, { capture: true, passive: true }));
  }
  // the grain effects and the QR maker (fx.js), once the page has settled: ready before the first tap that needs them
  idle(warmFx, 1600);
  // the first page of a visit (a scanned code too): the page's QR code forms over the cover, and its dots fly towards
  // you, glowing. Over the page, which is already there: nothing waits for it.
  if (M.firstArrival()) import('./launchfx.js').then((m) => m.burst($('.v-cover'), { link: linkOf(D.code) })).catch(() => {});

  // "Read now" (or the cover) opens the reader over the page
  const read = () => openReader();
  $('#readBtn').addEventListener('click', read);
  // get the PDF reader ready before it is needed: when a finger or the mouse comes near Read now, or (on a
  // fast phone, without data saver) once the page has settled. It is 474 KB, so it never delays the page itself.
  const warm = () => { pdfjs().catch(() => {}); };
  for (const t of ['pointerenter', 'pointerdown', 'focus']) $('#readBtn').addEventListener(t, warm, { once: true, passive: true });
  // (when idle it is only downloaded, not run, so it costs the phone nothing until Read now)
  if (!perf.lite && !(navigator.connection && navigator.connection.saveData)) idle(() => warmModule('/hub/vendor/pdfjs/pdf.min.js'), 3500);
  ui(() => $('.v-cover img').addEventListener('click', read));
  ui(() => depthSwitch({ inside: $('.v-cover') }));   // 3D: the switch under the cover (off until turned on)
  document.querySelectorAll('a[download]').forEach((a) => a.addEventListener('click', () => M.nudgeDown(a.querySelector('.i'))));
  wireDownload($('#dlBtn'));
  // start fetching the reader in the background, so it opens fast
  wireCommon(D.title, linkOf(D.code));
  if (G) ui(() => G.line($('#memberLine'), { pages: D.pages, code: D.code, title: D.title }));   // "Welcome back, Rakesh"
  // "Ask for price or stock" in our catalogue email opens the query window
  if (new URLSearchParams(location.search).has('ask')) setTimeout(() => querySheet({ code: D.code, title: D.title }), 900);

  countVisit();
  // the helper in the corner (it knows which catalogue this is), and a warm goodbye when someone is leaving
  configure({ catalogs: (BOOT.menu || []).map((m) => ({ ...m, thumb: m.thumb })), search: BOOT.search || '' });
  // (she walks in once the page has settled: her code is fetched then, so it never holds up the page appearing)
  idle(() => import('./assistant.js').then((m) => m.startHelper({ site: SITE, current: { code: D.code, title: D.title } })).catch(() => {}), 2500);
  ui(() => watchGoodbye({ onQuery: () => querySheet({ code: D.code, title: D.title }) }));
  if (START > 1) setTimeout(() => openReader(START), 700);   // (after the page has finished arriving)
  ui(() => watchLive(D.code));   // (where this visitor is; only the team sees it, in the Team Portal)
}

// one visit per catalogue per visit to the site (the team's own "Open page" adds ?preview=1 and is not counted)
function countVisit() {
  if (preview) return;
  ui(() => {
    const k = 'seen_' + D.code;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, '1');
    track('visit', D.code);
  });
}

// A download link: the first download on this device may ask who is downloading (always skippable), then the file
// comes; every download is counted. On the catalogue hub, a visitor who has not signed in yet signs in first (free,
// once), and the download starts by itself.
function wireDownload(a) {
  if (!a) return;
  const fire = () => {
    const t = document.createElement('a');
    t.href = a.href; t.download = a.getAttribute('download') || ''; t.hidden = true;
    document.body.appendChild(t); t.click(); t.remove();
  };
  a.addEventListener('click', (e) => {
    if (G && (!GI || locked())) {
      e.preventDefault();
      gateReady.then(() => (locked() ? G.ask({ from: a, onTop: !!a.closest('.reader-ov'), code: D.code, title: D.title, why: 'download', pages: D.pages }) : true))
        .then((ok) => { if (ok) { track('download', D.code); setTimeout(fire, 120); } });
      return;
    }
    if ((GI && GI.me) || !needsDetails()) { track('download', D.code); return; }   // (signed in: we know who it is)
    e.preventDefault();
    beforeDownload({ from: a, onTop: !!a.closest('.reader-ov') }, () => { track('download', D.code); fire(); });
  });
}

// the pages anyone may read before signing in: pictures of them (the cover, then pages 2-5 or the small page pictures)
function freePics(n) {
  const out = [];
  for (let i = 1; i <= n && (!D.pages || i <= D.pages); i++) {
    const u = i === 1 ? D.cover : (D.peek && D.peek[i - 2]) || (D.previews ? `${D.previews}${i}.webp` : '');
    if (!u) break;
    out.push(u);
  }
  return out;
}

// a small, light picture of a page (tools/php-hub/make-extras.mjs): shown at once, until the sharp page is drawn on top
const previewImg = (i) => (D && D.previews ? `<img class="pv" data-src="${esc(D.previews)}${i}.webp" alt="" decoding="async">` : '');   // (src set when it is near)

// ---------- the reader: a full-screen window over the page ----------
// The pages rise and settle with a soft spring (page 1 is the cover picture, so it shows at once), then the sharp
// pages are drawn as you scroll, straight onto their page: no effects while scrolling.
// Closes with the X, the Esc key or the phone's Back button.
let pdfDoc = null;            // the PDF stays loaded after the first open, so opening again is instant
let reader = null;
function openReader(startAt = 1) {
  if (reader) return;
  if (!GI) { gateReady.then(() => openReader(startAt)); return; }   // (the sign-in answer is a moment away)
  // not signed in yet (catalogue hub): the free pages, then a friendly "sign in to read the rest" in the same window
  const taste = locked();
  const pics = taste ? freePics(GI.free || 3) : [];
  // a short catalogue (no longer than the free pages) is all free to read: signing in is only for the download
  const whole = taste && D.pages > 0 && pics.length >= D.pages;
  const ratio = D.coverW && D.coverH ? D.coverW / D.coverH : 210 / 297;
  const dl = D.download || D.file + '?dl=1';
  const ov = document.createElement('div');
  ov.className = 'reader-ov' + (taste ? ' taste' : '');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', D.title);
  ov.innerHTML = `
    <div class="rbar ju-glass">
      <span class="pos" id="pos">${taste ? (whole ? (pics.length === 1 ? 'Page 1 of 1' : `Pages 1–${pics.length} of ${pics.length}`) : pics.length ? `Free preview · ${pics.length === 1 ? 'page 1' : `pages 1–${pics.length}`}` : 'Free preview') : D.pages ? `Page <span class="rollbox"><span class="n" id="posN">1</span></span> of ${D.pages}` : 'Opening…'}</span>
      <span class="sep"></span>
      <button class="ju-icon" type="button" id="zOut" aria-label="Smaller">${icon('zoom-out')}</button>
      <span class="zoom-val rollbox"><span class="n" id="zVal">100%</span></span>
      <button class="ju-icon" type="button" id="zIn" aria-label="Bigger">${icon('zoom-in')}</button>
      <span class="sep"></span>
      <a class="ju-icon" href="${esc(dl)}" download="${esc(D.name)}" aria-label="Download">${icon('download')}</a>
      <button class="ju-icon" type="button" id="rClose" aria-label="Close">${icon('x')}</button>
    </div>
    <div class="reader-scroll" id="rScroll"><div class="pages-scroll"><div class="pages" id="pages"></div></div></div>`;
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';

  // page placeholders straight away (page 1 shows the cover until it is drawn)
  const pagesEl = $('#pages', ov);
  const n0 = D.pages || 1;
  const fullHtml = () => {
    let html = '';
    for (let i = 1; i <= n0; i++) {
      html += `<div class="page" data-n="${i}" style="aspect-ratio:${ratio}">${i === 1 && D.cover ? `<img class="ph" src="${esc(D.cover)}" alt="">` : pics[i - 1] ? `<img class="pv" src="${esc(pics[i - 1])}" alt="">` : previewImg(i)}<span class="pno">${i}</span></div>`;
    }
    return html;
  };
  // the free pages (pictures, so the PDF itself is never needed), then the card that opens the rest
  const more = D.pages ? D.pages - pics.length : 0;
  const tasteHtml = () => pics.map((u, i) => `<div class="page" data-n="${i + 1}" style="aspect-ratio:${ratio}"><img class="${i ? 'pv' : 'ph'}" src="${esc(u)}" alt="Page ${i + 1}"${i ? ' loading="lazy"' : ''} decoding="async"><span class="pno">${i + 1}</span></div>`).join('') + (whole ? `
    <div class="taste-card">
      <div class="taste-art">${icon('arrow-down-to-line')}</div>
      <h3>That is all of it</h3>
      <p>Sign in once (it is free) to download it and get a copy in your email.</p>
      <button class="ju-btn accent" type="button" data-getdl>${icon('arrow-down-to-line')}Download</button>
      <p class="ju-small ju-muted">One tap with Google, or your email. No password to remember.</p>
    </div>` : `
    <div class="taste-card">
      <div class="taste-art">${icon('book-open')}</div>
      <h3>${startAt > 1 && startAt > pics.length ? `Page ${startAt} is one sign-in away` : more > 0 ? `${more} more ${more === 1 ? 'page' : 'pages'} inside` : 'There is more inside'}</h3>
      <p>Sign in once (it is free) to read ${D.pages ? `all ${D.pages} pages` : 'the whole catalogue'}, download it, and get a copy in your email.</p>
      <button class="ju-btn accent" type="button" data-unlock>${icon('book-open')}Read the rest</button>
      <p class="ju-small ju-muted">One tap with Google, or your email. No password to remember.</p>
    </div>`);
  pagesEl.innerHTML = taste ? tasteHtml() : fullHtml();

  // the phone's Back button closes the reader instead of leaving the page
  try { history.pushState({ reader: 1 }, '', location.href); } catch {}
  const onPop = () => close(true);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('popstate', onPop);
  document.addEventListener('keydown', onKey);
  $('#rClose', ov).addEventListener('click', (e) => { const b = e.currentTarget.getBoundingClientRect(); close(false, { x: b.left + b.width / 2, y: b.top + b.height / 2 }); });
  ov.querySelector('a[download]').addEventListener('click', (e) => M.nudgeDown(e.currentTarget.querySelector('.i')));
  wireDownload(ov.querySelector('a[download]'));
  track('read', D.code);

  let stopReader = () => {};
  function close(fromBack, at = null) {
    if (!reader) return;
    reader = null;
    window.removeEventListener('popstate', onPop);
    document.removeEventListener('keydown', onKey);
    if (!fromBack) { try { history.back(); } catch {} }
    // the page you were reading floats away as soft grains from where X was pressed (or the middle),
    // grains in its own colours, and the bar with it
    const mid = innerHeight / 2;
    const pageNow = [...ov.querySelectorAll('.page')].find((p) => { const b = p.getBoundingClientRect(); return b.top <= mid && b.bottom >= mid; }) || ov.querySelector('.page');
    const hole = at || { x: innerWidth / 2, y: innerHeight / 2 };
    if (pageNow) swallow(pageNow, { sample: pageNow.querySelector('canvas') || pageNow.querySelector('img'), cols: 56, at: hole });
    swallow(ov.querySelector('.rbar'), { cols: 24, at: hole });
    stopReader();
    M.play(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 560, easing: 'ease-in' }).then(() => {
      ov.querySelectorAll('canvas').forEach((c) => { c.width = c.height = 0; });
      ov.remove();
      document.body.style.overflow = '';
    });
  }
  const self = { close };
  reader = self;

  const zoomBits = (show) => ov.querySelectorAll('#zOut, #zIn, .zoom-val, .rbar .sep').forEach((el) => { el.hidden = !show; });
  // a PDF on another website (no permission to read it from here): the reader shows it in that viewer instead
  const showFrame = () => {
    $('#rScroll', ov).innerHTML = `<iframe class="reader-frame" src="${esc(D.frame)}" title="${esc(D.title)}"></iframe>`;
    $('#pos', ov).textContent = D.frameLabel || 'Viewer';
    zoomBits(false);
  };
  const run = () => startReader(pagesEl, $('#rScroll', ov), ov).then((stop) => { stopReader = stop || stopReader; }).catch((e) => {
    console.error(e);
    const pos = $('#pos', ov); if (pos) pos.textContent = 'Could not open the pages';
    if (e && e.signin && GI) GI.me = null;   // (their sign-in has run out on this device: Read now asks again)
    pagesEl.insertAdjacentHTML('beforebegin', `<p class="reader-note">${e && e.signin ? 'Please sign in again to read every page: close this and press <b>Read now</b>.' : 'The pages could not be shown here. Use <b>Download</b> to open the PDF.'}</p>`);
  });

  M.play($('.rbar', ov), [{ transform: 'translateY(-24px)' }, { transform: 'none' }], { duration: M.SPRING.gentle.duration, easing: M.SPRING.gentle.easing });
  // the pages rise and settle with a soft, squishy spring (page 1 is the cover picture, so it is there at once)
  M.play($('#rScroll', ov), [{ transform: 'translateY(34px) scale(.96, .92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: M.SPRING.gentle.duration, easing: M.SPRING.gentle.easing });

  if (taste) {
    zoomBits(false);
    const card = pagesEl.querySelector('.taste-card');
    if (startAt > 1 && startAt > pics.length) requestAnimationFrame(() => card.scrollIntoView({ block: 'center' }));
    else if (startAt > 1) requestAnimationFrame(() => pagesEl.children[startAt - 1].scrollIntoView({ block: 'start' }));
    // (the whole catalogue is already here: the button is the download, which asks for the sign-in)
    if (whole) { card.querySelector('[data-getdl]').addEventListener('click', () => ov.querySelector('a[download]').click()); return; }
    card.querySelector('[data-unlock]').addEventListener('click', async (e) => {
      const ok = await G.ask({ from: e.currentTarget, onTop: true, code: D.code, title: D.title, why: 'read', pages: D.pages });
      if (!ok || reader !== self) return;
      // signed in: the rest of the pages arrive in this same window, carrying on after the free ones
      ov.classList.remove('taste');
      if (D.frame) { showFrame(); return; }
      zoomBits(true);
      pagesEl.innerHTML = fullHtml();
      const next = pagesEl.children[Math.min(pagesEl.children.length, Math.max(startAt, pics.length + 1)) - 1];
      if (next && next !== pagesEl.firstElementChild) requestAnimationFrame(() => next.scrollIntoView({ block: 'start' }));
      run();
    });
    return;
  }
  if (D.frame) { showFrame(); return; }
  const target = startAt > 1 && pagesEl.children[startAt - 1];
  if (target) requestAnimationFrame(() => { target.scrollIntoView({ block: 'start' }); M.roll($('#posN', ov), startAt); });
  run();
}

// Opens the PDF reading only the pieces it needs. The first piece is fetched here, and its answer also tells the
// file's size, so the PDF library never starts downloading the whole file just to find out (on a phone that took
// about 7 seconds before page 1 could even begin). A piece that fails is asked for again, twice.
async function openPdf(L) {
  const CHUNK = 512 * 1024;
  const opts = { rangeChunkSize: CHUNK, disableAutoFetch: true, disableStream: true, ...PDF_OPTS };
  // (the team, signed in to their Team Portal in this tab, can open a locked upload too)
  const head = (range) => (TEAM ? { Range: range, 'X-Team-Token': TEAM } : { Range: range });
  const piece = async (a, b, tries = 3) => {
    for (let i = 0; i < tries; i++) {
      try { const r = await fetch(D.file, { headers: head(`bytes=${a}-${b}`) }); if (r.status === 206) return new Uint8Array(await r.arrayBuffer()); } catch {}
      await new Promise((ok) => setTimeout(ok, 600 * (i + 1)));
    }
    throw new Error('piece');
  };
  try {
    if (!L.PDFDataRangeTransport) throw new Error('old');
    const r = await fetch(D.file, { headers: head(`bytes=0-${CHUNK - 1}`) });
    if (r.status === 401) throw Object.assign(new Error('signin'), { signin: true });   // (locked: sign in first)
    const total = Number((/\/(\d+)\s*$/.exec(r.headers.get('content-range') || '') || [])[1]);
    if (r.status !== 206 || !total) {   // the server sent the whole file (it cannot send pieces): read it as it is
      if (r.status === 200) return await L.getDocument({ data: new Uint8Array(await r.arrayBuffer()), ...PDF_OPTS }).promise;
      throw new Error('no pieces');
    }
    const t = new L.PDFDataRangeTransport(total, new Uint8Array(await r.arrayBuffer()));
    t.requestDataRange = (begin, end) => { piece(begin, end - 1).then((buf) => t.onDataRange(begin, buf)).catch(() => {}); };
    return await L.getDocument({ range: t, ...opts }).promise;
  } catch (e) {
    if (e && e.signin) throw e;
    return L.getDocument({ url: D.file, ...opts }).promise;   // (the library's own way, as before)
  }
}

// ---------- drawing pages near the screen ----------
async function startReader(pagesEl, scroller, box) {
  const $$ = (q) => box.querySelector(q);
  const L = await pdfjs();
  // only the pieces of the PDF the pages on screen need (disableStream: no download of the whole file in the
  // background, which for a big catalogue crowded out the pieces for page 1 and used a phone's data)
  if (!pdfDoc) pdfDoc = await openPdf(L);
  const pdf = pdfDoc;
  if (!box.isConnected) return () => {};
  const n = pdf.numPages;
  // the server's page count can be missing for very old uploads: fix the placeholders
  const have = pagesEl.children.length;
  if (have !== n) {
    const ratio = pagesEl.firstElementChild?.style.aspectRatio || String(210 / 297);
    let extra = '';
    for (let i = have + 1; i <= n; i++) extra += `<div class="page" data-n="${i}" style="aspect-ratio:${ratio}">${previewImg(i)}<span class="pno">${i}</span></div>`;
    pagesEl.insertAdjacentHTML('beforeend', extra);
    while (pagesEl.children.length > n) pagesEl.lastElementChild.remove();
  }
  $$('#pos').innerHTML = `Page <span class="rollbox"><span class="n" id="posN">1</span></span> of ${n}`;

  const state = new Map(); // page number -> { canvas, width, task }
  const near = new Set();
  // a sharp page that arrives while you are looking at it fades in softly over its picture; pages drawn ahead of
  // time are simply there when you get to them
  const onScreen = (el) => { const b = el.getBoundingClientRect(), s = scroller.getBoundingClientRect(); return b.bottom > s.top && b.top < s.bottom; };
  let busy = false;
  // sharper than the screen for crisp text; on slower phones just sharp enough (half the memory per page)
  const quality = () => (perf.lite ? Math.min(2, (window.devicePixelRatio || 1) * 1.1) : Math.min(3, (window.devicePixelRatio || 1) * 1.35));

  async function draw(el) {
    const num = Number(el.dataset.n);
    const w = el.clientWidth;
    const st = state.get(num);
    if (st && Math.abs(st.width - w) < 2) return;
    const page = await pdf.getPage(num);
    const base = page.getViewport({ scale: 1 });
    el.style.aspectRatio = `${base.width} / ${base.height}`;
    const vp = page.getViewport({ scale: (el.clientWidth * quality()) / base.width });
    const cv = document.createElement('canvas');
    cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    const g = cv.getContext('2d', { alpha: false });
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    const task = page.render({ canvasContext: g, canvas: cv, viewport: vp, background: '#ffffff' });
    state.set(num, { canvas: null, width: w, task });
    try { await task.promise; } catch { state.delete(num); return; }
    if (!near.has(num)) { cv.width = cv.height = 0; state.delete(num); return; }
    const old = el.querySelector('canvas');
    el.insertBefore(cv, el.querySelector('.pno'));
    if (old) { old.width = old.height = 0; old.remove(); }   // (drawn again sharper: swapped straight over)
    const shown = !old && onScreen(el) ? M.play(cv, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }) : null;
    const ph = el.querySelector('img.ph'); if (ph) { if (shown) shown.then(() => ph.remove()); else ph.remove(); }
    state.set(num, { canvas: cv, width: w, task: null });
    page.cleanup();
  }

  async function pump() {
    if (busy) return;
    if (flinging()) { clearTimeout(pump.wait); pump.wait = setTimeout(pump, 140); return; }
    // the small pictures of the pages around here come first (they are tiny, so they show almost at once)
    for (const num of near) { const pv = pagesEl.children[num - 1]?.querySelector('img.pv'); if (pv && !pv.getAttribute('src')) pv.src = pv.dataset.src; }
    busy = true;
    try {
      // nearest pages to the middle of the screen first
      const mid = scroller.clientHeight / 2 + scroller.getBoundingClientRect().top;
      const order = [...near].map((num) => pagesEl.children[num - 1]).filter(Boolean)
        .map((el) => ({ el, d: Math.abs(el.getBoundingClientRect().top + el.clientHeight / 2 - mid) })).sort((a, b) => a.d - b.d);
      for (const { el } of order) {
        if (!near.has(Number(el.dataset.n))) continue;
        await draw(el);
      }
    } finally { busy = false; }
    // something new came near while we were drawing
    const todo = [...near].some((num) => { const s = state.get(num); return !s || Math.abs(s.width - pagesEl.children[num - 1].clientWidth) >= 2; });
    if (todo) setTimeout(pump, 0);
  }

  // how fast the pages are moving: over about 1.5 screens a second counts as a fling
  let lastTop = 0, lastT = 0, speed = 0;
  scroller.addEventListener('scroll', () => {
    const now = performance.now(), dt = Math.max(1, now - lastT);
    speed = Math.abs(scroller.scrollTop - lastTop) / dt;
    lastTop = scroller.scrollTop; lastT = now;
  }, { passive: true });
  const flinging = () => performance.now() - lastT < 120 && speed > (scroller.clientHeight * 1.5) / 1000;

  // tap "Page 12 of 372" to go straight to any page (or to the first or the last)
  const posEl = $$('#pos');
  posEl.setAttribute('role', 'button'); posEl.tabIndex = 0; posEl.title = 'Go to a page';
  const goTo = (v) => { v = Math.max(1, Math.min(n, v)); pagesEl.children[v - 1].scrollIntoView({ block: 'start' }); };
  const ask = () => {
    if (posEl.querySelector('input')) return;
    const cur = Number(($$('#posN') || {}).textContent) || 1;
    posEl.innerHTML = `<button type="button" class="go-end" data-go="1" title="First page">1</button><input type="number" min="1" max="${n}" value="${cur}" inputmode="numeric" aria-label="Go to page"><button type="button" class="go-end" data-go="${n}" title="Last page">${n}</button>`;
    const inp = posEl.querySelector('input');
    let done = false;
    const finish = (v) => {
      if (done) return; done = true;
      posEl.innerHTML = `Page <span class="rollbox"><span class="n" id="posN">${cur}</span></span> of ${n}`;
      if (v) { goTo(v); M.roll($$('#posN'), v); }
    };
    inp.focus(); inp.select();
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(parseInt(inp.value, 10) || cur); if (e.key === 'Escape') { e.stopPropagation(); finish(0); } });
    inp.addEventListener('blur', () => setTimeout(() => { const v = parseInt(inp.value, 10); finish(v && v !== cur ? v : 0); }, 150));
    posEl.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); finish(Number(b.dataset.go)); }));
  };
  posEl.addEventListener('click', (e) => { if (!e.target.closest('input, [data-go]')) ask(); });
  posEl.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('input')) { e.preventDefault(); ask(); } });

  function release(num) {
    const s = state.get(num); const el = pagesEl.children[num - 1];
    const pv = el?.querySelector('img.pv'); if (pv && !pv.complete) pv.removeAttribute('src');   // (passed by: not needed any more)
    if (s?.task) { try { s.task.cancel(); } catch {} }
    const cv = el?.querySelector('canvas'); if (cv) { cv.width = cv.height = 0; cv.remove(); }
    state.delete(num);
  }

  // pages within about two screens are drawn; pages far away let go of their memory
  const nearObs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const num = Number(e.target.dataset.n);
      if (e.isIntersecting) near.add(num); else { near.delete(num); release(num); }
    }
    pump();
  }, { root: scroller, rootMargin: perf.lite ? '110% 0px 110% 0px' : '200% 0px 200% 0px' });
  // which page is in the middle of the screen
  const posObs = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) M.roll($$('#posN'), e.target.dataset.n);
  }, { root: scroller, rootMargin: '-45% 0px -45% 0px' });
  for (const el of pagesEl.children) { nearObs.observe(el); posObs.observe(el); }

  // zoom: wider pages (sideways scroll), redrawn sharp
  const steps = [1, 1.25, 1.5, 2, 2.5];
  let z = 0;
  const setZoom = (k) => {
    z = Math.max(0, Math.min(steps.length - 1, k));
    pagesEl.style.setProperty('--zoom', steps[z]);
    $$('#zOut').disabled = z === 0; $$('#zIn').disabled = z === steps.length - 1;
    M.roll($$('#zVal'), Math.round(steps[z] * 100) + '%');
    clearTimeout(setZoom.t); setZoom.t = setTimeout(pump, 120);
  };
  $$('#zIn').addEventListener('click', () => setZoom(z + 1));
  $$('#zOut').addEventListener('click', () => setZoom(z - 1));
  setZoom(0);
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(pump, 200); };
  window.addEventListener('resize', onResize, { passive: true });
  // closing the reader lets go of everything it drew
  return () => {
    nearObs.disconnect(); posObs.disconnect();
    window.removeEventListener('resize', onResize);
    for (const num of [...state.keys()]) release(num);
    near.clear();
  };
}

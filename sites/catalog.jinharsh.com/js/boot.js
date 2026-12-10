// catalog.jinharsh.com: the Jinharsh Catalogues pages on Mitul's PHP hub. His api.php keeps the list of catalogues
// (and the visits, queries and team uploads); this file turns his list into what the pages expect, then starts the
// front page, or a catalogue's own page for /?cat=<id>. Built by tools/php-hub/build.mjs in the Jinharsh Catalogues
// app (github.com/adi6499/PDFUPLOADER) - change it there, not here.
const SITE = {"company":{"name":"Jinharsh Industrial Solutions Private Limited","short":"Jinharsh","tagline":"Your complete industrial solutions provider"},"contact":{"phones":[{"label":"Office","display":"022-409 000 00","dial":"+912240900000"},{"label":"Mobile","display":"+91 80001 04000","dial":"+918000104000"}],"whatsapp":"912240900000","email":"crm@jinharsh.com","website":"https://www.jinharsh.com","address":"76/78 Nagdevi Street, Ground Floor, Mumbai 400003"},"links":[{"label":"Technical Wiki","href":"https://catalog.jinharsh.co.in/index.php/Product_Range"}],"nav":{"query":true,"studio":true,"links":[{"label":"Team Portal","href":"/hub/team.html","admin":true},{"label":"Technical Wiki","href":"https://catalog.jinharsh.co.in/index.php/Product_Range","external":true},{"label":"jinharsh.com","href":"https://www.jinharsh.com","external":true}]}};

// details a visitor typed on the old hub page are kept, so they are not asked again
try {
  if (!localStorage.getItem('jd_visitor')) {
    const o = JSON.parse(localStorage.getItem('jh_visitor') || 'null');
    if (o && (o.name || o.email || o.phone)) localStorage.setItem('jd_visitor', JSON.stringify({ name: o.name || '', company: o.company || '', email: o.email || '', phone: o.phone || '' }));
  }
} catch {}

async function getList() {
  try { const l = await window.CATALOGS_REQ; if (Array.isArray(l)) return l; } catch {}
  try { const l = await (await fetch('/hub/api.php?action=catalogs')).json(); if (Array.isArray(l)) return l; } catch {}
  try { const l = await (await fetch('/hub/catalogs.json')).json(); if (Array.isArray(l)) return l; } catch {}
  return [];
}
// (index.html asked for it with the list, before this script arrived: not one after the other)
const getCovers = async () => {
  try { const m = await window.COVERS_REQ; if (m && typeof m === 'object') return m; } catch {}
  return fetch('/hub/covers/covers.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
};

// "2.4 MB" (what the team upload stores) -> bytes
const bytesOf = (s) => { const m = /([\d.]+)\s*(KB|MB|GB)/i.exec(String(s || '')); return m ? Math.round(+m[1] * { KB: 1024, MB: 1048576, GB: 1073741824 }[m[2].toUpperCase()]) : null; };

function toDoc(c, covers) {
  const url = String(c.pdfUrl || '');
  const pdf = /\.pdf(\?|#|$)/i.test(url);
  const own = pdf && /^\/(?!\/)/.test(url);
  const abs = /^https?:/i.test(url) ? url : location.origin + url;
  const m = covers[c.id] || {};
  // a card picture the hub made for it (covers.json "card": [width, height]): the front of a two-page spread, a better
  // page, or a clean cover with a picture from the catalogue, when page 1 is a table or a list. The cards and the
  // catalogue's own page show it; the reader still starts on the real page 1.
  const card = Array.isArray(m.card) && +m.card[0] > 0 && +m.card[1] > 0
    ? { src: `/hub/covers/${c.id}-card.webp`, thumb: `/hub/covers/${c.id}-card-t.webp`, w: +m.card[0], h: +m.card[1] } : null;
  // a team upload's own cover picture (page 1, made when it was uploaded), when the hub has none made for it
  const up = !m.w && /^\/(?!\/)/.test(String(c.cover || '')) && +c.coverW > 0 && +c.coverH > 0
    ? { cover: c.cover, thumb: /^\/(?!\/)/.test(String(c.thumb || '')) ? c.thumb : c.cover, w: +c.coverW, h: +c.coverH } : null;
  // a PDF from another website that has a copy here (tools/php-hub/make-mirror.mjs) opens in the hub's own reader
  const here = own ? url : m.file || '';
  return {
    code: c.id, title: c.title, brand: c.brand || '', note: c.description || '',
    category: [...new Set([c.category, c.badge].filter(Boolean))].join(' · '),
    status: 'live', media: [],
    // a link to an interactive portal (not a PDF) is shown like our "on the maker's website" catalogues
    waiting: !pdf, sourceUrl: pdf ? '' : url,
    cover: m.w ? `/hub/covers/${c.id}.webp` : up ? up.cover : null, thumb: m.w ? `/hub/covers/${c.id}-t.webp` : up ? up.thumb : null,
    coverW: m.w || (up && up.w) || null, coverH: m.h || (up && up.h) || null, card,
    pages: m.pages || (+c.pageCount > 0 ? +c.pageCount : null), size: m.size || bytesOf(c.pages),
    // pictures of pages 2-5 (tools/php-hub/make-extras.mjs, or made by the Team Portal for its uploads), for Quick
    // look, the cards' turning pages, and the free pages visitors read before they sign in
    peek: pdf && m.peek ? Array.from({ length: m.peek }, (_, i) => `/hub/covers/${c.id}-p${i + 2}.webp`)
      : pdf && Array.isArray(c.peek) ? c.peek.map(String).filter((u) => /^\/(?!\/)/.test(u)).slice(0, 4) : [],
    // a small picture of every page, for the reader to show at once (make-extras.mjs)
    previews: pdf && m.prev ? `/hub/previews/${c.id}/` : '',
    // (a locked team upload, while visitors sign in to read, comes from api.php?action=pdf: &dl=1 saves it as a file)
    file: pdf ? here || url : '', download: pdf ? (here || url).replace(/([?&]action=pdf)&/, '$1&dl=1&') : '', name: `${c.id}.pdf`,
    // a PDF on another website with no copy here cannot be read from here: Google's viewer shows it (as the hub did)
    frame: pdf && !here ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(abs)}` : '', frameLabel: 'Google viewer',
    updatedAt: c.uploaded_at ? String(c.uploaded_at).replace(' ', 'T') + '+05:30' : '',
  };
}

// the page's frame (top bar etc.) for the front page or for a catalogue (index.html already put one in)
function useShell(kind) {
  if (document.body.dataset.shell === kind) return;
  [...document.body.children].forEach((el) => { if (el.tagName !== 'TEMPLATE' && el.tagName !== 'SCRIPT') el.remove(); });
  document.body.className = kind === 'view' ? 'viewer' : 'viewer hub';
  document.body.dataset.shell = kind;
  document.body.insertBefore(document.getElementById('t-' + kind).content.cloneNode(true), document.body.querySelector('script'));
}

// catalogues taken off because the same catalogue was uploaded again: an old link opens the one that stayed
const MOVED = { 'groz-lighting': 'groz-led-worklights-catalogue-gl-10-s', 'rexnord-omega-viva': 'rexnord-omega-elastomeric-couplings-catalogue-metric' };
const asked = new URLSearchParams(location.search).get('cat');
const want = MOVED[asked] || asked;
if (want !== asked) { const u = new URL(location.href); u.searchParams.set('cat', want); history.replaceState(history.state, '', u); }
const [list, covers] = await Promise.all([getList(), getCovers()]);
const docs = list.filter((c) => c && c.id && c.title).map((c) => toDoc(c, covers));
window.__HUB_CATS = Object.fromEntries(docs.map((d) => [d.code, { title: d.title, brand: d.brand }]));
const doc = want ? docs.find((d) => d.code === want) : null;

let boot;
if (doc) {
  useShell('view');
  const others = docs.filter((d) => !d.waiting && d.code !== doc.code && d.cover).slice(0, 24);
  const menu = docs.map((d) => ({ code: d.code, title: d.title, brand: d.brand, category: d.category, thumb: d.thumb || d.cover, waiting: !!d.waiting, link: !!d.waiting && !!d.sourceUrl }));
  boot = { status: doc.waiting ? 'waiting' : 'live', doc, countsScans: false, others, menu, site: SITE, publicUrl: location.origin, printable: true,
    search: '/hub/search/index.json' };
  document.title = `${doc.title} · ${SITE.company?.short || 'Jinharsh'}`;
} else {
  // the front page (an unknown /?cat= link lands here too, as on the old hub)
  useShell('hub');
  // the hub's own order is kept (the page sorts newest first, so each gets a stand-in date in that order)
  const t0 = Date.UTC(2020, 0, 1);
  boot = { catalogs: docs.map((d, i) => ({ ...d, updatedAt: new Date(t0 - i * 60000).toISOString() })), publicUrl: location.origin, site: SITE, printable: true,
    search: '/hub/search/index.json' };   // the text of every page (make-extras.mjs), for searching inside them
}
const s = document.createElement('script');
s.type = 'application/json'; s.id = 'boot';
s.textContent = JSON.stringify(boot).replace(/</g, '\\u003c');
document.body.appendChild(s);
// (written out in full, so build/bundle.mjs can follow it into the joined copy in dist/)
await (doc ? import('./view.js') : import('./hub.js'));

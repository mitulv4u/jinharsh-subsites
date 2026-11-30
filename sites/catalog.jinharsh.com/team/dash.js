// The Dashboard tab of the Team Portal: how the catalogue site is doing over the days you pick, next to the same number
// of days just before; what stands out, in plain words; and charts you can click to look at only one catalogue, brand,
// city, source or kind of device. The numbers come from api.php action=dashboard (columns of small numbers, read line
// by line on the server); all the counting happens here in the browser, so every click answers at once.
import { icon as kitIcon } from '/hub/vendor/icons.js?v=3';
import * as M from '/hub/js/motion.js';

// four Lucide icons (ISC licence) that the site's own icon set does not have
const EXTRA = {
  'trending-up': '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  'trending-down': '<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
};
const icon = (n) => (EXTRA[n]
  ? `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA[n]}</svg>`
  : kitIcon(n));

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ui = (fn) => { try { fn(); } catch { /* cosmetic */ } };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const share = (a, b) => (b ? (a / b) * 100 : 0);
const pctTxt = (p) => (p === 0 || p >= 10 ? String(Math.round(p)) : p.toFixed(1)) + '%';
const hourWord = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;
const dayN = (d) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), 12) / 864e5);
const dstr = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const short = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const longDate = (d) => `${short(d)} ${d.slice(0, 4)}`;
const istToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const hours = (mins) => (mins < 60 ? `${Math.max(1, Math.round(mins))} min` : mins < 48 * 60 ? `${Math.round(mins / 6) / 10} h`.replace('.0 h', ' h') : `${Math.round(mins / 1440)} days`);

// where people came from, in words (visitor.js: a tag in the link, the site that sent them, or none)
const SOURCE_WORDS = { 'qr-direct': 'QR code or link', 'QR or direct': 'QR code or link', direct: 'Typed the address',
  whatsapp: 'WhatsApp', google: 'Google', linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', bing: 'Bing' };
const srcWord = (s) => SOURCE_WORDS[s] || s;
const DEVICE_WORDS = { Mobile: 'Phone', Desktop: 'Computer' };
const devWord = (d) => DEVICE_WORDS[d] || d;

const RANGES = [['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['all', 'All time'], ['ex', 'Exhibition'], ['custom', 'Pick days']];
const METRICS = [['people', 'People'], ['opened', 'Opened'], ['read', 'Read'], ['downloaded', 'Downloads'], ['queries', 'Queries']];
const METRIC_WORDS = { people: 'people', opened: 'catalogues opened', read: 'catalogues read', downloaded: 'downloads', queries: 'queries' };
const NONE = {};

let CTX = null;            // what team.js lends: api, token(), signOut(), toast(), config(), showQueries()
let ROOT = null;           // #tab-dashboard
let RAW = null;            // the server's last answer
let P = null;              // worked out from RAW once per answer (windows, buckets, look-ups)
let ST = null;             // the counts for what is chosen now
let shownAt = 0, refreshTimer = 0, loading = false, visible = false, drawn = false, lastLine = null, TIP = null;
const R = { key: '30', from: '', to: '' };
// clicking a bar looks at only that one; kept by name (the numbers behind them change with every answer)
const FIL = { cat: '', brand: '', place: '', src: '', dev: '' };
let METRIC = 'people';
let SORT = { k: 'people', dir: -1 };
const MORE = { cats: false, places: false, sources: false };
const OPEN = {};           // the "Show the numbers" tables that are open

try { Object.assign(R, JSON.parse(localStorage.getItem('tp_db_range') || '{}')); } catch {}
if (!RANGES.some(([k]) => k === R.key)) R.key = '30';
const saveRange = () => { try { localStorage.setItem('tp_db_range', JSON.stringify(R)); } catch {} };

// ---------- the frame (built once) ----------
export function initDashboard(ctx, root) {
  CTX = ctx; ROOT = root;
  root.innerHTML = `
    <div class="db-bar">
      <div class="ju-seg db-range" id="dbRange" role="group" aria-label="Which days"></div>
      <div class="db-custom" id="dbCustom" hidden>
        <label><span>From</span><input class="ju-inp" type="date" id="dbFrom"></label>
        <label><span>To</span><input class="ju-inp" type="date" id="dbTo"></label>
      </div>
      <button class="ju-btn sm db-csv" type="button" id="dbCsv" aria-label="Download report" title="Download report: a file for Excel with the numbers shown here">${icon('file-down')}<span>Download report</span></button>
    </div>
    <p class="db-sub ju-small ju-muted" id="dbSub" aria-live="polite"></p>
    <div class="db-active" id="dbActive" hidden></div>
    <div class="db-body" id="dbBody"><div class="ju-card db-wait"><span class="db-spin" aria-hidden="true"></span>Counting…</div></div>`;
  // (the readout lives on the page itself: a moving tab would carry a fixed box along with it)
  TIP = document.createElement('div');
  TIP.className = 'db-tip'; TIP.setAttribute('role', 'tooltip'); TIP.hidden = true;
  document.body.appendChild(TIP);
  paintRange();
  $('#dbRange', root).addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    M.bump(b, 1.05);
    R.key = b.dataset.r;
    if (R.key === 'custom' && !R.from) { const t = today(); R.from = dstr(dayN(t) - 29); R.to = t; }
    saveRange(); paintRange(); load(true);
  });
  for (const id of ['dbFrom', 'dbTo']) {
    $('#' + id, root).addEventListener('change', () => {
      const f = $('#dbFrom', root).value, t = $('#dbTo', root).value;
      if (!f || !t) return;
      R.from = f <= t ? f : t; R.to = f <= t ? t : f;
      saveRange(); paintRange(); load(true);
    });
  }
  $('#dbCsv', root).addEventListener('click', report);
  $('#dbActive', root).addEventListener('click', (e) => {
    const x = e.target.closest('[data-unfil]'); if (!x) return;
    if (x.dataset.unfil === '*') for (const k in FIL) FIL[k] = ''; else FIL[x.dataset.unfil] = '';
    redraw(true);
  });
  // every chart: a click on a bar or row looks at only that one (again: everything)
  $('#dbBody', root).addEventListener('click', (e) => {
    if (e.target.closest('[data-drill]')) return;   // (team.js opens the list of everyone)
    const f = e.target.closest('[data-fil]');
    if (f) {
      const k = f.dataset.fil, v = f.dataset.v;
      FIL[k] = FIL[k] === v ? '' : v;
      if (k === 'cat' && FIL.cat) FIL.brand = '';
      if (k === 'brand' && FIL.brand) FIL.cat = '';
      M.bump(f, 1.02);
      redraw(true);
      return;
    }
    const m = e.target.closest('[data-metric]');
    if (m) { METRIC = m.dataset.metric; M.bump(m, 1.05); paintTrend(true); return; }
    const s = e.target.closest('[data-sort]');
    if (s) { const k = s.dataset.sort; SORT = { k, dir: SORT.k === k ? -SORT.dir : (k === 'title' ? 1 : -1) }; paintCats(); return; }
    const more = e.target.closest('[data-more]');
    if (more) { MORE[more.dataset.more] = !MORE[more.dataset.more]; ({ cats: paintCats, places: paintPlaces, sources: paintSources })[more.dataset.more](); return; }
    const t = e.target.closest('[data-tbl]');
    if (t) { OPEN[t.dataset.tbl] = !OPEN[t.dataset.tbl]; const box = t.nextElementSibling; box.hidden = !OPEN[t.dataset.tbl]; t.setAttribute('aria-expanded', OPEN[t.dataset.tbl]); t.lastChild.textContent = OPEN[t.dataset.tbl] ? 'Hide the numbers' : 'Show the numbers'; return; }
    if (e.target.closest('[data-waiting]')) CTX.showQueries();
  });
  // the chart readout follows the pointer (and the keyboard on the day-by-day chart)
  ROOT.addEventListener('pointerleave', hideTip);
  let rt = 0, lastW = 0;
  ui(() => new ResizeObserver(() => {
    clearTimeout(rt);
    rt = setTimeout(() => { const w = ROOT.clientWidth; if (w && w !== lastW) { lastW = w; if (visible && lastLine) drawLine(); } }, 120);   // (only when it gets wider or narrower)
  }).observe(ROOT));
}

// the tab is shown / hidden by team.js
export function showDashboard() {
  visible = true;
  if (!RAW || Date.now() - shownAt > 60000) load(!RAW); else if (!drawn) redraw(true);
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => { if (visible && !document.hidden && CTX.token()) load(false); }, 60000);   // fresh numbers every minute
}
export function hideDashboard() { visible = false; clearInterval(refreshTimer); hideTip(); }

const today = () => (RAW && RAW.today) || istToday();
function rangeDates() {
  const t = today(), c = CTX.config() || {};
  if (R.key === 'today') return { from: t, to: t };
  if (/^\d+$/.test(R.key)) return { from: dstr(dayN(t) - (+R.key - 1)), to: t };
  if (R.key === 'all') return { from: 'all', to: t };
  if (R.key === 'ex' && c.start_date && c.end_date) return { from: c.start_date, to: c.end_date < t ? c.end_date : t };
  if (R.key === 'custom' && R.from && R.to) return { from: R.from, to: R.to };
  return { from: dstr(dayN(t) - 29), to: t };
}
function paintRange() {
  const c = CTX.config() || {};
  const list = RANGES.filter(([k]) => k !== 'ex' || (c.start_date && c.end_date));
  if (R.key === 'ex' && !list.some(([k]) => k === 'ex')) R.key = '30';
  $('#dbRange', ROOT).innerHTML = list.map(([k, w]) => `<button type="button" data-r="${k}" class="${R.key === k ? 'on' : ''}" aria-pressed="${R.key === k}">${w}</button>`).join('');
  const cu = $('#dbCustom', ROOT);
  cu.hidden = R.key !== 'custom';
  if (R.key === 'custom') { $('#dbFrom', ROOT).value = R.from; $('#dbTo', ROOT).value = R.to; $('#dbFrom', ROOT).max = $('#dbTo', ROOT).max = today(); }
}

// ---------- fetching ----------
async function load(animate) {
  if (loading || !CTX.token()) return;
  loading = true;
  ROOT.classList.add('db-busy');   // (the old picture stays, faded, until the new numbers are in)
  const { from, to } = rangeDates();
  let r = null;
  try {
    r = await fetch(`${CTX.api}?action=dashboard&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { headers: { 'X-Team-Token': CTX.token() }, cache: 'no-store' });
  } catch { /* no connection */ }
  loading = false;
  ROOT.classList.remove('db-busy');
  if (r && r.status === 401) { CTX.signOut('Your sign-in has ended. Please sign in again.'); return; }
  const j = r ? await r.json().catch(() => null) : null;
  if (!j || !j.ok || !j.ev) {
    if (RAW) { if (animate) CTX.toast('Could not load the numbers. Please try again.'); return; }
    const old = j && /unknown action/i.test(j.error || '');
    $('#dbBody', ROOT).innerHTML = `<div class="ju-card db-wait">${icon('circle-alert')}${old ? 'The Dashboard needs the server part that comes with it. It will work once that update is live.' : 'Could not load the numbers.'}
      <button class="ju-btn sm" type="button" id="dbRetry">${icon('refresh-cw')}Try again</button></div>`;
    $('#dbRetry', ROOT).addEventListener('click', () => load(true));
    return;
  }
  RAW = j; shownAt = Date.now();
  prepare();
  if (visible) redraw(animate); else drawn = false;
}

// ---------- working it out ----------
// windows: the days chosen ("cur") and as many days just before ("prev"); m = minutes since the first day sent
function prepare() {
  const D = RAW, days = D.days;
  const curStart = D.all ? 0 : days, curEnd = curStart + days - 1;
  const unit = days === 1 ? 'hour' : days <= 92 ? 'day' : 'week';
  const nb = unit === 'hour' ? 24 : unit === 'day' ? days : Math.ceil(days / 7);
  // how much of the chosen days has happened (today stops at this hour)
  const curLen = unit === 'hour' && D.to === D.today ? Math.min(24, Math.floor(D.now / 60) + 1) : nb;
  const baseN = dayN(D.base);
  const dev = new Int32Array(D.first.length).fill(-1);   // each person's latest device
  for (let i = 0; i < D.ev.m.length; i++) if (D.ev.d[i] >= 0) dev[D.ev.p[i]] = D.ev.d[i];
  const key = (list, f) => Object.fromEntries(list.map((x, i) => [f(x), i]));
  P = { curStart, curEnd, unit, nb, curLen, baseN, dev,
    catIx: key(D.cats, (c) => c[0]), placeIx: key(D.places, (g) => `${g[0]}|${g[2]}`), srcIx: key(D.sources, (s) => s), devIx: key(D.devices, (d) => d) };
}
const brandOf = (c) => (c >= 0 ? RAW.cats[c][2] || 'No brand' : '');
const catName = (c) => (RAW.cats[c] && (RAW.cats[c][1] || RAW.cats[c][0])) || '';
const placeName = (g) => (RAW.places[g] ? RAW.places[g][0] : '');

function win(m) {   // 1 = the days chosen, 2 = the days before, 0 = neither
  const d = Math.floor(m / 1440);
  if (d >= P.curStart && d <= P.curEnd) return 1;
  return !RAW.all && d < P.curStart && d >= 0 ? 2 : 0;
}
function bucketOf(m, w) {
  const d = Math.floor(m / 1440) - (w === 1 ? P.curStart : 0);
  return P.unit === 'hour' ? Math.floor((m % 1440) / 60) : P.unit === 'day' ? d : Math.floor(d / 7);
}
// does action i (or query j) pass the chosen filters? skip = the filter being drawn (its own chart shows every choice)
function filters(skip) {
  const f = {
    cat: !skip.cat && FIL.cat ? P.catIx[FIL.cat] ?? -2 : -1,
    brand: !skip.cat && FIL.brand ? FIL.brand : '',
    place: !skip.place && FIL.place ? P.placeIx[FIL.place] ?? -2 : -1,
    src: !skip.src && FIL.src ? P.srcIx[FIL.src] ?? -2 : -1,
    dev: !skip.dev && FIL.dev ? P.devIx[FIL.dev] ?? -2 : -1,
  };
  const ev = (i) => {
    const E = RAW.ev;
    if (f.cat !== -1 && E.c[i] !== f.cat) return false;
    if (f.brand && (E.c[i] < 0 || brandOf(E.c[i]) !== f.brand)) return false;
    if (f.place !== -1 && E.g[i] !== f.place) return false;
    if (f.src !== -1 && E.s[i] !== f.src) return false;
    if (f.dev !== -1 && E.d[i] !== f.dev) return false;
    return true;
  };
  const q = (j) => {
    const Q = RAW.q;
    if (f.cat !== -1 && Q.c[j] !== f.cat) return false;
    if (f.brand && (Q.c[j] < 0 || brandOf(Q.c[j]) !== f.brand)) return false;
    if (f.place !== -1 && Q.g[j] !== f.place) return false;
    if (f.src !== -1 && Q.s[j] !== f.src) return false;
    if (f.dev !== -1 && P.dev[Q.p[j]] !== f.dev) return false;
    return true;
  };
  return { ev, q };
}

function crunch() {
  const D = RAW, E = D.ev, Q = D.q, nb = P.nb, c = CTX.config() || {};
  const period = () => ({ people: new Set(), k: [0, 0, 0, 0, 0, 0], q: 0, askers: new Set(),
    s: { people: Array.from({ length: nb }, () => new Set()), opened: new Array(nb).fill(0), read: new Array(nb).fill(0), downloaded: new Array(nb).fill(0), queries: new Array(nb).fill(0) } });
  const cur = period(), prev = period();
  const funnel = { opened: new Set(), read: new Set(), downloaded: new Set() };
  const heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const phase = { pre: { people: new Set(), q: 0 }, during: { people: new Set(), q: 0 }, post: { people: new Set(), q: 0 } };
  const status = [0, 0, 0], waits = [], team = new Map();
  const dateOf = [];
  const dayStr = (d) => dateOf[d] || (dateOf[d] = dstr(P.baseN + d));
  const phaseOf = (d) => { const s = dayStr(d); return s < c.start_date ? 'pre' : s > c.end_date ? 'post' : 'during'; };
  const hasEx = !!(c.start_date && c.end_date);
  const cell = (m) => { const d = Math.floor(m / 1440), dow = (P.baseN + d + 4) % 7; heat[(dow + 6) % 7][Math.floor((m % 1440) / 60)]++; };
  const all = filters(NONE);
  for (let i = 0; i < E.m.length; i++) {
    const w = win(E.m[i]); if (!w || !all.ev(i)) continue;
    const T = w === 1 ? cur : prev, p = E.p[i], k = E.k[i], b = bucketOf(E.m[i], w);
    T.people.add(p); T.k[k]++;
    if (b >= 0 && b < nb) { T.s.people[b].add(p); if (k === 1) T.s.opened[b]++; else if (k === 2) T.s.read[b]++; else if (k === 3) T.s.downloaded[b]++; }
    if (w !== 1) continue;
    if (k >= 1) funnel.opened.add(p);
    if (k === 2) funnel.read.add(p);
    if (k === 3) funnel.downloaded.add(p);
    cell(E.m[i]);
    if (hasEx) phase[phaseOf(Math.floor(E.m[i] / 1440))].people.add(p);
  }
  for (let j = 0; j < Q.m.length; j++) {
    const w = win(Q.m[j]); if (!w || !all.q(j)) continue;
    const T = w === 1 ? cur : prev, p = Q.p[j], b = bucketOf(Q.m[j], w);
    T.q++; T.askers.add(p); T.people.add(p);
    if (b >= 0 && b < nb) { T.s.queries[b]++; T.s.people[b].add(p); }
    if (w !== 1) continue;
    status[Q.st[j]]++;
    if (Q.w[j] >= 0) waits.push(Q.w[j]);
    if (Q.b[j] >= 0) team.set(Q.b[j], (team.get(Q.b[j]) || 0) + 1);
    cell(Q.m[j]);
    if (hasEx) { const ph = phase[phaseOf(Math.floor(Q.m[j] / 1440))]; ph.q++; ph.people.add(p); }
  }

  // each chart counts with every filter except its own, so the other choices stay in view
  const cats = new Map(), brands = new Map();
  { const f = filters({ cat: 1 });
    const one = (c) => { let x = cats.get(c); if (!x) cats.set(c, x = { c, people: new Set(), k: [0, 0, 0, 0, 0, 0], q: 0, askers: new Set() }); return x; };
    const brand = (c) => { const n = brandOf(c); let x = brands.get(n); if (!x) brands.set(n, x = { name: n, people: new Set(), q: 0 }); return x; };
    for (let i = 0; i < E.m.length; i++) {
      if (E.c[i] < 0 || win(E.m[i]) !== 1 || !f.ev(i)) continue;
      const x = one(E.c[i]); x.people.add(E.p[i]); x.k[E.k[i]]++; brand(E.c[i]).people.add(E.p[i]);
    }
    for (let j = 0; j < Q.m.length; j++) {
      if (Q.c[j] < 0 || win(Q.m[j]) !== 1 || !f.q(j)) continue;
      const x = one(Q.c[j]); x.q++; x.askers.add(Q.p[j]); x.people.add(Q.p[j]); const bx = brand(Q.c[j]); bx.q++; bx.people.add(Q.p[j]);
    }
  }
  const places = new Map(), countries = new Map();
  { const f = filters({ place: 1 });
    const add = (g, p, isQ) => {
      if (g < 0) return;
      let x = places.get(g); if (!x) places.set(g, x = { g, people: new Set(), q: 0 });
      x.people.add(p); if (isQ) x.q++;
      const n = RAW.places[g][2] || 'Unknown';
      let y = countries.get(n); if (!y) countries.set(n, y = new Set()); y.add(p);
    };
    for (let i = 0; i < E.m.length; i++) if (win(E.m[i]) === 1 && f.ev(i)) add(E.g[i], E.p[i], false);
    for (let j = 0; j < Q.m.length; j++) if (win(Q.m[j]) === 1 && f.q(j)) add(Q.g[j], Q.p[j], true);
  }
  const firstSrc = new Map();   // how each person came the first time in these days
  { const f = filters({ src: 1 });
    for (let i = 0; i < E.m.length; i++) if (win(E.m[i]) === 1 && f.ev(i) && !firstSrc.has(E.p[i])) firstSrc.set(E.p[i], E.s[i]);
    for (let j = 0; j < Q.m.length; j++) if (win(Q.m[j]) === 1 && f.q(j) && !firstSrc.has(Q.p[j])) firstSrc.set(Q.p[j], Q.s[j]);
  }
  const sources = new Map();
  for (const s of firstSrc.values()) sources.set(s, (sources.get(s) || 0) + 1);
  const devs = new Map();
  { const f = filters({ dev: 1 }), last = new Map();
    for (let i = 0; i < E.m.length; i++) if (win(E.m[i]) === 1 && f.ev(i)) last.set(E.p[i], E.d[i]);
    for (let j = 0; j < Q.m.length; j++) if (win(Q.m[j]) === 1 && f.q(j) && !last.has(Q.p[j])) last.set(Q.p[j], P.dev[Q.p[j]]);
    for (const d of last.values()) devs.set(d, (devs.get(d) || 0) + 1);
  }
  let returning = 0;
  for (const p of cur.people) if (D.first[p] < P.curStart) returning++;
  ST = { cur, prev, funnel, heat, phase, hasEx, status, waits, team, cats, brands, places, countries, sources, devs, returning };
}

// ---------- drawing ----------
function redraw(animate) {
  if (!RAW || !P) return;
  crunch();
  drawn = true;
  paintSub(); paintActive();
  const body = $('#dbBody', ROOT);
  const empty = !ST.cur.people.size && !ST.prev.people.size && !ST.cur.q;
  if (empty) {
    body.innerHTML = `<div class="ju-card db-wait">${icon('chart-column')}${Object.values(FIL).some(Boolean) ? 'Nothing matches what you chose in these days.' : 'No visits in these days yet.'}
      ${Object.values(FIL).some(Boolean) ? '<button class="ju-btn sm" type="button" data-unfil-all>Show everything</button>' : R.key !== 'all' ? '<button class="ju-btn sm" type="button" data-pick="all">See all time</button>' : ''}</div>`;
    ui(() => $('[data-unfil-all]', body).addEventListener('click', () => { for (const k in FIL) FIL[k] = ''; redraw(true); }));
    ui(() => $('[data-pick]', body).addEventListener('click', () => { R.key = 'all'; saveRange(); paintRange(); load(true); }));
    return;
  }
  if (!$('.db-kpis', body)) {
    body.innerHTML = `
      <div class="ju-card db-story" id="dbStory"></div>
      <div class="db-kpis" id="dbKpis"></div>
      ${RAW.more ? `<p class="db-note ju-small">${icon('circle-alert')}These are a lot of days: only the first 250,000 actions are counted. Pick fewer days for exact numbers.</p>` : ''}
      <div class="db-grid">
        <section class="ju-card db-card span2" id="dbTrend"></section>
        <section class="ju-card db-card" id="dbFunnel"></section>
        <section class="ju-card db-card" id="dbQueries"></section>
        <section class="ju-card db-card span2" id="dbCats"></section>
        <section class="ju-card db-card" id="dbBrands"></section>
        <section class="ju-card db-card" id="dbPlaces"></section>
        <section class="ju-card db-card" id="dbSources"></section>
        <section class="ju-card db-card" id="dbPeople"></section>
        <section class="ju-card db-card span2" id="dbWhen"></section>
        <section class="ju-card db-card span2" id="dbExpo" hidden></section>
      </div>`;
    animate = true;
    if (!M.calm()) M.rise($$('.db-story, .db-kpi, .db-card', body), { step: 35, y: 10 });
  }
  const note = $('.db-note', body);
  if (note) note.hidden = !RAW.more;
  paintStory(); paintKpis(animate); paintTrend(animate); paintFunnel(animate); paintQueries(animate); paintCats(animate);
  paintBrands(animate); paintPlaces(animate); paintSources(animate); paintPeople(animate); paintWhen(); paintExpo();
  if (animate) growBars(body);
}
const calm = () => M.calm();
// bars grow from their baseline (once, when the choice changes); the numbers are right at once either way
function growBars(root) {
  if (calm()) return;
  const fills = $$('.db-fill', root);
  for (const f of fills) { f.style.transition = 'none'; f.dataset.w = f.style.width; f.style.width = '0'; }
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const f of fills) { f.style.transition = ''; f.style.width = f.dataset.w; } }));
}

function rangeWords() {
  const { from, to } = { from: RAW.from, to: RAW.to };
  if (R.key === 'today') return 'today';
  if (/^\d+$/.test(R.key)) return `in the last ${R.key} days`;
  if (R.key === 'all') return 'since the records began';
  if (R.key === 'ex') return 'during the exhibition days';
  return from === to ? `on ${short(from)}` : `from ${short(from)} to ${short(to)}`;
}
function paintSub() {
  const D = RAW;
  const span = (a, b) => (a === b ? longDate(a) : `${short(a)} – ${longDate(b)}`);
  let t = span(D.from, D.to);
  if (D.all) t += ' · all the records';
  else if (D.days === 1) t += ` · compared with ${D.from === D.today ? 'yesterday' : 'the day before'}`;
  else t += ` · compared with ${span(D.base, dstr(dayN(D.from) - 1))}`;
  if (R.key === 'ex' && (CTX.config() || {}).start_date > D.today) t = `The exhibition has not started yet, so this is today: ${longDate(D.today)}.`;
  $('#dbSub', ROOT).textContent = t;
}
const FIL_WORDS = { cat: 'Catalogue', brand: 'Brand', place: 'City', src: 'Came from', dev: 'Device' };
function filName(k, v) {
  if (k === 'cat') { const c = P.catIx[v]; return c >= 0 ? catName(c) : v; }
  if (k === 'place') return v.split('|')[0];
  if (k === 'src') return srcWord(v);
  if (k === 'dev') return devWord(v);
  return v;
}
function paintActive() {
  const on = Object.entries(FIL).filter(([, v]) => v);
  const box = $('#dbActive', ROOT);
  box.hidden = !on.length;
  box.innerHTML = on.length ? `<span class="ju-small ju-muted">Only:</span>${on.map(([k, v]) => `<button type="button" class="ju-chip on" data-unfil="${k}" title="Show all again">
    <span class="ju-muted">${FIL_WORDS[k]}</span> ${esc(filName(k, v))}${icon('x')}</button>`).join('')}${on.length > 1 ? '<button type="button" class="ju-btn sm ghost" data-unfil="*">Clear all</button>' : ''}` : '';
}

// ---------- what stands out, in words ----------
function paintStory() {
  const { cur, prev } = ST, lines = [];
  const n = cur.people.size;
  if (RAW.waiting.n && !Object.values(FIL).some(Boolean)) {
    lines.push(['clock', 'warn', `<b>${plural(RAW.waiting.n, 'query is', 'queries are')} still waiting</b> for an answer${RAW.waiting.oldest ? `; the oldest came ${esc(agoDays(RAW.waiting.oldest))}` : ''}. <button class="db-link" type="button" data-waiting>Open them ›</button>`]);
  }
  if (!RAW.all && prev.people.size) {
    const d = share(n - prev.people.size, prev.people.size);
    lines.push([d >= 0 ? 'trending-up' : 'trending-down', '', `<b>${plural(n, 'person', 'people')}</b> came ${esc(rangeWords())}, <b>${pctTxt(Math.abs(d))} ${d >= 0 ? 'more' : 'fewer'}</b> than the ${RAW.days === 1 ? 'day' : RAW.days + ' days'} before.`]);
  } else {
    lines.push(['users', '', `<b>${plural(n, 'person', 'people')}</b> came ${esc(rangeWords())}${cur.q ? `, and <b>${plural(cur.q, 'query', 'queries')}</b> came in` : ''}.`]);
  }
  const cats = [...ST.cats.values()].filter((x) => !FIL.cat || P.catIx[FIL.cat] === x.c);
  const top = [...cats].sort((a, b) => b.people.size - a.people.size)[0];
  if (top && top.people.size && !FIL.cat) lines.push(['book-open', '', `<b>${esc(catName(top.c))}</b> drew the most people (${fmt(top.people.size)})${top.q ? `, and ${plural(top.q, 'query', 'queries')} came from it` : ''}.`]);
  const asks = cats.filter((x) => x.people.size >= 12 && x.askers.size >= 2).sort((a, b) => b.askers.size / b.people.size - a.askers.size / a.people.size)[0];
  if (asks && asks !== top) lines.push(['message-square-text', '', `<b>${esc(catName(asks.c))}</b> turns the most visitors into queries: <b>${pctTxt(share(asks.askers.size, asks.people.size))}</b> of its people asked.`]);
  const days = ST.heat.map((r) => r.reduce((a, b) => a + b, 0)), hrs = new Array(24).fill(0);
  for (const r of ST.heat) r.forEach((v, h) => { hrs[h] += v; });
  const tot = days.reduce((a, b) => a + b, 0);
  if (tot >= 20) {
    const bd = days.indexOf(Math.max(...days)), bh = hrs.indexOf(Math.max(...hrs));
    lines.push(['clock', '', `Busiest time: <b>${RAW.days >= 7 ? DAYS[bd] + 's, ' : ''}${hourWord(bh)} – ${hourWord(bh + 1)}</b>.`]);
  }
  const srcs = [...ST.sources.entries()].filter(([s]) => s >= 0).sort((a, b) => b[1] - a[1]);
  const srcTotal = [...ST.sources.values()].reduce((a, b) => a + b, 0);
  if (srcs.length && srcTotal >= 10 && !FIL.src) lines.push(['link', '', `Most people came by <b>${esc(srcWord(RAW.sources[srcs[0][0]]))}</b> (${pctTxt(share(srcs[0][1], srcTotal))})${srcs[1] ? `, then ${esc(srcWord(RAW.sources[srcs[1][0]]))} (${pctTxt(share(srcs[1][1], srcTotal))})` : ''}.`]);
  const city = [...ST.places.values()].sort((a, b) => b.people.size - a.people.size)[0];
  if (city && n >= 10 && !FIL.place) lines.push(['map-pin', '', `<b>${esc(placeName(city.g))}</b> sends the most visitors: ${pctTxt(share(city.people.size, n))} of them.`]);
  $('#dbStory', ROOT).innerHTML = `<div class="db-h"><h2>${icon('lightbulb')}What stands out</h2></div>
    <ul class="db-lines">${lines.slice(0, 6).map(([ic, cls, html]) => `<li class="${cls}"><span class="db-li-ic">${icon(ic)}</span><span>${html}</span></li>`).join('')}</ul>`;
}
function agoDays(ts) {
  const d = dayN(today()) - dayN(ts.slice(0, 10));
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}

// ---------- the headline numbers ----------
const KPIS = [
  ['people', 'People', 'users', (T) => T.people.size, 'Different people (counted by internet connection, so roughly)'],
  ['opened', 'Catalogues opened', 'eye', (T) => T.k[1], 'Times a catalogue page was opened'],
  ['read', 'Catalogues read', 'book-open', (T) => T.k[2], 'Times someone started reading a catalogue'],
  ['downloaded', 'Downloads', 'arrow-down-to-line', (T) => T.k[3], 'Times a catalogue was downloaded'],
  ['queries', 'Queries', 'message-square-text', (T) => T.q, 'Queries sent (archived ones left out)'],
  ['rate', 'Visitors who asked', 'message-circle', (T) => share(T.askers.size, T.people.size), 'Of the people who came, how many sent a query'],
];
function paintKpis(animate) {
  const { cur, prev } = ST, box = $('#dbKpis', ROOT);
  const cmp = !RAW.all;
  box.innerHTML = KPIS.map(([k, label, ic, get, hint]) => {
    const v = get(cur), was = get(prev), isRate = k === 'rate';
    let delta = '';
    if (cmp) {
      if (isRate) {
        const d = v - was;
        delta = Math.abs(d) < 0.05 ? '<span class="db-d flat">No change</span>' : `<span class="db-d ${d > 0 ? 'up' : 'down'}">${icon(d > 0 ? 'trending-up' : 'trending-down')}${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} pts</span>`;
      } else if (was === 0) delta = v ? '<span class="db-d up">New</span>' : '<span class="db-d flat">No change</span>';
      else {
        const d = share(v - was, was);
        delta = Math.round(d) === 0 ? '<span class="db-d flat">About the same</span>' : `<span class="db-d ${d > 0 ? 'up' : 'down'}">${icon(d > 0 ? 'trending-up' : 'trending-down')}${pctTxt(Math.abs(d))}</span>`;
      }
      delta += `<span class="db-was">was ${isRate ? pctTxt(was) : fmt(was)}</span>`;
    }
    const series = isRate ? null : (k === 'people' ? cur.s.people.map((s) => s.size) : cur.s[k]).slice(0, P.curLen);
    return `<div class="db-kpi" title="${esc(hint)}">
      <span class="db-k-l">${icon(ic)}${label}</span>
      <b class="db-k-v" data-v="${isRate ? v.toFixed(1) : v}" data-rate="${isRate ? 1 : ''}">${isRate ? pctTxt(v) : fmt(v)}</b>
      <span class="db-k-d">${delta}</span>
      ${series && series.length > 1 ? spark(series) : ''}
    </div>`;
  }).join('');
  $$('.db-k-v', box).forEach((el, i) => {
    const k = KPIS[i][0], from = SHOWN[k];
    SHOWN[k] = Number(el.dataset.v);
    if (animate && !calm() && from !== SHOWN[k]) rollUp(el, from || 0);
  });
}
const SHOWN = {};   // the numbers on the tiles now: a new choice rolls them on from there
function rollUp(el, from) {
  const to = Number(el.dataset.v), rate = !!el.dataset.rate, t0 = performance.now(), dur = 600;
  if (document.hidden) return;   // (a hidden page pauses animations: the right number stays as it is)
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e;
    el.textContent = rate ? pctTxt(k < 1 ? Math.round(v * 10) / 10 : to) : fmt(v);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function spark(vals) {   // the shape of the days chosen: grey, the last one in blue
  const w = 96, h = 26, max = Math.max(1, ...vals), n = vals.length;
  const pts = vals.map((v, i) => [(i / (n - 1)) * (w - 4) + 2, h - 3 - (v / max) * (h - 6)]);
  const last = pts[pts.length - 1];
  return `<svg class="db-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="M${pts.map((p) => p.map((x) => x.toFixed(1)).join(' ')).join('L')}"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/></svg>`;
}

// ---------- day by day (a line, with the days before in grey) ----------
function bucketLabel(i, w) {
  const start = w === 1 ? P.curStart : 0;
  if (P.unit === 'hour') return hourWord(i);
  const d = dstr(P.baseN + start + (P.unit === 'day' ? i : i * 7));
  return P.unit === 'day' ? short(d) : `Week of ${short(d)}`;
}
function seriesOf(T, k) { return k === 'people' ? T.s.people.map((s) => s.size) : T.s[k]; }
function paintTrend(animate) {
  const box = $('#dbTrend', ROOT);
  const cur = seriesOf(ST.cur, METRIC), prev = RAW.all ? null : seriesOf(ST.prev, METRIC);
  const unitWord = P.unit === 'hour' ? 'Hour by hour' : P.unit === 'day' ? 'Day by day' : 'Week by week';
  const total = METRIC === 'people' ? ST.cur.people.size : cur.reduce((a, b) => a + b, 0);
  const before = prev ? (METRIC === 'people' ? ST.prev.people.size : prev.reduce((a, b) => a + b, 0)) : 0;
  const prevName = RAW.days === 1 ? (RAW.from === RAW.today ? 'Yesterday' : 'The day before') : `The ${RAW.days} days before`;
  box.innerHTML = `<div class="db-h">
      <div><h2>${unitWord}</h2><p class="ju-small ju-muted">${fmt(total)} ${METRIC_WORDS[METRIC]}${prev ? ` · ${fmt(before)} before` : ''}${METRIC === 'people' && P.unit !== 'hour' ? ' (someone who came on two days counts on both)' : ''}</p></div>
      <div class="ju-seg db-metrics" role="group" aria-label="Show">${METRICS.map(([k, w]) => `<button type="button" data-metric="${k}" class="${METRIC === k ? 'on' : ''}" aria-pressed="${METRIC === k}">${w}</button>`).join('')}</div>
    </div>
    <div class="db-chart" id="dbLine"></div>
    <div class="db-legend"><span><i class="db-key cur"></i>${esc(RAW.all ? 'All the records' : rangeLabel())}</span>${prev ? `<span><i class="db-key prev"></i>${esc(prevName)}</span>` : ''}</div>
    <button class="db-tbl-btn" type="button" data-tbl="trend" aria-expanded="${!!OPEN.trend}">${icon('file-spreadsheet')}<span>${OPEN.trend ? 'Hide the numbers' : 'Show the numbers'}</span></button>
    <div class="db-tbl" ${OPEN.trend ? '' : 'hidden'}>${table([P.unit === 'hour' ? 'Hour' : P.unit === 'day' ? 'Day' : 'Week', 'These days', ...(prev ? ['Before'] : [])],
      cur.slice(0, P.curLen).map((v, i) => [bucketLabel(i, 1), fmt(v), ...(prev ? [fmt(prev[i] || 0)] : [])]))}</div>`;
  lastLine = { cur, prev, animate };
  drawLine();
}
function rangeLabel() {
  return { today: 'Today', 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 90 days', ex: 'Exhibition days' }[R.key] || (RAW.from === RAW.to ? short(RAW.from) : `${short(RAW.from)} – ${short(RAW.to)}`);
}
function nice(max) {
  const raw = Math.max(1, max) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  const step = Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p);
  return { step, top: Math.max(step, Math.ceil(Math.max(1, max) / step) * step) };
}
function drawLine() {
  const box = $('#dbLine', ROOT); if (!box || !lastLine) return;
  const { cur, prev, animate } = lastLine;
  lastLine.animate = false;
  const W = Math.max(260, Math.round(box.clientWidth || 600)), H = W < 480 ? 190 : 230, L = 38, Rt = 12, T = 12, B = 26;
  const n = cur.length, len = Math.min(P.curLen, n);
  const { step, top } = nice(Math.max(...cur.slice(0, len), ...(prev || [0])));
  const x = (i) => (n === 1 ? (L + W - Rt) / 2 : L + (i * (W - L - Rt)) / (n - 1));
  const y = (v) => T + (H - T - B) * (1 - v / top);
  let grid = '';
  for (let v = 0; v <= top; v += step) grid += `<line class="${v ? 'db-grid-l' : 'db-base'}" x1="${L}" x2="${W - Rt}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="db-ax" x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v)}</text>`;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 64))));
  let xl = '';
  for (let i = 0; i < n; i += every) xl += `<text class="db-ax" x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${n > 1 && i === 0 ? 'start' : 'middle'}">${esc(bucketLabel(i, 1))}</text>`;
  const path = (vals, k) => vals.slice(0, k).map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const line = path(cur, len);
  const area = len > 1 ? `${line}L${x(len - 1).toFixed(1)} ${y(0).toFixed(1)}L${x(0).toFixed(1)} ${y(0).toFixed(1)}Z` : '';
  const draw = animate && !calm() && len > 1;
  box.innerHTML = `<svg class="db-line" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0"
      aria-label="${esc(`${METRIC_WORDS[METRIC]}, ${P.unit === 'hour' ? 'hour by hour' : P.unit === 'day' ? 'day by day' : 'week by week'}: ${fmt(cur.slice(0, len).reduce((a, b) => a + b, 0))} in all. Use the arrow keys to read each one.`)}">
    ${grid}${xl}
    ${prev ? `<path class="db-prev" d="${path(prev, n)}"/>` : ''}
    ${area ? `<path class="db-area${draw ? ' fade' : ''}" d="${area}"/>` : ''}
    <path class="db-cur${draw ? ' draw' : ''}" d="${line}" pathLength="1"/>
    ${len ? `<circle class="db-end" cx="${x(len - 1).toFixed(1)}" cy="${y(cur[len - 1]).toFixed(1)}" r="4"/>` : ''}
    <line class="db-cross" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>
    <circle class="db-dot prev" r="4" visibility="hidden"/><circle class="db-dot cur" r="4" visibility="hidden"/>
    <rect class="db-hit" x="${L}" y="0" width="${W - L - Rt}" height="${H - B}"/>
  </svg>`;
  if (draw) requestAnimationFrame(() => requestAnimationFrame(() => { ui(() => { $('.db-cur', box).classList.remove('draw'); const a = $('.db-area', box); if (a) a.classList.remove('fade'); }); }));
  const svg = $('svg', box), cross = $('.db-cross', svg), dc = $('.db-dot.cur', svg), dp = $('.db-dot.prev', svg);
  let at = -1;
  const show = (i, cx, cy) => {
    at = i;
    const X = x(i).toFixed(1);
    cross.setAttribute('x1', X); cross.setAttribute('x2', X); cross.setAttribute('visibility', 'visible');
    if (i < len) { dc.setAttribute('cx', X); dc.setAttribute('cy', y(cur[i]).toFixed(1)); dc.setAttribute('visibility', 'visible'); } else dc.setAttribute('visibility', 'hidden');
    if (prev) { dp.setAttribute('cx', X); dp.setAttribute('cy', y(prev[i] || 0).toFixed(1)); dp.setAttribute('visibility', 'visible'); }
    const rows = [];
    if (i < len) rows.push(['cur', fmt(cur[i]), RAW.all ? '' : 'these days']);
    if (prev) rows.push(['prev', fmt(prev[i] || 0), bucketLabel(i, 2)]);
    tip(bucketLabel(i, 1), rows, cx, cy);
  };
  const near = (clientX) => { const r = svg.getBoundingClientRect(), px = ((clientX - r.left) / r.width) * W; return n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - Rt)) * (n - 1)))); };
  svg.addEventListener('pointermove', (e) => show(near(e.clientX), e.clientX, e.clientY));
  svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); dc.setAttribute('visibility', 'hidden'); dp.setAttribute('visibility', 'hidden'); hideTip(); });
  svg.addEventListener('blur', () => { cross.setAttribute('visibility', 'hidden'); dc.setAttribute('visibility', 'hidden'); dp.setAttribute('visibility', 'hidden'); hideTip(); });
  svg.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = e.key === 'Home' ? 0 : e.key === 'End' ? Math.max(0, len - 1) : Math.max(0, Math.min(n - 1, (at < 0 ? len - 1 : at) + (e.key === 'ArrowRight' ? 1 : -1)));
    const r = svg.getBoundingClientRect();
    show(i, r.left + (x(i) / W) * r.width, r.top + 20);
  });
}

// ---------- one readout box for every chart (filled with textContent: names come from the records) ----------
function tip(title, rows, cx, cy) {
  const t = TIP; if (!t) return;
  t.textContent = '';
  const h = document.createElement('div'); h.className = 'db-tip-h'; h.textContent = title; t.appendChild(h);
  for (const [key, val, word] of rows) {
    const r = document.createElement('div'); r.className = 'db-tip-r';
    if (key) { const k = document.createElement('i'); k.className = 'db-key ' + key; r.appendChild(k); }
    const b = document.createElement('b'); b.textContent = val; r.appendChild(b);
    if (word) { const s = document.createElement('span'); s.textContent = word; r.appendChild(s); }
    t.appendChild(r);
  }
  t.hidden = false;
  const w = t.offsetWidth, hh = t.offsetHeight;
  let left = cx + 14, top = cy - hh - 10;
  if (left + w > innerWidth - 8) left = cx - w - 14;
  if (top < 8) top = cy + 16;
  t.style.left = `${Math.max(8, left)}px`; t.style.top = `${top}px`;
}
function hideTip() { if (TIP) TIP.hidden = true; }

// ---------- bars ----------
// one row per thing: its name, a bar from the left, the number; a click looks at only that one
function bars(rows, { fil, max, unit = '', sub = '' } = {}) {
  const top = Math.max(1, max ?? Math.max(...rows.map((r) => r.v)));
  return `<div class="db-bars">${rows.map((r) => {
    const on = fil && FIL[fil] === r.key;
    const inner = `<span class="db-nm">${r.icon ? icon(r.icon) : ''}<span>${esc(r.name)}</span>${r.note ? `<small>${esc(r.note)}</small>` : ''}</span>
      <span class="db-track"><span class="db-fill" style="width:${((r.v / top) * 100).toFixed(2)}%"></span></span>
      <span class="db-val"><b>${fmt(r.v)}</b>${r.after ? `<small>${esc(r.after)}</small>` : ''}</span>`;
    return fil && r.key != null
      ? `<button type="button" class="db-row${on ? ' on' : ''}" data-fil="${fil}" data-v="${esc(r.key)}" aria-pressed="${on}" title="${on ? 'Show all again' : `Look at only ${esc(r.name)}`}">${inner}</button>`
      : `<div class="db-row">${inner}</div>`;
  }).join('')}</div>${sub}`;
}
function moreBtn(k, n, shown) {
  return n > shown || MORE[k] ? `<button class="db-link db-more" type="button" data-more="${k}">${MORE[k] ? 'Show fewer' : `Show all ${n}`}</button>` : '';
}
function card(id, title, hint, html) {
  $(id, ROOT).innerHTML = `<div class="db-h"><div><h2>${title}</h2>${hint ? `<p class="ju-small ju-muted">${hint}</p>` : ''}</div></div>${html}`;
}

function paintFunnel() {
  const f = ST.funnel, came = ST.cur.people.size;
  const steps = [['users', 'Came', came], ['eye', 'Opened a catalogue', f.opened.size], ['book-open', 'Read one', f.read.size],
    ['arrow-down-to-line', 'Downloaded one', f.downloaded.size], ['message-square-text', 'Sent a query', ST.cur.askers.size]];
  card('#dbFunnel', 'From visit to query', 'How many people took each step',
    bars(steps.map(([ic, name, v], i) => ({ icon: ic, name, v, after: i ? pctTxt(share(v, came)) : '' })), { max: came }));
}

function paintQueries() {
  const s = ST.status, n = s[0] + s[1] + s[2];
  const parts = [['warn', 'clock', 'Waiting', s[0]], ['blue', 'phone', 'Contacted', s[1]], ['ok', 'circle-check', 'Done', s[2]]];
  const waits = [...ST.waits].sort((a, b) => a - b), mid = waits.length ? waits[Math.floor(waits.length / 2)] : -1;
  const team = [...ST.team.entries()].sort((a, b) => b[1] - a[1]);
  const W = RAW.waiting;
  card('#dbQueries', 'Answering queries', `${plural(n, 'query', 'queries')} in these days`,
    `${n ? `<div class="db-seg" role="img" aria-label="${esc(parts.map(([, , w, v]) => `${w} ${v}`).join(', '))}">${parts.filter((p) => p[3]).map(([cls, , w, v]) => `<span class="${cls}" style="flex:${v}" title="${w}: ${v}"></span>`).join('')}</div>
      <div class="db-seg-legend">${parts.map(([cls, ic, w, v]) => `<span class="${cls}"><i class="db-sw"></i>${icon(ic)}${w}<b>${fmt(v)}</b><small>${pctTxt(share(v, n))}</small></span>`).join('')}</div>` : '<p class="ju-muted ju-small">No queries in these days.</p>'}
    <div class="db-facts">
      ${mid >= 0 ? `<div><span class="ju-small ju-muted">Typical time to answer</span><b>${esc(hours(mid))}</b><small class="ju-muted">from the query to "Contacted" or "Done"</small></div>` : ''}
      <div><span class="ju-small ju-muted">Waiting right now (any day)</span><b class="${W.n ? 'warn' : ''}">${fmt(W.n)}</b>${W.n ? `<button class="db-link" type="button" data-waiting>Open them ›</button>` : '<small class="ju-muted">All answered</small>'}</div>
    </div>
    ${team.length ? `<p class="db-mini-h ju-small ju-muted">Answered by</p>${bars(team.slice(0, 6).map(([b, v]) => ({ name: RAW.team[b], v })))}` : ''}`);
}

function paintCats() {
  const rows = [...ST.cats.values()].map((x) => ({ c: x.c, id: RAW.cats[x.c][0], title: catName(x.c), brand: RAW.cats[x.c][2] || '', people: x.people.size,
    opened: x.k[1], read: x.k[2], downloaded: x.k[3], queries: x.q, rate: share(x.askers.size, x.people.size) }))
    .filter((r) => r.people || r.queries);
  const k = SORT.k;
  rows.sort((a, b) => (k === 'title' ? a.title.localeCompare(b.title) * SORT.dir : (b[k] - a[k]) * -SORT.dir || b.people - a.people));
  const max = Math.max(1, ...rows.map((r) => r.people));
  const shown = MORE.cats ? rows : rows.slice(0, 10);
  const th = (key, label, cls = '') => `<th scope="col" class="${cls}" aria-sort="${SORT.k === key ? (SORT.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-sort="${key}">${label}${SORT.k === key ? `<span class="db-sort">${SORT.dir > 0 ? '↑' : '↓'}</span>` : ''}</button></th>`;
  card('#dbCats', 'Catalogues', 'Tap a row to look at only that catalogue; tap a column name to sort.',
    rows.length ? `<div class="db-tw"><table class="db-table">
      <thead><tr>${th('title', 'Catalogue', 'db-t-name')}${th('people', 'People')}${th('opened', 'Opened', 'sm-hide')}${th('read', 'Read', 'sm-hide')}${th('downloaded', 'Downloads', 'sm-hide')}${th('queries', 'Queries')}${th('rate', 'Asked')}</tr></thead>
      <tbody>${shown.map((r) => {
        const on = FIL.cat === r.id;
        return `<tr class="db-tr${on ? ' on' : ''}" data-fil="cat" data-v="${esc(r.id)}" tabindex="0" title="${on ? 'Show all again' : 'Look at only this catalogue'}">
        <th scope="row" class="db-t-name"><span class="db-t-t">${esc(r.title)}</span><small>${esc(r.brand)}</small></th>
        <td><span class="db-t-bar"><span class="db-track"><span class="db-fill" style="width:${((r.people / max) * 100).toFixed(2)}%"></span></span><b>${fmt(r.people)}</b></span></td>
        <td class="sm-hide">${fmt(r.opened)}</td><td class="sm-hide">${fmt(r.read)}</td><td class="sm-hide">${fmt(r.downloaded)}</td>
        <td>${r.queries ? `<b>${fmt(r.queries)}</b>` : '<span class="ju-muted">0</span>'}</td><td>${r.people ? pctTxt(r.rate) : '–'}</td>
      </tr>`;
      }).join('')}</tbody></table></div>${moreBtn('cats', rows.length, 10)}` : '<p class="ju-muted ju-small">No catalogue was opened in these days.</p>');
  ui(() => $$('#dbCats .db-tr').forEach((tr) => tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tr.click(); } })));
}

function paintBrands() {
  const rows = [...ST.brands.values()].filter((b) => b.people.size).sort((a, b) => b.people.size - a.people.size)
    .map((b) => ({ key: b.name, name: b.name, v: b.people.size, after: b.q ? plural(b.q, 'query', 'queries') : '' }));
  card('#dbBrands', 'Brands', 'People who looked at each brand', rows.length ? bars(rows.slice(0, 10), { fil: 'brand' }) : '<p class="ju-muted ju-small">Nothing yet.</p>');
}

function paintPlaces() {
  const rows = [...ST.places.values()].sort((a, b) => b.people.size - a.people.size)
    .map((x) => ({ key: `${RAW.places[x.g][0]}|${RAW.places[x.g][2]}`, name: RAW.places[x.g][0], note: RAW.places[x.g][2] !== 'India' ? RAW.places[x.g][2] : '', v: x.people.size, after: x.q ? plural(x.q, 'query', 'queries') : '' }));
  const countries = [...ST.countries.entries()].sort((a, b) => b[1].size - a[1].size);
  const shown = MORE.places ? rows : rows.slice(0, 8);
  card('#dbPlaces', 'Where they are', 'Cities, worked out from the internet connection',
    rows.length ? `${bars(shown, { fil: 'place', max: rows[0].v })}${moreBtn('places', rows.length, 8)}
      ${countries.length > 1 ? `<p class="db-countries ju-small"><span class="ju-muted">Countries:</span> ${countries.slice(0, 8).map(([c, s]) => `${esc(c)} <b>${fmt(s.size)}</b>`).join(' · ')}</p>` : ''}` : '<p class="ju-muted ju-small">No places known yet.</p>');
}

function paintSources() {
  const total = [...ST.sources.values()].reduce((a, b) => a + b, 0);
  const rows = [...ST.sources.entries()].sort((a, b) => b[1] - a[1])
    .map(([s, v]) => ({ key: s >= 0 ? RAW.sources[s] : null, name: s >= 0 ? srcWord(RAW.sources[s]) : 'Not known', v, after: pctTxt(share(v, total)) }));
  const shown = MORE.sources ? rows : rows.slice(0, 7);
  card('#dbSources', 'How they found the site', 'Where each person came from the first time in these days',
    rows.length ? `${bars(shown, { fil: 'src', max: rows[0].v })}${moreBtn('sources', rows.length, 7)}` : '<p class="ju-muted ju-small">Nothing yet.</p>');
}

function paintPeople() {
  const total = [...ST.devs.values()].reduce((a, b) => a + b, 0);
  const devs = [...ST.devs.entries()].filter(([d]) => d >= 0).sort((a, b) => b[1] - a[1]);
  const n = ST.cur.people.size, ret = ST.returning, fresh = n - ret;
  const seg = (parts) => `<div class="db-seg">${parts.filter((p) => p.v).map((p) => `<span class="${p.cls}" style="flex:${p.v}"></span>`).join('')}</div>`;
  const legend = (parts) => `<div class="db-seg-legend">${parts.map((p) => {
    const inner = `<i class="db-sw"></i>${p.icon ? icon(p.icon) : ''}${esc(p.name)}<b>${fmt(p.v)}</b><small>${pctTxt(share(p.v, p.total))}</small>`;
    return p.fil ? `<button type="button" class="${p.cls}${FIL[p.fil] === p.key ? ' on' : ''}" data-fil="${p.fil}" data-v="${esc(p.key)}" aria-pressed="${FIL[p.fil] === p.key}" title="Look at only these">${inner}</button>` : `<span class="${p.cls}">${inner}</span>`;
  }).join('')}</div>`;
  const dParts = devs.map(([d, v], i) => ({ cls: i ? 's2' : 's1', icon: RAW.devices[d] === 'Desktop' ? 'monitor' : 'smartphone', name: devWord(RAW.devices[d]), v, total, fil: 'dev', key: RAW.devices[d] }));
  const nParts = [{ cls: 's1', icon: 'user', name: 'New', v: fresh, total: n }, { cls: 's2', icon: 'history', name: 'Came back', v: ret, total: n }];
  card('#dbPeople', 'Who they are', '',
    `${dParts.length ? `<p class="db-mini-h ju-small ju-muted">Phone or computer</p>${seg(dParts.slice(0, 2))}${legend(dParts.slice(0, 2))}` : ''}
     <p class="db-mini-h ju-small ju-muted">New or came back</p>${seg(nParts)}${legend(nParts)}
     <p class="ju-small ju-muted db-foot">"Came back" = they had been on the site before these days.</p>`);
}

function paintWhen() {
  const heat = ST.heat, max = Math.max(1, ...heat.flat());
  const head = `<span></span>${Array.from({ length: 24 }, (_, h) => `<span class="db-hh${h % 6 === 0 ? ' h6' : ''}">${h % 3 === 0 ? hourWord(h).replace(' ', '') : ''}</span>`).join('')}`;
  const rows = heat.map((r, d) => `<span class="db-hd">${DAYS[d].slice(0, 3)}</span>${r.map((v, h) => `<span class="db-cell" data-d="${d}" data-h="${h}" style="--a:${v ? (0.12 + 0.88 * Math.pow(v / max, 0.75)).toFixed(3) : 0}"></span>`).join('')}`).join('');
  const total = heat.flat().reduce((a, b) => a + b, 0);
  card('#dbWhen', 'When they come', `Every action by day of the week and hour (India time) · ${plural(total, 'action', 'actions')}`,
    `<div class="db-heat" role="img" aria-label="Activity by weekday and hour; the busiest hour has ${fmt(max)} actions. Show the numbers for all of them.">${head}${rows}</div>
     <div class="db-scale ju-small ju-muted"><span>Less</span>${[0.12, 0.34, 0.56, 0.78, 1].map((a) => `<span class="db-cell" style="--a:${a}"></span>`).join('')}<span>More</span></div>
     <button class="db-tbl-btn" type="button" data-tbl="when" aria-expanded="${!!OPEN.when}">${icon('file-spreadsheet')}<span>${OPEN.when ? 'Hide the numbers' : 'Show the numbers'}</span></button>
     <div class="db-tbl" ${OPEN.when ? '' : 'hidden'}>${table(['Hour', ...DAYS.map((d) => d.slice(0, 3))], Array.from({ length: 24 }, (_, h) => [`${hourWord(h)} – ${hourWord(h + 1)}`, ...heat.map((r) => fmt(r[h]))]))}</div>`);
  const grid = $('#dbWhen .db-heat', ROOT);
  grid.addEventListener('pointermove', (e) => {
    const c = e.target.closest('.db-cell[data-d]'); if (!c) { hideTip(); return; }
    const d = +c.dataset.d, h = +c.dataset.h;
    tip(`${DAYS[d]}, ${hourWord(h)} – ${hourWord(h + 1)}`, [['', fmt(heat[d][h]), heat[d][h] === 1 ? 'action' : 'actions']], e.clientX, e.clientY);
  });
  grid.addEventListener('pointerleave', hideTip);
}

function paintExpo() {
  const box = $('#dbExpo', ROOT), c = CTX.config() || {};
  const ph = ST.phase, n = ph.pre.people.size + ph.during.people.size + ph.post.people.size;
  box.hidden = !ST.hasEx || !n;
  if (box.hidden) return;
  const cols = [['pre', 'Before', `until ${short(dstr(dayN(c.start_date) - 1))}`], ['during', 'During', `${short(c.start_date)} – ${short(c.end_date)}`], ['post', 'After', `from ${short(dstr(dayN(c.end_date) + 1))}`]];
  card('#dbExpo', esc(c.exhibition_name || 'The exhibition'), 'People and queries before, during and after it, in the days chosen',
    `<div class="db-expo">${cols.map(([k, w, when]) => `<div class="db-ex-col${k === 'during' ? ' mid' : ''}"><span class="ju-eyebrow">${w}</span><small class="ju-muted">${esc(when)}</small>
      <b>${fmt(ph[k].people.size)}</b><span class="ju-small">people</span><span class="db-ex-q">${plural(ph[k].q, 'query', 'queries')}</span></div>`).join('')}</div>`);
}

function table(head, rows) {
  return `<div class="db-tw"><table class="db-table db-num"><thead><tr>${head.map((h, i) => `<th scope="col"${i ? '' : ' class="db-t-name"'}>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th scope="row" class="db-t-name">${esc(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ---------- a report for Excel: the numbers on the screen, as they are chosen now ----------
function report() {
  if (!RAW || !ST) return;
  const q = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const out = [];
  const row = (...cells) => out.push(cells.map(q).join(','));
  row('Jinharsh catalogue site: dashboard report');
  row('Days', RAW.from === RAW.to ? RAW.from : `${RAW.from} to ${RAW.to}`);
  const on = Object.entries(FIL).filter(([, v]) => v);
  if (on.length) row('Only', on.map(([k, v]) => `${FIL_WORDS[k]}: ${filName(k, v)}`).join('; '));
  row();
  row('', 'These days', ...(RAW.all ? [] : ['Before']));
  for (const [k, label, , get] of KPIS) {
    const fmtv = (v) => (k === 'rate' ? `${v.toFixed(1)}%` : v);
    row(label, fmtv(get(ST.cur)), ...(RAW.all ? [] : [fmtv(get(ST.prev))]));
  }
  row();
  row(P.unit === 'hour' ? 'Hour' : P.unit === 'day' ? 'Day' : 'Week of', 'People', 'Opened', 'Read', 'Downloads', 'Queries');
  for (let i = 0; i < P.curLen; i++) {
    const s = ST.cur.s;
    row(P.unit === 'hour' ? hourWord(i) : dstr(P.baseN + P.curStart + (P.unit === 'day' ? i : i * 7)), s.people[i].size, s.opened[i], s.read[i], s.downloaded[i], s.queries[i]);
  }
  row();
  row('Catalogue', 'Brand', 'People', 'Opened', 'Read', 'Downloads', 'Queries', 'Asked %');
  for (const x of [...ST.cats.values()].sort((a, b) => b.people.size - a.people.size)) {
    row(catName(x.c), RAW.cats[x.c][2], x.people.size, x.k[1], x.k[2], x.k[3], x.q, share(x.askers.size, x.people.size).toFixed(1));
  }
  row();
  row('City', 'Country', 'People', 'Queries');
  for (const x of [...ST.places.values()].sort((a, b) => b.people.size - a.people.size)) row(RAW.places[x.g][0], RAW.places[x.g][2], x.people.size, x.q);
  row();
  row('Came from', 'People');
  for (const [s, v] of [...ST.sources.entries()].sort((a, b) => b[1] - a[1])) row(s >= 0 ? srcWord(RAW.sources[s]) : 'Not known', v);
  const blob = new Blob(['﻿' + out.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jinharsh-dashboard-${RAW.from}${RAW.from === RAW.to ? '' : '-to-' + RAW.to}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  ui(() => M.nudgeDown($('#dbCsv .i', ROOT)));
}

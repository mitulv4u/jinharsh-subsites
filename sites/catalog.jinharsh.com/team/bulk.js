// "Upload many at once" (Team Portal → Upload): a folder of catalogues, or many PDFs, dropped or chosen in one go.
// Each PDF's file name becomes its title and the folder it is in its brand (team.js guessMeta); the list can be checked
// and changed before anything is sent. Then they go up two at a time, each in 1 MB pieces exactly like one upload, each
// followed by its cover picture. PDFs already on the site (same title) are left unticked, so after a break the same
// folder can simply be dropped again and only the rest go up.
import { icon } from '/hub/vendor/icons.js?v=3';
import * as M from '/hub/js/motion.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// two Lucide icons (ISC licence) the site's icon set does not have
const EXTRA = {
  'folder-open': '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
  pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
};
const ic = (n) => (EXTRA[n]
  ? `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA[n]}</svg>`
  : icon(n));

const MAX = 128 * 1048576;   // the server takes PDFs up to 128 MB
const AT_ONCE = 2;           // PDFs going up side by side (each already sends 10 pieces at a time)
let C = null, ROOT = null, ROWS = [], RUN = null, OTHERS = 0, TITLES = new Set(), wired = false;

const key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const mb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(b >= 10 * 1048576 ? 0 : 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const describe = (title) => `${title}. Read it online or download it; for prices, stock and technical help, ask Jinharsh Industrial Solutions.`;
const ready = (r) => r.on && !r.block && r.state !== 'done';
const needs = (r) => (!r.title.trim() ? 'a title' : !r.brand.trim() ? 'a brand' : '');

// ---------- open (or add to) the list ----------
export async function openBulk(ctx, root, list) {
  C = ctx; ROOT = root;
  if (RUN && RUN.going) { C.toast('Please wait until these finish, then add more.'); return; }
  if (!wired) wire();
  // a finished list is started afresh; one still being checked gets the new PDFs added
  if (!ROWS.length || ROWS.every((r) => r.state === 'done' || !r.on)) { ROWS = []; OTHERS = 0; RUN = null; }
  const have = new Set(ROWS.map((r) => r.path));
  for (const { file, path } of list) {
    if (/(^|\/)\./.test(path) || /^(thumbs\.db|desktop\.ini)$/i.test(file.name)) continue;   // hidden system files
    if (!(/\.pdf$/i.test(file.name) || file.type === 'application/pdf')) { OTHERS++; continue; }
    if (have.has(path)) continue;
    have.add(path);
    const g = C.guess(path, file.name);
    ROWS.push({ file, path, title: g.title, brand: g.brand, category: g.category, badge: g.badge, on: true, state: 'wait', note: '', block: '', pct: 0 });
  }
  ROWS.sort((a, b) => a.brand.localeCompare(b.brand) || a.title.localeCompare(b.title));
  ROWS.forEach((r, k) => { r.k = k; });
  C.shown(true);
  ROOT.hidden = false;
  ROOT.innerHTML = `<div class="bk-wait">${ic('layout-grid')}Reading ${list.length} file${list.length === 1 ? '' : 's'}…</div>`;
  await checkList();
  paint();
  M.play(ROOT, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
  ROOT.scrollIntoView({ block: 'start', behavior: M.calm() ? 'auto' : 'smooth' });
}

// what should not go up: too big, empty, already on the site, the same title twice, or exactly the same file twice
async function checkList() {
  TITLES = new Set();
  try {
    const l = await (await fetch(`${C.api}?action=catalogs`, { cache: 'no-store' })).json();
    if (Array.isArray(l)) l.forEach((c) => TITLES.add(key(c.title)));
  } catch { /* the team list below still helps */ }
  C.known().forEach((c) => TITLES.add(key(c.title)));
  const fresh = new Set(), seen = new Set(ROWS.filter((r) => r.checked && r.on).map((r) => key(r.title)));
  for (const r of ROWS) {
    if (r.state !== 'wait' || r.checked) continue;
    r.checked = true;
    if (r.file.size > MAX) { r.block = 'Too big: over 128 MB'; r.on = false; continue; }
    if (!r.file.size) { r.block = 'Empty file'; r.on = false; continue; }
    fresh.add(r);
    if (TITLES.has(key(r.title))) { r.on = false; r.note = 'Already on the site'; continue; }
    if (seen.has(key(r.title))) { r.on = false; r.note = 'Same title as another here'; continue; }
    seen.add(key(r.title));
  }
  // exactly the same file twice (same size, then the same fingerprint): one copy goes up. The one already on the
  // site (or already in the list) counts as the original, so dropping a folder again never sends a twin
  const bySize = new Map();
  ROWS.forEach((r) => { if (!r.block) { if (!bySize.has(r.file.size)) bySize.set(r.file.size, []); bySize.get(r.file.size).push(r); } });
  for (const same of bySize.values()) {
    if (same.length < 2 || !same.some((r) => fresh.has(r) && r.on)) continue;
    const sums = await Promise.all(same.map((r) => (r.sum = r.sum || digest(r.file))));
    const twins = new Map();
    same.forEach((r, i) => { if (sums[i]) { if (!twins.has(sums[i])) twins.set(sums[i], []); twins.get(sums[i]).push(r); } });
    for (const list of twins.values()) {
      if (list.length < 2) continue;
      const main = list.find((r) => r.state === 'done' || r.note === 'Already on the site') || list.find((r) => !fresh.has(r) && r.on)
        || list.find((r) => r.on) || list[0];
      list.forEach((r) => { if (r !== main && fresh.has(r) && r.on) { r.on = false; r.note = 'Same file as another'; r.tip = `Same file as “${main.title}”`; } });
    }
  }
}
async function digest(file) {
  try { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
  catch { return ''; }
}

// ---------- the list ----------
function catOptions(v) {
  const list = C.categories.some(([c]) => c === v) ? C.categories : [[v, v], ...C.categories];
  return list.map(([c, label]) => `<option value="${esc(c)}"${c === v ? ' selected' : ''}>${esc(label)}</option>`).join('');
}
function stHtml(r) {
  if (r.block) return `<span class="bk-chip bad note" title="${esc(r.block)}">${ic('circle-alert')}${esc(r.block)}</span>`;
  if (r.state === 'done') return `<a class="bk-chip ok" href="/?cat=${encodeURIComponent(r.cat.id)}" target="_blank" rel="noopener" title="Open its page">${ic('circle-check')}Live</a>`;
  if (r.state === 'up') return `<span class="bk-chip up" style="--p:${r.pct}%"><b>${r.pct < 100 ? `${r.pct}%` : 'Saving'}</b></span>`;
  if (r.state === 'cover') return `<span class="bk-chip up" style="--p:100%"><b>Cover</b></span>`;
  if (r.state === 'bad') return `<span class="bk-chip bad note" title="${esc(r.err)}">${ic('circle-alert')}${esc(r.err)}</span>`;
  if (r.on && needs(r)) return `<span class="bk-chip warn">${ic('circle-alert')}Needs ${needs(r)}</span>`;
  if (r.note) return `<span class="bk-chip note" title="${esc(r.tip || r.note)}">${esc(r.note)}</span>`;
  return r.on ? '<span class="bk-chip">Ready</span>' : '<span class="bk-chip">Left out</span>';
}
function rowHtml(r) {
  const lock = r.block || r.state === 'done' || r.state === 'up' || r.state === 'cover' ? ' disabled' : '';
  return `<div class="bk-row${r.on ? '' : ' off'}" data-k="${r.k}" data-st="${r.state}">
    <label class="bk-on"><input type="checkbox"${r.on ? ' checked' : ''}${lock} aria-label="Upload ${esc(r.title)}"></label>
    <input class="ju-inp" data-f="title" value="${esc(r.title)}"${lock} aria-label="Title" title="${esc(r.path)}">
    <input class="ju-inp" data-f="brand" list="brands" value="${esc(r.brand)}" placeholder="Brand"${lock} aria-label="Brand">
    <select class="ju-inp" data-f="category"${lock} aria-label="Category">${catOptions(r.category)}</select>
    <input class="ju-inp" data-f="badge" value="${esc(r.badge)}"${lock} aria-label="Label">
    <span class="bk-size">${mb(r.file.size)}</span>
    <span class="bk-st">${stHtml(r)}</span>
  </div>`;
}
function paint() {
  ROOT.innerHTML = `
    <div class="panel-head">
      <div><h2>Upload many at once</h2><p class="ju-muted">Each PDF's name is its title and its folder its brand. Check the list, change anything, untick what should not go up, then upload them all. Each one goes live with its own page, QR code and cover picture.</p></div>
      <div class="bk-acts"><button class="ju-btn sm" type="button" data-act="more">${ic('folder-open')}Add more</button><button class="ju-btn sm" type="button" data-act="close">${ic('x')}Close</button></div>
    </div>
    <div class="bk-sum" id="bkSum"></div>
    <div class="bk-tools">
      <label class="bk-all"><input type="checkbox" data-act="all"><span>All</span></label>
      <input class="ju-inp bk-find" type="search" data-act="find" placeholder="Find in the list" aria-label="Find in the list">
    </div>
    <div class="bk-list">
      <div class="bk-row bk-th" aria-hidden="true"><span></span><span>Title</span><span>Brand</span><span>Category</span><span>Label</span><span>Size</span><span>Status</span></div>
      ${ROWS.length ? ROWS.map(rowHtml).join('') : '<div class="empty">No PDFs in what was dropped.</div>'}
    </div>
    <div class="bk-foot">
      <div class="progress" id="bkProg" hidden><i></i></div>
      <p class="status" id="bkStatus" role="status" hidden></p>
      <div class="bk-go"><button class="ju-btn accent wide" type="button" data-act="go" id="bkGo"></button></div>
    </div>`;
  paintSum();
}
function paintRow(r) {
  const el = ROOT.querySelector(`.bk-row[data-k="${r.k}"]`);
  if (!el) return;
  el.dataset.st = r.state;
  el.classList.toggle('off', !r.on);
  $('.bk-st', el).innerHTML = stHtml(r);
  const lock = !!(r.block || r.state === 'done' || r.state === 'up' || r.state === 'cover');
  el.querySelectorAll('input, select').forEach((f) => { f.disabled = lock; });
}
function paintSum() {
  const sel = ROWS.filter(ready), bytes = sel.reduce((a, r) => a + r.file.size, 0);
  const done = ROWS.filter((r) => r.state === 'done').length, out = ROWS.filter((r) => !r.on && r.state !== 'done').length;
  const fix = sel.filter(needs).length, brands = new Set(sel.map((r) => r.brand.trim())).size;
  const sum = $('#bkSum', ROOT);
  if (sum) {
    sum.innerHTML = [
      `<span><b>${ROWS.length}</b> PDF${ROWS.length === 1 ? '' : 's'} found</span>`,
      sel.length ? `<span class="ju-pill">${sel.length} to upload · ${mb(bytes)} · ${brands} brand${brands === 1 ? '' : 's'}</span>` : '',
      out ? `<span class="ju-pill">${out} left out</span>` : '',
      fix ? `<span class="ju-pill warn">${fix} need${fix === 1 ? 's' : ''} a title or brand</span>` : '',
      done ? `<span class="ju-pill ok">${done} live</span>` : '',
      OTHERS ? `<span class="ju-muted">${OTHERS} file${OTHERS === 1 ? ' that is' : 's that are'} not PDFs left out</span>` : '',
    ].join('');
  }
  const all = $('[data-act="all"]', ROOT);
  if (all) {
    const can = ROWS.filter((r) => !r.block && r.state !== 'done');
    all.checked = can.length > 0 && can.every((r) => r.on);
    all.indeterminate = !all.checked && can.some((r) => r.on);
    all.disabled = !!(RUN && RUN.going);
  }
  const go = $('#bkGo', ROOT);
  if (!go) return;
  if (RUN && RUN.going) {
    go.disabled = RUN.pause;
    go.innerHTML = RUN.pause ? 'Pausing after the ones going up now…' : `${ic('pause')}Pause`;
    go.classList.remove('accent');
    return;
  }
  go.classList.add('accent');
  const failed = ROWS.filter((r) => r.state === 'bad' && r.on).length;
  go.disabled = !sel.length || fix > 0;
  go.innerHTML = failed && failed === sel.length ? `${ic('refresh-cw')}Try ${failed === 1 ? 'it' : `those ${failed}`} again`
    : sel.length ? `${ic('upload')}Upload ${sel.length} catalogue${sel.length === 1 ? '' : 's'} · ${mb(bytes)}`
    : done ? `${ic('circle-check')}All done` : `${ic('upload')}Nothing ticked to upload`;
}
function setStatus(kind, html) {
  const st = $('#bkStatus', ROOT);
  if (!st) return;
  st.hidden = !html;
  st.className = 'status ' + kind;
  st.innerHTML = (kind === 'ok' ? `<span class="ti">${icon('circle-check')}</span>` : kind === 'bad' ? `<span class="ti">${icon('circle-alert')}</span>` : '') + html;
}

// ---------- what the team does in the list ----------
function wire() {
  wired = true;
  const rowOf = (el) => ROWS[+(el.closest('.bk-row') || {}).dataset?.k];
  document.addEventListener('change', (e) => {
    if (!ROOT || !ROOT.contains(e.target)) return;
    const t = e.target;
    if (t.dataset.act === 'all') {
      ROWS.forEach((r) => { if (!r.block && r.state !== 'done' && r.state !== 'up' && r.state !== 'cover' && !rowHidden(r)) r.on = t.checked; });
      ROWS.forEach(paintRow);
      paintSum();
      return;
    }
    const r = rowOf(t);
    if (!r) return;
    if (t.type === 'checkbox') { r.on = t.checked; if (r.state === 'bad' && r.on) r.state = 'wait'; }
    else if (t.dataset.f) r[t.dataset.f] = t.value.trim();
    paintRow(r);
    paintSum();
  });
  document.addEventListener('input', (e) => {
    if (!ROOT || !ROOT.contains(e.target)) return;
    const t = e.target;
    if (t.dataset.act === 'find') { filter(t.value); return; }
    const r = rowOf(t);
    if (!r || !t.dataset.f || t.tagName === 'SELECT') return;
    r[t.dataset.f] = t.value;
    if (t.dataset.f === 'title') {   // a new title may or may not already be on the site
      if (TITLES.has(key(r.title))) r.note = 'Already on the site';
      else if (r.note === 'Already on the site') r.note = '';
    }
    $('.bk-st', t.closest('.bk-row')).innerHTML = stHtml(r);
    paintSum();
  });
  document.addEventListener('click', (e) => {
    if (!ROOT || !ROOT.contains(e.target)) return;
    const b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'INPUT') return;
    if (b.dataset.act === 'more') { if (RUN && RUN.going) C.toast('Please wait until these finish.'); else document.getElementById('folder').click(); }
    if (b.dataset.act === 'close') close();
    if (b.dataset.act === 'go') { if (RUN && RUN.going) { RUN.pause = true; paintSum(); } else start(); }
  });
  // closing the page in the middle would stop the uploads
  addEventListener('beforeunload', (e) => { if (RUN && RUN.going) { e.preventDefault(); e.returnValue = ''; } });
}
let FIND = '';
const rowHidden = (r) => !!FIND && ![r.title, r.brand, r.category, r.path].join(' ').toLowerCase().includes(FIND);
function filter(q) {
  FIND = q.trim().toLowerCase();
  ROWS.forEach((r) => { const el = ROOT.querySelector(`.bk-row[data-k="${r.k}"]`); if (el) el.hidden = rowHidden(r); });
}
function close() {
  if (RUN && RUN.going) { C.toast('Pause first, then close.'); return; }
  const any = ROWS.some((r) => r.state === 'done');
  ROWS = []; RUN = null; OTHERS = 0; FIND = '';
  ROOT.hidden = true;
  ROOT.innerHTML = '';
  C.shown(false);
  if (any) C.reload();
}

// ---------- upload them ----------
async function start() {
  ROWS.forEach((r) => { if (r.state === 'bad' && r.on) r.state = 'wait'; });
  const todo = ROWS.filter((r) => ready(r) && r.state === 'wait');
  if (!todo.length) return;
  RUN = { going: true, pause: false, signin: false, t0: performance.now(), n: todo.length, done: 0, failed: 0,
    total: todo.reduce((a, r) => a + r.file.size, 0), sent: 0, cur: new Map(), last: 0, lock: null };
  try { RUN.lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may still sleep */ }
  $('#bkProg', ROOT).hidden = false;
  paintSum();
  tick(true);
  const next = () => ROWS.find((r) => ready(r) && r.state === 'wait' && !r.taken);
  const worker = async () => {
    for (;;) {
      if (RUN.pause) return;
      const r = next();
      if (!r) return;
      r.taken = true;
      await sendRow(r);
      r.taken = false;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  RUN.going = false;
  try { await RUN.lock?.release(); } catch { /* fine */ }
  finish();
}
async function sendRow(r) {
  r.state = 'up'; r.pct = 0;
  paintRow(r);
  const title = r.title.trim();
  const fields = { title, brand: r.brand.trim(), category: r.category, badge: r.badge.trim(), description: describe(title), uploaded_by: '' };
  try {
    const { status, j } = await C.uploadInPieces(r.file, fields, (k) => {
      r.pct = k; RUN.cur.set(r, (r.file.size * k) / 100);
      const chip = ROOT.querySelector(`.bk-row[data-k="${r.k}"] .bk-chip.up`);
      if (chip) { chip.style.setProperty('--p', k + '%'); chip.firstElementChild.textContent = k < 100 ? `${k}%` : 'Saving'; }
      tick();
    });
    if (status === 401) throw Object.assign(new Error('signin'), { signin: true });
    if (!(status >= 200 && status < 300 && j && j.ok)) throw new Error((j && j.error) || 'The server did not take it');
    r.cat = j.catalog;
    RUN.cur.delete(r);
    RUN.sent += r.file.size;
    TITLES.add(key(title));
    r.state = 'cover';
    paintRow(r);
    tick(true);
    r.covered = await C.coverFor(r.file, r.cat.id);   // (without it the page still works, with a plain cover)
    r.state = 'done';
    RUN.done++;
  } catch (e) {
    RUN.cur.delete(r);
    if (e && e.signin) { RUN.signin = true; RUN.pause = true; r.state = 'wait'; }
    else {
      r.state = 'bad'; RUN.failed++; RUN.total -= r.file.size;
      r.err = e && e.message === 'network' ? 'No connection' : (e && e.message) || 'Did not go up';
    }
  }
  paintRow(r);
  paintSum();
  tick(true);
}
function tick(force) {
  if (!RUN || !ROOT) return;
  const now = performance.now();
  if (!force && now - RUN.last < 300) return;
  RUN.last = now;
  const bytes = RUN.sent + [...RUN.cur.values()].reduce((a, b) => a + b, 0);
  const k = RUN.total ? Math.min(100, (bytes / RUN.total) * 100) : 100;
  const bar = $('#bkProg i', ROOT);
  if (bar) bar.style.width = k.toFixed(1) + '%';
  if (!RUN.going) return;
  const secs = (now - RUN.t0) / 1000, rate = bytes / Math.max(secs, 1), rest = (RUN.total - bytes) / Math.max(rate, 1);
  const left = secs > 8 && bytes > 0 ? (rest < 90 ? ' · about a minute left' : ` · about ${Math.round(rest / 60)} min left`) : '';
  setStatus('', `${RUN.done} of ${RUN.n} live · ${mb(bytes)} of ${mb(RUN.total)} sent${left}. Keep this page open until it finishes.`);
}
function finish() {
  tick(true);
  C.reload();
  const done = ROWS.filter((r) => r.state === 'done').length, failed = ROWS.filter((r) => r.state === 'bad').length;
  const rest = ROWS.filter((r) => ready(r) && r.state === 'wait').length;
  setTimeout(() => { const p = $('#bkProg', ROOT); if (p && !rest) p.hidden = true; }, 900);
  if (RUN.signin) {
    C.signOut('Your sign-in ended during the uploads. Sign in again and drop the same folder: the ones already uploaded are left out.');
    return;
  }
  if (failed) setStatus('bad', `${RUN.done} went up, ${failed} did not (the reason is next to each). Check your connection, then press “Try again”.`);
  else if (rest) setStatus('', `Paused: ${RUN.done} of ${RUN.n} are live. Press the button to upload the other ${rest}.`);
  else setStatus('ok', `All ${done} are live on the site, each with its own page and QR code. <a class="lk" href="/" target="_blank" rel="noopener">Open the site</a>`);
  paintSum();
}

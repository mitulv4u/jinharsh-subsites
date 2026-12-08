// The Team Portal's side of visitor sign-in. The catalogue pages let anyone read the first pages; to read the rest or
// download, visitors sign in once (their name and mobile number; with their email and an emailed code once a mailbox is set): the hub's js/member.js and visitors.inc.php.
// Here, loaded the first time it is needed:
//   the "Signed-in visitors" list on the Visitors tab (who they are, how to reach them, what they opened; CSV too)
//   the "Visitor sign-in" settings (admins): on or off, how many pages are free, and the mailbox the emails come from
//   the thank-you emails: sent by the script in contact@jinharsh.com, which collects them from the hub every minute
import { icon } from '/hub/vendor/icons.js?v=3';
import * as M from '/hub/js/motion.js';

let X = null;   // from team.js: api, token(), toast, isAdmin(), signOut, config(), reload(), when, ago, setStatus
let LIST = null, FIND = '', SHOW = 40, fetched = 0, fetching = false, MAILER = null;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hue = (s) => { let h = 0; for (const c of String(s || 'J')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const istAgo = (ts) => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(String(ts || '')); return m ? (Date.now() - Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+05:30`)) / 1000 : Infinity; };
const dayOf = (ts) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(ts || '')); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : ''; };

export function initMembers(ctx) {
  X = ctx;
  panel();
  settings();
}

// a tab was opened ('analytics' = Visitors, or 'settings')
export function shown(tab) {
  if (tab === 'analytics') getList(Date.now() - fetched > 15000);
  if (tab === 'settings') { paintSettings(); getList(Date.now() - fetched > 15000); }
}
// the portal looked again (every few seconds): the settings follow, the list now and then
export function refresh() {
  paintSettings();
  const host = $('#members');
  if (host && !host.closest('[hidden]') && Date.now() - fetched > 60000) getList(true);
}

// ---------- the list ----------
function panel() {
  const host = $('#members');
  if (!host) return;
  host.hidden = false;
  host.innerHTML = `
    <div class="panel-head">
      <div><h2>Signed-in visitors <span class="m-count" id="mCount"></span></h2><p class="ju-muted">Everyone who signed in to read the catalogues: who they are, how to reach them, and what they opened. Newest first.</p></div>
      <button class="ju-btn sm" type="button" id="mCsv"><span class="ti">${icon('file-down')}</span>Download CSV</button>
    </div>
    <div class="filters"><label class="search"><span class="ti">${icon('search')}</span><input class="ju-inp" id="mFind" type="search" placeholder="Find a name, mobile, email, company…" autocomplete="off"><span class="sr">Find a visitor</span></label></div>
    <div class="rows m-rows" id="mRows"><div class="empty">Loading…</div></div>
    <button class="ju-btn sm ghost m-more" type="button" id="mMore" hidden>Show more</button>`;
  $('#mCsv').addEventListener('click', (e) => {
    M.nudgeDown(e.currentTarget.querySelector('.i'));
    location.href = `${X.api}?action=members&csv=1&token=${encodeURIComponent(X.token())}`;
  });
  let t = 0;
  $('#mFind').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { FIND = e.target.value.trim().toLowerCase(); SHOW = 40; paintList(); }, 150); });
  $('#mMore').addEventListener('click', () => { SHOW += 60; paintList(); });
}

async function getList(force) {
  if (fetching || (!force && LIST)) { if (LIST) paintList(); return; }
  fetching = true;
  try {
    const r = await fetch(`${X.api}?action=members`, { headers: { 'X-Team-Token': X.token() }, cache: 'no-store' });
    if (r.status === 401) { X.signOut('Your sign-in has ended. Please sign in again.'); return; }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.ok) throw new Error('list');
    const before = LIST ? LIST.length : -1;
    LIST = j.members || [];
    LIST.gate = !!j.gate;
    MAILER = j.mailer || null;
    fetched = Date.now();
    paintList();
    paintMailer();
    if (before >= 0 && LIST.length > before) X.toast(LIST.length - before === 1 ? 'A visitor just signed in' : `${LIST.length - before} visitors just signed in`);
  } catch {
    if (!LIST) $('#mRows').innerHTML = `<div class="empty"><span class="ti">${icon('circle-alert')}</span>Could not load the list. It will try again in a moment.</div>`;
  } finally { fetching = false; }
}

function paintList() {
  const rows = $('#mRows');
  if (!rows || !LIST) return;
  const count = $('#mCount');
  count.textContent = LIST.length ? String(LIST.length) : '';
  const list = FIND ? LIST.filter((v) => [v.name, v.email, v.company, v.phone, v.lastCat].join(' ').toLowerCase().includes(FIND)) : LIST;
  if (!list.length) {
    rows.innerHTML = `<div class="empty"><span class="ti">${icon('users')}</span>${FIND ? 'Nobody matches that.'
      : LIST.gate ? 'Nobody has signed in yet. Visitors who sign in to read a whole catalogue show up here.'
        : 'Visitor sign-in is off (Settings), so nobody is asked to sign in yet.'}</div>`;
    $('#mMore').hidden = true;
    return;
  }
  rows.innerHTML = `<div class="row hd"><span></span><span>Visitor</span><span>Company</span><span>Read</span><span>Last seen</span></div>` + list.slice(0, SHOW).map((v) => {
    // (a visitor who signed in with their mobile number has no email: the mobile is how to reach them)
    const tel = (p) => `<a class="lk" href="tel:${esc(p.replace(/[^\d+]/g, ''))}">${esc(p)}</a>`;
    const name = v.name || (v.email ? v.email.split('@')[0] : v.phone);
    // (the thank-you email, for visitors who typed their email: sent, or still waiting for the contact@ script)
    const ty = v.thanks_sent ? `<span class="m-ty ok" title="Thank-you email sent ${esc(dayOf(v.thanks_sent))}">${icon('check')}Thanked</span>`
      : v.thanked ? `<span class="m-ty" title="The thank-you email goes out within a minute or two">${icon('mail')}Thank-you on its way</span>` : '';
    const how = v.via === 'google' ? 'Signed in with Google' : v.via === 'mobile' ? 'Signed in with their mobile number' : v.checked ? 'Email checked with a code' : 'Email not checked';
    return `<div class="row">
      <span class="m-av" style="--h:${hue(v.email || v.phone)}" title="${esc(how)}">${esc(name.trim().charAt(0).toUpperCase() || '?')}${v.checked ? `<i class="m-tick">${icon('check')}</i>` : ''}</span>
      <div><span class="main">${esc(name)}${ty}</span><span class="sub">${v.email ? `<a class="lk" href="mailto:${esc(v.email)}">${esc(v.email)}</a>` : tel(v.phone)}</span></div>
      <div><span class="main${v.company ? '' : ' m-none'}">${esc(v.company || 'No company given')}</span><span class="sub">${v.phone && v.email ? tel(v.phone) : esc(how)}</span></div>
      <div><span class="main">${v.opened} opened${v.downloads ? ` · ${v.downloads} downloaded` : ''}</span><span class="sub" title="${esc(v.lastCat)}">${esc(v.lastCat || '')}</span></div>
      <div class="m-when"><span class="main">${X.ago(v.last)}</span><span class="sub">${v.signins > 1 ? `${v.signins} sign-ins · ` : ''}since ${esc(dayOf(v.first))}${v.no_mail ? ' · no emails' : ''}</span></div>
    </div>`;
  }).join('');
  const more = list.length - SHOW;
  $('#mMore').hidden = more <= 0;
  if (more > 0) $('#mMore').textContent = `Show more (${more} more)`;
}

// ---------- the settings (admins) ----------
function settings() {
  const host = $('#signinSet');
  if (!host) return;
  if (!X.isAdmin()) { host.hidden = true; return; }
  host.hidden = false;
  host.innerHTML = `
    <div class="panel-head"><div><h2>Visitor sign-in</h2><p class="ju-muted">Anyone can read the first pages of a catalogue. To read the rest or download it, visitors sign in once with their name and mobile number (while no mailbox is set below; once one is set, with their email instead, checked with an emailed code). You see who they are under Visitors.</p></div></div>
    <label class="m-switch"><input type="checkbox" id="sgOn"><span class="m-track" aria-hidden="true"><span class="m-knob"></span></span>
      <span><b>Ask visitors to sign in</b><small id="sgOnNote"></small></span></label>
    <label class="field"><span>Free pages before signing in</span><select class="ju-inp" id="sgFree">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n} ${n === 1 ? 'page' : 'pages'}</option>`).join('')}</select></label>
    <h3 class="m-h3">Emails to visitors</h3>
    <p class="ju-small ju-muted m-help">Sign-in codes and the catalogue emails go out from one of our Google mailboxes. Google asks for an <b>app password</b> for this (not the normal password): sign in to that mailbox's Google account, open <b>Security</b>, turn on <b>2-Step Verification</b>, then search for <b>App passwords</b> and make one named "Catalogue site". Paste its 16 letters below. (If App passwords is missing, the Google Workspace admin has to allow it.)</p>
    <div class="two">
      <label class="field"><span>Mailbox</span><input class="ju-inp" id="sgFrom" type="email" inputmode="email" placeholder="crm@jinharsh.com" autocomplete="off" spellcheck="false"></label>
      <label class="field"><span>Sender name</span><input class="ju-inp" id="sgName" placeholder="Jinharsh Industrial Solutions" autocomplete="off" maxlength="80"></label>
    </div>
    <label class="field"><span>App password <small id="sgPassNote"></small></span><input class="ju-inp" id="sgPass" type="password" autocomplete="new-password" placeholder="xxxx xxxx xxxx xxxx" spellcheck="false"></label>
    <div class="m-state" id="sgState"></div>
    <p class="status" id="sgStatus" role="status" hidden></p>
    <div class="m-btns">
      <button class="ju-btn primary" type="submit" id="sgSave"><span class="ti">${icon('check')}</span>Save</button>
      <button class="ju-btn" type="button" id="sgTest"><span class="ti">${icon('send')}</span>Send a test email</button>
    </div>
    <h3 class="m-h3">Thank-you emails</h3>
    <p class="ju-small ju-muted m-help">When a visitor types their email while signing in, they get one happy thank-you email (with the catalogue they opened, and our WhatsApp, phone and sales.gujarat@jinharsh.com). It goes out from <b>contact@jinharsh.com</b>, by a small script in that account that collects the waiting emails every minute. Each address gets it at most once a month.</p>
    <div class="m-state" id="sgThanks"><span class="ti">${icon('mail')}</span><span>Checking…</span></div>`;
  const onNote = () => { $('#sgOnNote').textContent = $('#sgOn').checked ? 'On: the first pages are free, then one sign-in opens everything.' : 'Off: every catalogue is open to everyone, with no sign-in.'; };
  $('#sgOn').addEventListener('change', onNote);
  host.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  host.addEventListener('click', (e) => { if (e.target.closest('[data-clear]')) save({ clear: true }); });
  $('#sgTest').addEventListener('click', test);
  paintSettings(true);
}

function paintSettings(first = false) {
  const host = $('#signinSet');
  if (!host || host.hidden) return;
  if (!first && document.activeElement && host.contains(document.activeElement) && document.activeElement.matches('input, select')) return;   // (not while typing)
  const c = X.config();
  $('#sgOn').checked = c.visitor_gate !== false;
  $('#sgFree').value = String(c.free_pages || 3);
  $('#sgFrom').value = c.mail_from || '';
  $('#sgName').value = c.mail_name || '';
  $('#sgOnNote').textContent = $('#sgOn').checked ? 'On: the first pages are free, then one sign-in opens everything.' : 'Off: every catalogue is open to everyone, with no sign-in.';
  $('#sgPassNote').innerHTML = c.mail_ready ? '(saved: type a new one only to replace it, or <button class="lk" type="button" data-clear>remove it</button>)' : '';
  $('#sgPass').placeholder = c.mail_ready ? '•••• •••• •••• ••••' : 'xxxx xxxx xxxx xxxx';
  $('#sgState').className = 'm-state' + (c.mail_ready ? ' on' : '');
  $('#sgState').innerHTML = c.mail_ready
    ? `<span class="ti">${icon('circle-check')}</span><span>Emails are on: codes and catalogues go out from <b>${esc(c.mail_from)}</b>. Press "Send a test email" to make sure it works.</span>`
    : `<span class="ti">${icon('mail')}</span><span>Emails are off until a mailbox and its app password are saved. Until then visitors get in with just their name and mobile number (nothing is checked), and no catalogue emails go out.</span>`;
  $('#sgTest').disabled = !c.mail_ready;
}

function paintMailer() {
  const el = $('#sgThanks');
  if (!el) return;
  const m = MAILER;
  if (!m) return;
  const quiet = m.on && istAgo(m.seen) > 15 * 60;
  el.className = 'm-state' + (m.on && !quiet && !m.error ? ' on' : '');
  const counts = `${m.sent} sent so far${m.waiting ? `, ${m.waiting} waiting` : ''}.`;
  el.innerHTML = !m.on
    ? `<span class="ti">${icon('mail')}</span><span>Not connected yet. Sign in to Google as <b>${esc(m.email)}</b>, open the script "Jinharsh thank-you mailer", pick <b>setup</b> at the top and press <b>Run</b> once (then <b>Allow</b>). A sample thank-you lands in that inbox when it works. Until then no thank-you emails go out.</span>`
    : quiet
      ? `<span class="ti">${icon('circle-alert')}</span><span>The script in <b>${esc(m.email)}</b> has not checked in since ${esc(m.seen ? X.ago(m.seen) : 'it was set up')}. Open it and run <b>setup</b> once more. ${esc(counts)}</span>`
      : m.error
        ? `<span class="ti">${icon('circle-alert')}</span><span>On, from <b>${esc(m.email)}</b>, but the last email had a problem: ${esc(m.error)}. ${esc(counts)}</span>`
        : `<span class="ti">${icon('circle-check')}</span><span>On: thank-you emails go out from <b>${esc(m.email)}</b> (last checked ${esc(X.ago(m.seen).replace('Just now', 'just now'))}). ${esc(counts)}</span>`;
}

async function save({ clear = false } = {}) {
  const st = $('#sgStatus'), btn = $('#sgSave');
  const from = $('#sgFrom').value.trim();
  if (from && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) { X.setStatus(st, 'bad', 'The mailbox address does not look right.'); $('#sgFrom').focus(); return; }
  const pass = $('#sgPass').value.replace(/\s+/g, '');
  if (pass && pass.length < 12) { X.setStatus(st, 'bad', 'An app password has 16 letters. Please paste the whole of it.'); $('#sgPass').focus(); return; }
  if (pass && !from) { X.setStatus(st, 'bad', 'Please add the mailbox the app password belongs to.'); $('#sgFrom').focus(); return; }
  const body = { visitor_gate: $('#sgOn').checked, free_pages: +$('#sgFree').value, mail_from: from, mail_name: $('#sgName').value.trim() };
  if (pass) body.mail_pass = pass;
  if (clear) body.mail_clear = true;
  btn.disabled = true;
  X.setStatus(st, '', 'Saving…');
  const r = await fetch(`${X.api}?action=save_config`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Team-Token': X.token() }, body: JSON.stringify(body) }).catch(() => null);
  btn.disabled = false;
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || !r.ok) { X.setStatus(st, 'bad', j.error || 'Could not save. Please try again.'); return; }
  $('#sgPass').value = '';
  X.setStatus(st, 'ok', clear ? 'Saved: the app password is removed, so no emails go out.' : pass && j.mail_ready ? 'Saved. Now press "Send a test email" to make sure it works.' : 'Saved');
  await X.reload();
  paintSettings(true);
}

async function test() {
  const st = $('#sgStatus'), btn = $('#sgTest');
  btn.disabled = true;
  X.setStatus(st, '', 'Sending a test email…');
  const r = await fetch(`${X.api}?action=mail_test`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Team-Token': X.token() }, body: '{}' }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  btn.disabled = false;
  if (r && r.ok && j.ok) X.setStatus(st, 'ok', `Sent to ${j.to}. Have a look in that inbox (and in Spam, the first time).`);
  else X.setStatus(st, 'bad', j.error || 'Could not send. Please try again.');
}

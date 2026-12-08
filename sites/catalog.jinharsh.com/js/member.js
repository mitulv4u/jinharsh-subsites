// Visitors sign in once to read whole catalogues (the catalogue hub only: tools/php-hub/member.js in the Jinharsh
// Catalogues app, copied in by build.mjs; the server side is the hub's visitors.inc.php). The first pages of every
// catalogue are free to read; one sign-in opens every page and the download. While the site has no mailbox it is just
// their name and mobile number (quick, for a busy exhibition stand); with a mailbox, their email and a 6-digit code we
// email them (and a copy of the catalogue in their email); or one tap with Google when that is set. Loaded by
// backend.js when needed.
//   info()                                   { gate, free, google, codes, me } (me: who is signed in here, or null)
//   ask({ from, code, title, why, pages, onTop })   the sign-in window; resolves true once they are in
//   line(el, { pages, code, title })         "Welcome back, Rakesh" or "The first 3 pages are free" under the buttons
import { icon } from '/hub/vendor/icons.js?v=3';
import * as M from './motion.js';
import { sparkle } from './particles.js';
import { openSheet, remember, visitor } from './visitor.js';

const API = '/hub/api.php?action=';
// its look (css/member.css), added to the page once
try {
  if (!document.querySelector('link[data-member]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = '/hub/css/member.css?v=1'; l.dataset.member = '1';
    document.head.appendChild(l);
  }
} catch {}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (t) => { try { JUI.toast(t); } catch {} };
const first = (n) => String(n || '').trim().split(/\s+/)[0] || 'there';
const centre = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
const okEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
// a mobile number as people type it: 10 digits (India), or with 0 / 91 / +91 in front, or + and a country code
const okMobile = (s) => {
  const d = String(s || '').replace(/\D/g, ''), plus = String(s || '').trim().startsWith('+');
  if (!plus && /^(0|91)?[6-9]\d{9}$/.test(d)) return true;
  return plus && (d.startsWith('91') ? /^91[6-9]\d{9}$/.test(d) : d.length >= 8 && d.length <= 15);
};

// what the page knows: is sign-in on, how many pages are free, and who is signed in on this device
const S = { gate: false, free: 3, google: '', codes: false, me: null };
let fresh = false;   // signed in on this page (a "welcome", not a "welcome back")
let ready = null;

async function call(action, body) {
  const r = await fetch(API + action, body === undefined ? { cache: 'no-store', credentials: 'same-origin' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) { const e = new Error(j.error || 'Something went wrong. Please try again.'); e.field = j.field || ''; throw e; }
  return j;
}
function setMe(me) {
  S.me = me && (me.email || me.phone) ? me : null;   // (signed in with their email, or with their mobile number)
  // (so a query, or anything else that asks, already has their details)
  if (S.me) remember({ name: S.me.name, company: S.me.company, email: /•/.test(S.me.email || '') ? '' : S.me.email, phone: S.me.phone });
  try { window.dispatchEvent(new CustomEvent('jh-member', { detail: S.me })); } catch {}
}

export function info() {
  if (ready) return ready;
  ready = (async () => {
    // "Open the catalogue" in one of our emails: the link signs them in on whatever phone or computer opens it
    const p = new URLSearchParams(location.search), ticket = p.get('v');
    if (ticket) {
      p.delete('v');
      try { history.replaceState(history.state, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash); } catch {}
      try { await call('visitor_link', { ticket }); } catch (e) { toast(e.message); }
    }
    try {
      const j = await call('visitor_me');
      Object.assign(S, { gate: !!j.gate, free: Math.max(1, +j.free || 3), google: String(j.google || ''), codes: !!j.codes });
      setMe(j.me);
    } catch {}   // (no answer: nobody is asked to sign in; our trouble must never lock them out)
    return S;
  })();
  return ready;
}

// ---------- "Continue with Google" (Google's own button, in a small window of theirs) ----------
let gisP = null, onCred = null;
function gis() {
  if (gisP) return gisP;
  gisP = new Promise((ok, no) => {
    const have = () => window.google && google.accounts && google.accounts.id;
    if (have()) return ok(google.accounts.id);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => (have() ? ok(google.accounts.id) : no(new Error('gis')));
    s.onerror = () => no(new Error('gis'));
    document.head.appendChild(s);
    setTimeout(() => no(new Error('slow')), 9000);
  }).then((id) => {
    id.initialize({ client_id: S.google, callback: (r) => { if (onCred) onCred(r); }, ux_mode: 'popup', auto_select: false,
      cancel_on_tap_outside: true, itp_support: true, context: 'signin' });
    return id;
  });
  gisP.catch(() => { gisP = null; });   // (tried again next time)
  return gisP;
}

// ---------- the sign-in window ----------
const HEADS = {
  read: (pages) => ['Enjoying it? Read every page',
    `Sign in once (it is free) and ${pages ? `all ${pages} pages open up` : 'the whole catalogue opens up'}, with the download and every other Jinharsh catalogue. It takes about ten seconds.`],
  download: () => ['Your copy is one step away',
    `Sign in once (it is free) and the download starts straight away.${S.codes ? ' We will also email you a copy, so it is always easy to find.' : ''}`],
  join: (pages) => ['Welcome to Jinharsh catalogues',
    `Sign in once (it is free) to read ${pages ? `all ${pages} pages of this one` : 'every catalogue'}${S.codes ? ', download them, and get copies in your email' : ' and download them'}.`],
};

export async function ask({ from = null, code = '', title = '', why = 'read', pages = 0, onTop = false } = {}) {
  await info();
  if (S.me) return true;
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; onCred = null; clearTimeout(auto); resolve(v); };
    let auto = 0;
    const [h, sub] = (HEADS[why] || HEADS.read)(pages);
    const s = openSheet(`
      <div class="ju-eyebrow m-eyebrow">${icon('badge-check')}Free, and only once</div>
      <h2 class="m-h">${esc(h)}</h2>
      <p class="ju-muted form-sub m-sub">${esc(sub)}</p>
      <div class="m-step"></div>`, { from, onTop, label: 'Sign in', onClose: () => finish(!!S.me) });
    s.sheet.classList.add('m-sheet');
    const $ = (q) => s.sheet.querySelector(q);
    const step = $('.m-step');
    const fail = (el, text) => { const err = step.querySelector('.form-err'); if (err) { err.textContent = text; err.hidden = false; } if (el) { M.shake(el); if (el.focus) el.focus(); } };
    const busy = (btn, on, label) => { if (!btn) return; if (on) { btn.dataset.was = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="m-spin" aria-hidden="true"></span>${esc(label)}`; } else { btn.disabled = false; if (btn.dataset.was) btn.innerHTML = btn.dataset.was; } };
    const swap = (fn) => M.resize(s.sheet, fn, 'gentle');
    const signedIn = (me) => { fresh = true; setMe(me); };   // (signed in just now: "Welcome", not "Welcome back")
    let who = { ...visitor() };

    // 1. Google, or their name and mobile number + their email if they like (no mailbox for codes: a thank-you email
    //    comes from contact@ instead) / their name and email (codes by email)
    function startView() {
      const byMobile = !S.codes;
      step.innerHTML = `
        ${S.google ? `<div class="m-google" aria-busy="true"><div class="m-gbtn"></div><span class="m-gwait">${icon('globe')}Loading Google sign-in…</span></div>
        <div class="m-or"><span>or use your ${byMobile ? 'mobile number' : 'email'}</span></div>` : ''}
        <form novalidate class="m-form">
          ${byMobile ? `<div class="two">
            <label class="field"><span>Your name</span><input class="ju-inp" name="name" autocomplete="name" maxlength="80" value="${esc(who.name)}" placeholder="e.g. Rakesh Shah"></label>
            <label class="field"><span>Mobile number</span><input class="ju-inp" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(who.phone)}" placeholder="98765 43210"></label>
          </div>
          <label class="field"><span>Email <i>(optional)</i></span><input class="ju-inp" name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc(/•/.test(who.email || '') ? '' : who.email)}" placeholder="you@company.com"></label>` : `<div class="two">
            <label class="field"><span>Your name</span><input class="ju-inp" name="name" autocomplete="name" maxlength="80" value="${esc(who.name)}" placeholder="e.g. Rakesh Shah"></label>
            <label class="field"><span>Email</span><input class="ju-inp" name="email" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc(who.email)}" placeholder="you@company.com"></label>
          </div>
          <div class="two">
            <label class="field"><span>Company</span><input class="ju-inp" name="company" autocomplete="organization" maxlength="120" value="${esc(who.company)}" placeholder="e.g. Tata Steel"></label>
            <label class="field"><span>Phone / WhatsApp <i>(if you like)</i></span><input class="ju-inp" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" value="${esc(who.phone)}"></label>
          </div>`}
          <label class="hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
          <p class="form-err" hidden></p>
          <button class="ju-btn accent m-go" type="submit">${S.codes ? `${icon('mail')}Email me a code` : `${icon('book-open')}Continue`}</button>
        </form>
        <p class="ju-small ju-muted form-note">${icon('lock')}Only our team sees your details, to help you with prices, stock and delivery. We never share them.</p>`;
      const form = step.querySelector('form'), btn = form.querySelector('.m-go');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(['name', 'email', 'company', 'phone', 'website'].filter((k) => form.elements[k]).map((k) => [k, (form.elements[k].value || '').trim()]));
        if (!f.name) return fail(form.elements.name, 'Please add your name, so we know who you are.');
        if (byMobile && !okMobile(f.phone)) return fail(form.elements.phone, 'Please check your mobile number.');
        if (byMobile && f.email && !okEmail(f.email)) return fail(form.elements.email, 'Please check your email address (or leave it empty).');
        if (!byMobile && !okEmail(f.email)) return fail(form.elements.email, 'Please check your email address.');
        who = { ...who, ...f };
        remember({ name: f.name, company: f.company, email: f.email, phone: f.phone });
        busy(btn, true, S.codes ? 'Sending your code…' : 'Opening…');
        try {
          const j = await call('visitor_start', { ...f, code });
          if (j.me) { signedIn(j.me); return doneView({ thanks: j.thanks ? f.email : '' }); }   // (no codes: straight in)
          codeView(j.email || f.email);
        } catch (ex) { busy(btn, false); fail(form.elements[ex.field] || null, ex.message); }
      });
      if (S.google) wireGoogle();
    }

    function wireGoogle() {
      const box = step.querySelector('.m-google'), slot = step.querySelector('.m-gbtn');
      const noGoogle = () => { box.remove(); const or = step.querySelector('.m-or'); if (or) or.remove(); };
      onCred = async (r) => {
        box.classList.add('busy');
        try {
          const j = await call('visitor_google', { credential: r.credential, code });
          signedIn(j.me);
          doneView({ more: !!j.ask_company });
        } catch (ex) { box.classList.remove('busy'); fail(null, ex.message); }
      };
      gis().then((id) => {
        if (!slot.isConnected) return;
        const dark = document.documentElement.classList.contains('dark');
        id.renderButton(slot, { type: 'standard', theme: dark ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', shape: 'pill',
          logo_alignment: 'center', width: Math.round(Math.max(220, Math.min(400, slot.clientWidth || 320))) });
        box.removeAttribute('aria-busy');
      }).catch(noGoogle);
    }

    // 2. the 6-digit code from their email
    function codeView(email) {
      swap(() => {
        $('.m-eyebrow').innerHTML = `${icon('mail')}Check your email`;
        $('.m-h').textContent = 'Your code is on its way';
        $('.m-sub').innerHTML = `We sent a 6-digit code to <b>${esc(email)}</b>. Type it here: it works for 15 minutes.`;
        step.innerHTML = `
          <form novalidate class="m-code">
            <input class="ju-inp m-pin" name="pin" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000000" aria-label="The 6-digit code" autofocus>
            <p class="form-err" hidden></p>
            <button class="ju-btn accent m-go" type="submit">${why === 'download' ? `${icon('arrow-down-to-line')}Download` : `${icon('book-open')}Open the catalogue`}</button>
          </form>
          <p class="ju-small ju-muted m-links">Not there? Look in Spam or Promotions. <button type="button" class="m-link" data-again>Send a new code</button> · <button type="button" class="m-link" data-back>Use a different email</button></p>`;
      });
      const form = step.querySelector('form'), pin = form.elements.pin, btn = form.querySelector('.m-go');
      setTimeout(() => { try { pin.focus(); } catch {} }, 60);
      pin.addEventListener('input', () => {
        const d = pin.value.replace(/\D/g, '').slice(0, 6);
        pin.value = d;
        if (d.length === 6) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
      });
      let sending = false;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (sending) return;
        const d = pin.value.replace(/\D/g, '');
        if (d.length !== 6) return fail(pin, 'The code has 6 digits. Please check the email.');
        sending = true; busy(btn, true, 'Checking…');
        try { const j = await call('visitor_verify', { email, pin: d, code }); signedIn(j.me); doneView(); }
        catch (ex) { sending = false; busy(btn, false); pin.select(); fail(pin, ex.message); }
      });
      step.querySelector('[data-again]').addEventListener('click', async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try {
          const j = await call('visitor_start', { ...who, code });
          if (j.me) { signedIn(j.me); return doneView(); }
          toast('A new code is on its way');
          pin.value = ''; pin.focus();
        } catch (ex) { fail(null, ex.message); }
        setTimeout(() => { b.disabled = false; }, 25000);
      });
      step.querySelector('[data-back]').addEventListener('click', () => swap(() => {
        $('.m-eyebrow').innerHTML = `${icon('badge-check')}Free, and only once`;
        $('.m-h').textContent = h; $('.m-sub').textContent = sub;
        startView();
      }));
    }

    // 3. in: a warm welcome, then on to what they wanted (after Google, one optional line: their company)
    function doneView({ more = false, thanks = '' } = {}) {
      const me = S.me || {};
      const mailed = !!(S.codes && code && me.checked);
      const goLabel = why === 'download' ? `${icon('arrow-down-to-line')}Download now` : why === 'read' ? `${icon('book-open')}Keep reading` : `${icon('check')}Done`;
      swap(() => {
        $('.m-eyebrow').innerHTML = `${icon('badge-check')}Signed in`;
        $('.m-h').textContent = `Welcome, ${first(me.name)}!`;
        $('.m-sub').textContent = 'Every Jinharsh catalogue is open to you now, on this device. Thank you for choosing us.';
        step.innerHTML = `
          <div class="sent m-done">
            <div class="sent-tick">${icon('circle-check', 'i-draw')}</div>
            ${mailed ? `<p class="m-mailed">${icon('mail')}<span>We have also emailed you ${title ? `<b>${esc(title)}</b>` : 'this catalogue'}, so it is always one tap away.</span></p>` : ''}
            ${thanks && !mailed ? `<p class="m-mailed">${icon('mail')}<span>A little thank-you is on its way to <b>${esc(thanks)}</b>. It arrives in about a minute.</span></p>` : ''}
            ${more ? `<form novalidate class="m-more">
              <p class="m-more-h">One small thing, if you like: where do you work?</p>
              <div class="two">
                <label class="field"><span>Company</span><input class="ju-inp" name="company" autocomplete="organization" maxlength="120" placeholder="e.g. Tata Steel"></label>
                <label class="field"><span>Phone / WhatsApp</span><input class="ju-inp" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30"></label>
              </div>
              <p class="ju-small ju-muted">It helps our team give you the right prices. You can leave it empty.</p>
            </form>` : ''}
            <div class="btns form-btns"><button class="ju-btn accent" type="button" data-go>${goLabel}</button></div>
          </div>`;
      });
      try { sparkle($('.sent-tick'), { n: 28 }); } catch {}
      const go = (ev) => {
        const f = $('.m-more');
        if (f) {
          const company = f.elements.company.value.trim(), phone = f.elements.phone.value.trim();
          if (company || phone) call('visitor_update', { company, phone }).then((j) => setMe(j.me)).catch(() => {});
        }
        finish(true);
        s.close(ev && ev.currentTarget ? centre(ev.currentTarget) : null);
      };
      $('[data-go]').addEventListener('click', go);
      if (more) $('.m-more').addEventListener('submit', (e) => { e.preventDefault(); go(); });
      else auto = setTimeout(() => { if (s.sheet.isConnected) go(); }, 2600);   // (on its own after a moment)
    }

    startView();
  });
}

// ---------- the line under a catalogue's buttons ----------
export function line(el, { pages = 0, code = '', title = '' } = {}) {
  if (!el) return;
  const paint = () => {
    if (S.me) {
      el.innerHTML = `${icon('circle-check')}<span>${fresh ? 'Welcome' : 'Welcome back'}, <b>${esc(first(S.me.name))}</b>. Every page is open to you.</span><button type="button" class="m-link" data-out>Not you?</button>`;
    } else if (S.gate) {
      // (a catalogue no longer than the free pages is all free to read: signing in is only for the download)
      el.innerHTML = pages > 0 && pages <= S.free
        ? `${icon('book-open')}<span>Free to read. <button type="button" class="m-link" data-in>Sign in once</button> to download it.</span>`
        : `${icon('book-open')}<span>The first ${S.free} ${S.free === 1 ? 'page is' : 'pages are'} free to read. <button type="button" class="m-link" data-in>Sign in once</button> to open ${pages ? `all ${pages}` : 'every page'} and download it.</span>`;
    } else el.innerHTML = '';
    el.hidden = !el.innerHTML;
  };
  info().then(paint);
  window.addEventListener('jh-member', paint);
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-in]')) ask({ from: e.target.closest('[data-in]'), code, title, why: 'join', pages });
    if (e.target.closest('[data-out]')) {
      try { await call('visitor_out', {}); } catch {}
      try { localStorage.removeItem('jd_visitor'); } catch {}
      fresh = false;
      setMe(null);
      toast('Signed out on this device');
    }
  });
}

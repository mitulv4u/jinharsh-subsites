// (Not used since Version 1.6: it played after the page was ready and held a scan up for about 2.5 seconds. Kept so it can come back.)
// A scanned QR code's welcome. The Jinharsh mark is on screen from the very first moment (the page puts it there
// itself, before anything else has loaded); then it shrinks into the middle of the very QR code that was scanned,
// the code turns over like a card and is the catalogue's cover, the catalogue's name rises underneath, and the
// cover glides into its place on the page. About two and a half seconds, once per visit, and only for a phone or
// tablet that arrived with no referrer (what a scanned code looks like). A tap anywhere skips it.
// Every step is guarded and a timer always ends it, so the page underneath is never held up or left hidden.
import { qrSvg } from './qr.js';
import { SPRING, play, rise, calm } from './motion.js';
import { esc } from './markup.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// (the page is not showing a catalogue after all, or the welcome is not wanted)
export function dropIntro() {
  const o = document.getElementById('scanIntro');
  if (o && !o.dataset.on) o.remove();
}

export async function playIntro({ doc, link, hero }) {
  const ov = document.getElementById('scanIntro');
  if (!ov || ov.dataset.on) return;
  ov.dataset.on = '1';
  try { sessionStorage.setItem('jh_intro', '1'); sessionStorage.setItem('jh_launch', '1'); } catch {}
  const fx = import('./launchfx.js').catch(() => null);   // (the glowing dots, ready for the moment the card turns over)
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(safety);
    try { if (hero) hero.style.visibility = ''; } catch {}
    ov.remove();
    window.__jhFx = 0;
  };
  const safety = setTimeout(finish, 7000);
  window.__jhFx = performance.now() + 4500;   // (other work waits for the welcome: site.js idle)
  // a tap anywhere: the welcome fades away and the page is there
  const skip = () => { if (!done) play(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).then(finish); };
  ov.addEventListener('pointerdown', skip, { once: true });
  try {
    if (calm() || !hero || !doc) { skip(); return; }
    // the cover picture is needed to turn over to (at most a second and a half more; without it, no welcome)
    // (a picture that has already arrived counts as ready: while the browser is still changing pages, decode() can wait)
    const there = () => !!(hero.complete && hero.naturalWidth);
    const ok = there() || await Promise.race([hero.decode ? hero.decode().then(() => true, there) : Promise.resolve(true), wait(1500).then(there)]);
    if (!ok || done) { skip(); return; }

    // the card is the size of the cover on the page (smaller if the screen is short), so it lands without a jump
    const to = hero.getBoundingClientRect();
    let W = to.width || 240, H = to.height || W * 1.414;
    const k = Math.min(1, (innerHeight * 0.56) / H, (innerWidth * 0.72) / W);
    W = Math.round(W * k); H = Math.round(H * k);
    const host = (() => { try { return new URL(link).host.replace(/^www\./, ''); } catch { return ''; } })();
    const meta = ['PDF', doc.pages ? `${doc.pages} ${doc.pages === 1 ? 'page' : 'pages'}` : ''].filter(Boolean).join(' · ');

    const stage = document.createElement('div');
    stage.className = 'si-stage';
    stage.innerHTML = `
      <div class="si-fly"><div class="si-card" style="width:${W}px;height:${H}px">
        <div class="si-face si-front">${qrSvg(link, { logo: true })}${host ? `<small>${esc(host)}</small>` : ''}</div>
        <div class="si-face si-back"><img src="${esc(hero.currentSrc || hero.src)}" alt=""></div>
      </div></div>
      <div class="si-text">${doc.brand ? `<div class="b">${esc(doc.brand)}</div>` : ''}<h2>${esc(doc.title)}</h2><p>${esc(meta)}</p></div>`;
    ov.appendChild(stage);
    const fly = stage.querySelector('.si-fly'), card = stage.querySelector('.si-card'), front = stage.querySelector('.si-front');
    const text = stage.querySelector('.si-text'), mark = ov.querySelector('.si-mark'), logo = front.querySelector('image');
    text.style.opacity = '0';

    // 1. the mark shrinks into the middle of the QR code, and the code grows out around it
    if (mark && logo) {
      const a = mark.getBoundingClientRect(), b = logo.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const t = `translate(${dx}px, ${dy}px) scale(${b.width / a.width})`;
      play(mark, [{ transform: 'none' }, { transform: t }], { duration: SPRING.smooth.duration, easing: SPRING.smooth.easing, fill: 'forwards' })
        .then(() => play(mark, [{ opacity: 1, transform: t }, { opacity: 0, transform: t }], { duration: 160, fill: 'forwards' }));
    } else if (mark) play(mark, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    play(fly, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: SPRING.snappy.duration, easing: SPRING.snappy.easing, delay: 60, fill: 'backwards' });
    const svg = front.querySelector('svg');
    if (svg) play(svg, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(72% at 50% 50%)' }], { duration: 640, easing: 'cubic-bezier(.2,.8,.2,1)', delay: 180, fill: 'backwards' });
    await wait(1100);
    if (done) return;

    // 2. the code turns over: it is the catalogue's cover (lifted a little while it turns), and the name rises
    card.style.transform = 'rotateY(180deg)';
    const turn = play(card, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { duration: SPRING.gentle.duration, easing: SPRING.gentle.easing });
    play(fly, [{ transform: 'none' }, { transform: 'scale(1.08)', offset: 0.4 }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.4,0,.2,1)' });
    // ...and as it turns, the code's own dots lift off the card and fly towards you, glowing
    fx.then((m) => { if (m && !done) m.burst(card, { svg, link }); });
    await wait(420);
    text.style.opacity = '';
    rise(text.children, { step: 80 });
    await turn;
    await wait(750);
    if (done) return;

    // 3. the cover glides into its place on the page; the page comes up around it
    const from = card.getBoundingClientRect(), end = hero.getBoundingClientRect();
    if (!end.width) { skip(); return; }
    hero.style.visibility = 'hidden';
    const t = `translate(${end.left + end.width / 2 - (from.left + from.width / 2)}px, ${end.top + end.height / 2 - (from.top + from.height / 2)}px) scale(${end.width / from.width})`;
    fly.style.transform = t;
    const glide = play(fly, [{ transform: 'none' }, { transform: t }], { duration: SPRING.smooth.duration, easing: SPRING.smooth.easing });
    play(ov.querySelector('.si-bg'), [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
    play(text, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(10px)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
    rise(document.querySelectorAll('.v-text > *'), { delay: 120, step: 50 });
    await glide;
    finish();
  } catch { finish(); }
}

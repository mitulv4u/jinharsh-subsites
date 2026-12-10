// How much the phone can take: decided at once when a page starts (it switches the frosted blur off on slower phones,
// html.lite in app.css), so it is its own small file. The grain effects (particles.js) load later and use it too.
// (Part of particles.js until 1.7.)
// ---------- how much the phone can take ----------
// Slower phones get lighter effects: about half the grains, and the see-through drawing layers at a lower
// resolution. Decided from what the phone says about itself (processor cores, memory, data saver) and from how
// smoothly the effects really run: if frames keep arriving late, everything after switches to the lighter kind,
// and the phone is remembered for a week. html.lite also turns off the frosted blur (see app.css).
// Budget Android phones often say "8 cores" and "4 GB", so an Android phone with a small screen resolution
// (720p class: at most 2 screen dots per CSS pixel) and at most 4 GB counts as slower too. And the first scrolls
// of a page are watched: if they stutter, the phone switches to the lighter kind straight away (watchScroll).
const LITE_KEY = 'jd-lite';
export const perf = { lite: false };
try {
  const nav = navigator, cores = nav.hardwareConcurrency || 8, mem = nav.deviceMemory || 8;
  const save = !!(nav.connection && nav.connection.saveData);
  const budget = /Android/i.test(nav.userAgent || '') && mem <= 4 && (window.devicePixelRatio || 1) <= 2;
  let seen = 0;
  try { seen = Number(localStorage.getItem(LITE_KEY)) || 0; } catch {}
  perf.lite = save || mem <= 3 || cores <= 4 || budget || Date.now() - seen < 7 * 864e5;
  if (perf.lite) document.documentElement.classList.add('lite');
} catch {}
export function goLite() {
  if (perf.lite) return;
  perf.lite = true;
  try { document.documentElement.classList.add('lite'); } catch {}
  try { localStorage.setItem(LITE_KEY, String(Date.now())); } catch {}
}
// every animation frame passes through here; 9 late frames (under 25 a second) out of 24 = a slow phone
let lastFrame = 0, frames = 0, late = 0;
export function frameCheck(now) {
  if (perf.lite || !now || now === lastFrame) return;
  const d = now - lastFrame;
  lastFrame = now;
  if (d > 250 || document.visibilityState !== 'visible') { frames = late = 0; return; } // asleep, not slow
  frames++;
  if (d > 40) late++;
  if (frames >= 24) { if (late >= 9) goLite(); frames = late = 0; }
}
// The first scrolls of a page, on a touch screen: frames are counted for a second; if a third of them come late
// (under about 30 a second), the phone is slower than it says and gets the lighter kind from now on (a week).
// Three looks at most per page; never in the background or while the page is still arriving.
(function watchScroll() {
  try {
    if (perf.lite || !matchMedia('(pointer: coarse)').matches) return;
    let looks = 0, busy = false;
    const look = () => {
      if (busy || perf.lite || looks >= 3 || document.visibilityState !== 'visible' || document.readyState !== 'complete') return;
      busy = true; looks++;
      let last = 0, n = 0, slow = 0;
      const t0 = performance.now();
      const step = (now) => {
        if (last) { const d = now - last; if (d < 250) { n++; if (d > 34) slow++; } }
        last = now;
        if (now - t0 < 1000) requestAnimationFrame(step);
        else { busy = false; if (n >= 12 && slow / n >= 0.33) goLite(); else if (n >= 12) looks = 3; }
      };
      requestAnimationFrame(step);
    };
    addEventListener('scroll', look, { passive: true });
  } catch {}
})();

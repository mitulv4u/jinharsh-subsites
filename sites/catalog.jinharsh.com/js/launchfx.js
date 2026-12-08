// The site's arrival: the page's own QR code, made of its little square dots, comes together where the eye is
// (the page's title, or the catalogue's cover), then the dots light up, warm orange and gold, and fly out towards
// you, growing as they come close, until they fill the screen and fade. For a scanned code it is the code on the
// card itself: as the card turns over to the cover, its dots lift off it and fly at you, glowing.
// Once, on the first page of a visit (motion.js firstArrival), and from the QR card in the scan welcome (scanintro.js).
// About two seconds on a see-through layer over the page: it can't be clicked, nothing waits for it, and it is taken
// away afterwards. Slower phones get about half the dots.
import { perf } from './particles.js';
import { makeQR } from './qr.js';

// the glow colours: JIS orange, amber, gold and a few white-hot ones
const HOT = [[249, 115, 22], [249, 115, 22], [234, 88, 12], [245, 158, 11], [251, 191, 36], [253, 224, 71], [255, 240, 214]];
const MARGIN = 4;          // the white border of a QR code, in squares (the dots sit inside it)
const FORM_MS = 420;       // the code comes together...
const HOLD_MS = 160;       // ...is seen for a moment...
const RIPPLE_MS = 380;     // ...and lifts off from the middle outwards
const END_MS = 2500;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;

// a soft round glow in one colour, drawn once and then stamped under every dot of that colour
function glowOf([r, g, b]) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},0.95)`);
  gr.addColorStop(0.22, `rgba(${r},${g},${b},0.5)`);
  gr.addColorStop(0.55, `rgba(${r},${g},${b},0.14)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return c;
}

// from: the element the code appears over (title or cover); opts.link: what the code says (the page's own link);
// opts.svg: a QR code already on screen (the scan welcome's card) to lift the dots off, instead of making one
export function burst(from, { link = '', svg = null } = {}) {
  try {
    const W = innerWidth, H = innerHeight;
    if (!W || !H) return;
    const dark = document.documentElement.classList.contains('dark');
    const q = makeQR(link || location.origin + '/', true);

    // where the code sits and how big one square is
    let cx = W / 2, cy = H / 2, k, onCard = false;
    const sr = svg && svg.getBoundingClientRect ? svg.getBoundingClientRect() : null;
    if (sr && sr.width) {
      onCard = true;
      k = sr.width / (q.n + MARGIN * 2);
      cx = sr.left + sr.width / 2; cy = sr.top + sr.height / 2;
    } else {
      const r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
      let size = Math.min(260, Math.min(W, H) * 0.6);
      if (r && r.width && r.bottom > 0 && r.top < H) {
        cx = r.left + r.width / 2; cy = r.top + r.height / 2;
        if (r.height > 120) size = Math.min(size, r.width * 0.78, r.height * 0.78);   // (a cover: stay inside it)
      }
      k = size / q.n;
    }
    // the code on the card is black on white; a code made on the page takes the page's ink (light in dark mode)
    const ink = onCard || !dark ? [17, 17, 19] : [236, 236, 240];

    // the dots: one per dark square, in 3D around the code's middle (z = 1 is the screen; smaller is nearer to you)
    const keep = perf.lite ? 0.55 : 1;
    const half = q.n / 2, maxD = Math.hypot(half, half);
    const dots = [];
    for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) {
      if (!q.dark(y, x) || (keep < 1 && Math.random() > keep)) continue;
      const X = (x + 0.5 - half) * k, Y = (y + 0.5 - half) * k;
      const d = Math.hypot(x + 0.5 - half, y + 0.5 - half) / maxD;
      const a = Math.random() * Math.PI * 2, drift = (0.15 + Math.random() * 0.55) * q.n * k;
      dots.push({
        X, Y,
        // a little way out from its place, so the flight is a burst and not just the code growing
        dx: Math.cos(a) * drift + X * (0.4 + Math.random() * 0.6), dy: Math.sin(a) * drift + Y * (0.4 + Math.random() * 0.6) - k * 6,
        z0: 2.2 + Math.random() * 2.2,                               // how far back it comes from while the code forms
        formAt: Math.random() * 140,
        go: (onCard ? 0 : FORM_MS + HOLD_MS) + d * RIPPLE_MS + Math.random() * 140,
        dur: 1000 + Math.random() * 450,
        zEnd: 0.07 + Math.random() * 0.12,
        hot: Math.floor(Math.random() * HOT.length),
      });
    }
    if (!dots.length) return;

    const dpr = Math.min(window.devicePixelRatio || 1, perf.lite ? 1 : 1.5);
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', zIndex: '2147483600', pointerEvents: 'none' });
    document.body.appendChild(cv);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const glows = HOT.map(glowOf);
    // on a dark page light adds up, like real glow; on a light page the glow is laid on softly
    const blend = dark ? 'lighter' : 'source-over';

    // the code on the card hands over to the dots the moment they take off
    const path = onCard ? svg.querySelector('path') : null;
    if (path) path.style.visibility = 'hidden';

    const t0 = performance.now();
    let raf = 0, ended = false;
    const end = () => {
      if (ended) return; ended = true;
      cancelAnimationFrame(raf); clearTimeout(safety);
      cv.remove();
    };
    const safety = setTimeout(end, END_MS + 900);

    const frame = (now) => {
      if (ended) return;
      const age = now - t0;
      g.clearRect(0, 0, W, H);
      let alive = false;
      for (const p of dots) {
        let z, ox = 0, oy = 0, heat = 0, alpha = 1;
        if (age < p.go) {
          // coming together (from further back) and waiting
          const u = onCard ? 1 : easeOut(clamp01((age - p.formAt) / (FORM_MS - 60)));
          z = 1 + (p.z0 - 1) * (1 - u);
          alpha = u;
          heat = onCard ? 0 : clamp01((age - FORM_MS) / (HOLD_MS + 200)) * 0.35;   // a first warm shimmer
        } else {
          const u = clamp01((age - p.go) / p.dur);
          if (u >= 1) continue;
          const e = easeIn(u);
          z = 1 - (1 - p.zEnd) * (0.15 * u + 0.85 * e);
          ox = p.dx * u; oy = p.dy * u + 30 * u * u;
          heat = Math.max(0.35, clamp01((age - p.go) / 220));
          alpha = u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1;
        }
        alive = true;
        if (alpha <= 0.01) continue;
        const sx = cx + (p.X + ox) / z, sy = cy + (p.Y + oy) / z;
        const s = Math.min(64, (k * 0.92) / z);
        if (sx < -s * 3 || sx > W + s * 3 || sy < -s * 3 || sy > H + s * 3) continue;
        const c = HOT[p.hot];
        // the glow around it
        if (heat > 0) {
          const gs = s * (3 + heat * 2.2);
          g.globalCompositeOperation = blend;
          g.globalAlpha = alpha * heat * (dark ? 0.9 : 0.75);
          g.drawImage(glows[p.hot], sx - gs / 2, sy - gs / 2, gs, gs);
        }
        // the dot itself: QR ink while it is part of the code, then glowing from inside (lighter in the middle)
        const mix = (i) => Math.round(ink[i] + ((c[i] + (255 - c[i]) * 0.45) - ink[i]) * heat);
        g.globalCompositeOperation = heat > 0.5 ? blend : 'source-over';
        g.globalAlpha = alpha;
        g.fillStyle = `rgb(${mix(0)},${mix(1)},${mix(2)})`;
        g.fillRect(sx - s / 2, sy - s / 2, s, s);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      if (alive && age < END_MS) raf = requestAnimationFrame(frame);
      else end();
    };
    raf = requestAnimationFrame(frame);
  } catch {}
}

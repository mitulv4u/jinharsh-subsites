// The site's arrival: a burst of little 3D blocks, like the bits that fly off a broken block in Minecraft. They start
// tiny and far away at the cover (or the page's title), tumble towards you, grow as they come close, and fly past the
// edges of the screen, falling a little as they go. For a scanned code they are the QR code's own black and white
// squares (with a few orange ones), bursting out as the code turns over.
// Once, on the first page of a visit (motion.js firstArrival), and from the QR card in the scan welcome (scanintro.js).
// About a second and a half on a see-through layer over the page: it can't be clicked, nothing waits for it, and it
// is taken away afterwards. Slower phones get half the blocks.
import { perf } from './particles.js';

// block colours: JIS orange, warm ambers and golds, with a few ink and white ones; for a QR code, its own black and white
const BRAND = [[234, 88, 12], [249, 115, 22], [245, 158, 11], [251, 191, 36], [253, 224, 71], [194, 65, 12], [20, 20, 22], [245, 245, 247]];
const QR = [[20, 20, 22], [20, 20, 22], [20, 20, 22], [250, 250, 250], [250, 250, 250], [234, 88, 12], [245, 158, 11]];

// the six faces of a cube: the corners (of -1..1) each face uses, and which way it faces
const C8 = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
const FACES = [
  { v: [0, 1, 2, 3], n: [0, 0, -1] }, { v: [5, 4, 7, 6], n: [0, 0, 1] },
  { v: [4, 0, 3, 7], n: [-1, 0, 0] }, { v: [1, 5, 6, 2], n: [1, 0, 0] },
  { v: [4, 5, 1, 0], n: [0, -1, 0] }, { v: [3, 2, 6, 7], n: [0, 1, 0] },
];
// light from the top left, in front (the way it travels): the top of a block is brightest, its underside darkest
const LIGHT = (() => { const l = [0.45, 0.8, 0.4], m = Math.hypot(...l); return l.map((x) => x / m); })();

function rotate(p, ax, ay) {
  const [x, y, z] = p;
  const cy = Math.cos(ay), sy = Math.sin(ay), x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
  const cx = Math.cos(ax), sx = Math.sin(ax);
  return [x1, y * cx - z1 * sx, y * sx + z1 * cx];
}

export function burst(from, { qr = false } = {}) {
  try {
    const w = innerWidth, h = innerHeight;
    if (!w || !h) return;
    let ox = w / 2, oy = h / 2;
    const r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
    if (r && r.width && r.bottom > 0 && r.top < h) { ox = r.left + r.width / 2; oy = r.top + r.height / 2; }
    const pal = qr ? QR : BRAND;
    const dpr = Math.min(window.devicePixelRatio || 1, perf.lite ? 1 : 1.5);
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: w + 'px', height: h + 'px', pointerEvents: 'none', zIndex: '2147483600' });
    const g = cv.getContext('2d');
    if (!g) return;
    g.scale(dpr, dpr);
    g.lineJoin = 'round';
    document.body.appendChild(cv);

    // each block: a direction out of the middle, how far away it starts (far = small, near the middle), its own size,
    // speed towards you and tumble; they set off over the first 0.35 s, so it is one burst
    const F = Math.max(w, h) * 0.55;
    const n = perf.lite ? 60 : 120;
    const B = Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2, d = 0.05 + Math.pow(Math.random(), 0.75) * 0.9;
      const z0 = 2.2 + Math.random() * 2.4, dur = 1000 + Math.random() * 650;
      return {
        x: Math.cos(a) * d, y: Math.sin(a) * d - 0.12, z0, v: (z0 - 0.22) / dur, born: Math.random() * 350, dur,
        s: 0.022 + Math.random() * 0.03, c: pal[(Math.random() * pal.length) | 0],
        ax: Math.random() * 6.3, ay: Math.random() * 6.3, sx: (Math.random() - 0.5) * 9, sy: (Math.random() - 0.5) * 9,
      };
    });
    const t0 = performance.now(), END = 350 + 1650;
    let gone = false;
    const stop = () => { if (gone) return; gone = true; cv.remove(); };
    setTimeout(stop, END + 900);   // (the safety timer: a paused tab still ends clean)

    const frame = (now) => {
      if (gone) return;
      const t = now - t0;
      g.clearRect(0, 0, w, h);
      const fadeAll = t > END - 300 ? Math.max(0, (END - t) / 300) : 1;
      const draw = [];
      let live = 0;
      for (const b of B) {
        const age = t - b.born;
        if (age < 0) { live++; continue; }
        if (age > b.dur) continue;
        const z = b.z0 - b.v * age;
        const sec = age / 1000;
        const y = b.y + 0.32 * sec * sec;   // a little gravity
        const px = ox + (b.x / z) * F, py = oy + (y / z) * F, half = (b.s / z) * F;
        if (px < -half * 2 || px > w + half * 2 || py < -half * 2 || py > h + half * 2) continue;
        live++;
        const al = Math.min(1, age / 120) * fadeAll * (z < 0.5 ? Math.max(0, (z - 0.22) / 0.28) : 1);
        if (al > 0.02) draw.push({ b, x: b.x, y, z, al, ax: b.ax + b.sx * sec, ay: b.ay + b.sy * sec });
      }
      // far blocks first, so the near ones cover them
      draw.sort((p, q) => q.z - p.z);
      for (const d of draw) {
        const { b } = d, s = b.s;
        const pts = C8.map((c) => {
          const [rx, ry, rz] = rotate([c[0] * s, c[1] * s, c[2] * s], d.ax, d.ay);
          const zz = Math.max(0.05, d.z + rz);
          return [ox + ((d.x + rx) / zz) * F, oy + ((d.y + ry) / zz) * F];
        });
        for (const f of FACES) {
          const nn = rotate(f.n, d.ax, d.ay);
          // only the faces turned towards you (the face's direction against the line from your eye to the block)
          if (nn[0] * d.x + nn[1] * d.y + nn[2] * d.z >= 0) continue;
          const lit = 0.55 + 0.45 * Math.max(0, -(nn[0] * LIGHT[0] + nn[1] * LIGHT[1] + nn[2] * LIGHT[2]));
          const [cr, cg, cb] = b.c;
          g.fillStyle = `rgba(${(cr * lit) | 0},${(cg * lit) | 0},${(cb * lit) | 0},${d.al.toFixed(3)})`;
          g.beginPath();
          const v = f.v;
          g.moveTo(pts[v[0]][0], pts[v[0]][1]);
          g.lineTo(pts[v[1]][0], pts[v[1]][1]);
          g.lineTo(pts[v[2]][0], pts[v[2]][1]);
          g.lineTo(pts[v[3]][0], pts[v[3]][1]);
          g.closePath();
          g.fill();
        }
      }
      if (!live || t > END) { stop(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch {}
}

// The grain effects (particles.js) and the QR maker (qr.js with vendor/qrcode.js): about 50 KB that no page needs
// before it is drawn. On a slow line every KB before the first picture costs time, so since 1.7 they load just after
// the page is there (warmFx, once it has settled) or at the first tap that needs them, whichever comes first.
// The effects are only ever decoration: if they are not there yet, or fail to load, nothing else waits or breaks.
let P = null, Q = null;
export const loadFx = () => (P ||= import('./particles.js'));
export const loadQr = () => (Q ||= import('./qr.js'));
const later = (name) => (...args) => { loadFx().then((m) => m[name](...args)).catch(() => {}); };
export const swallow = later('swallow');
export const sparkle = later('sparkle');
export const pourInto = later('pourInto');
export const assemble = later('assemble');
export const enableHoverScatter = later('enableHoverScatter');
export const warmFx = () => { loadFx().catch(() => {}); loadQr().catch(() => {}); };

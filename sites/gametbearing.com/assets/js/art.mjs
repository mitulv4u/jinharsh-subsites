// Precision engineering cross-section & isometric SVG icons for GAMET Bearing Types.
// Animated elements (.a-swing, .a-drawer, .a-line, .a-buzz, .a-star) animate smoothly on tile hover.

const s = 'stroke-linecap="round" stroke-linejoin="round"';

const ART = {
  // Plain — Single Row: outer cup + tapered rollers & hollow cage
  plain: `<svg viewBox="0 0 180 120" ${s} aria-hidden="true">
    <g transform="translate(22 14)">
      <rect x="18" y="8" width="100" height="18" rx="4" fill="#334155"/>
      <path d="M22 26L114 34V42H22Z" fill="#94a3b8"/>
      <g class="a-buzz">
        <polygon points="34,34 62,38 58,56 30,54" fill="#2563eb"/>
        <polygon points="74,38 102,42 98,58 70,56" fill="#3b82f6"/>
        <circle cx="46" cy="46" r="4" fill="#eff6ff"/>
        <circle cx="86" cy="48" r="4" fill="#eff6ff"/>
      </g>
      <path d="M18 62H118V84Q118 88 114 88H22Q18 88 18 84Z" fill="#1e293b"/>
      <path class="a-line" d="M10 48H126" stroke="#60a5fa" stroke-width="2.5" stroke-dasharray="5 4"/>
    </g>
  </svg>`,

  // Type C — Flanged Single Row: integral outer cup locating flange highlighted in cobalt
  type_c: `<svg viewBox="0 0 180 120" ${s} aria-hidden="true">
    <g transform="translate(22 12)">
      <path d="M16 6H34V28H116V14H34" fill="#1d4ed8"/>
      <rect class="a-drawer" style="--i:0" x="12" y="4" width="18" height="36" rx="3" fill="#2563eb"/>
      <rect x="30" y="12" width="88" height="16" rx="3" fill="#334155"/>
      <polygon points="38,32 98,38 94,56 34,52" fill="#60a5fa"/>
      <circle cx="66" cy="44" r="4.5" fill="#fff"/>
      <rect x="24" y="60" width="94" height="26" rx="4" fill="#1e293b"/>
      <path d="M30 73H112" stroke="#475569" stroke-width="3"/>
    </g>
  </svg>`,

  // Type G — Double Row Flanged: opposed twin tapered roller rows + locating flange
  type_g: `<svg viewBox="0 0 180 120" ${s} aria-hidden="true">
    <g transform="translate(16 12)">
      <rect class="a-drawer" style="--i:0" x="10" y="4" width="16" height="40" rx="3" fill="#2563eb"/>
      <rect x="26" y="10" width="112" height="16" rx="3" fill="#334155"/>
      <g class="a-buzz">
        <polygon points="34,32 72,38 68,54 32,50" fill="#2563eb"/>
        <polygon points="130,32 92,38 96,54 132,50" fill="#3b82f6"/>
        <rect x="76" y="34" width="12" height="20" rx="2" fill="#93c5fd"/>
      </g>
      <rect x="24" y="60" width="116" height="26" rx="4" fill="#1e293b"/>
      <path d="M32 73H132" stroke="#60a5fa" stroke-width="2.5"/>
    </g>
  </svg>`,

  // Type H — Double Row Plain: opposed twin rows in heavy plain outer ring
  type_h: `<svg viewBox="0 0 180 120" ${s} aria-hidden="true">
    <g transform="translate(18 14)">
      <rect x="16" y="8" width="112" height="18" rx="4" fill="#1e293b"/>
      <path d="M24 14H120" stroke="#64748b" stroke-width="3"/>
      <g class="a-buzz">
        <polygon points="28,32 66,38 62,54 26,50" fill="#2563eb"/>
        <polygon points="116,32 78,38 82,54 118,50" fill="#2563eb"/>
        <circle cx="46" cy="43" r="3.5" fill="#fff"/>
        <circle cx="98" cy="43" r="3.5" fill="#fff"/>
      </g>
      <rect x="16" y="60" width="112" height="24" rx="4" fill="#334155"/>
      <path class="a-line" d="M8 44H136" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="6 4"/>
    </g>
  </svg>`,

  // Type P — Spring Preloaded: precision coil preload springs + flanged raceway
  type_p: `<svg viewBox="0 0 180 120" ${s} aria-hidden="true">
    <g transform="translate(16 12)">
      <rect x="14" y="8" width="118" height="16" rx="4" fill="#1e293b"/>
      <g class="a-drawer" style="--i:1">
        <path d="M22 32Q27 24 32 32T42 32T52 32T62 32" fill="none" stroke="#2563eb" stroke-width="4"/>
        <path d="M22 48Q27 40 32 48T42 48T52 48T62 48" fill="none" stroke="#3b82f6" stroke-width="4"/>
      </g>
      <polygon points="74,30 122,36 118,54 70,50" fill="#2563eb"/>
      <circle cx="96" cy="42" r="4" fill="#eff6ff"/>
      <rect x="14" y="60" width="118" height="25" rx="4" fill="#334155"/>
      <circle class="a-twinkle" style="--i:0" cx="138" cy="22" r="4" fill="#60a5fa"/>
    </g>
  </svg>`,

  bearing: `<svg viewBox="0 0 180 120" ${s} aria-hidden="true">
    <circle cx="90" cy="60" r="42" fill="none" stroke="#1e293b" stroke-width="12"/>
    <circle cx="90" cy="60" r="28" fill="none" stroke="#2563eb" stroke-width="6" stroke-dasharray="10 8"/>
    <circle cx="90" cy="60" r="16" fill="none" stroke="#64748b" stroke-width="8"/>
  </svg>`
};

export function art(key) {
  return ART[key] || ART.bearing;
}

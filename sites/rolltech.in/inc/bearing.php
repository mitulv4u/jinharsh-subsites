<?php
// A mounted (pillow block) bearing drawn as separate parts, so a page can spin it and take it apart.
// Every part uses the same 600 × 600 drawing with the bearing centre at (300, 280), so parts line up when stacked.
// Print rt_bearing_sprite() once per page, then rt_part('housing') etc. wherever a part is shown.

function rt_bearing_sprite(): string
{
    // 12 balls on a 84 px pitch circle
    $balls = '';
    for ($k = 0; $k < 12; $k++) {
        $a = deg2rad($k * 30);
        $balls .= sprintf('<circle cx="%.2f" cy="%.2f" r="11.5" fill="url(#rt-g-ball)" stroke="#2f343a" stroke-width=".8"/>', 300 + 84 * cos($a), 280 + 84 * sin($a));
    }
    // 14 tapered rollers (Type E) and 14 barrel rollers (S-2000), each lying along the radius
    $taper = $barrel = '';
    for ($k = 0; $k < 14; $k++) {
        $deg = $k * 360 / 14; $a = deg2rad($deg);
        $t = sprintf('translate(%.2f %.2f) rotate(%.2f)', 300 + 84 * cos($a), 280 + 84 * sin($a), $deg);
        $taper .= '<path transform="' . $t . '" d="M-12 -5.2L12 -7.6V7.6L-12 5.2Z" fill="url(#rt-g-steel2)" stroke="#2f343a" stroke-width=".8"/>';
        $barrel .= '<ellipse transform="' . $t . '" rx="12" ry="7.2" fill="url(#rt-g-ball)" stroke="#2f343a" stroke-width=".8"/>';
    }
    return <<<SVG
<svg class="rt-sprite" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="rt-g-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9447"/><stop offset=".45" stop-color="#ff6b00"/><stop offset="1" stop-color="#c84a00"/></linearGradient>
    <linearGradient id="rt-g-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".5" stop-color="#aeb6be"/><stop offset="1" stop-color="#646d77"/></linearGradient>
    <linearGradient id="rt-g-steel2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset=".55" stop-color="#a3acb5"/><stop offset="1" stop-color="#5d666f"/></linearGradient>
    <linearGradient id="rt-g-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0cd7a"/><stop offset=".5" stop-color="#bf8c3e"/><stop offset="1" stop-color="#7f561d"/></linearGradient>
    <radialGradient id="rt-g-ball" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".28" stop-color="#e2e6ea"/><stop offset=".72" stop-color="#8e979f"/><stop offset="1" stop-color="#474e55"/></radialGradient>
    <radialGradient id="rt-g-shaft" cx=".4" cy=".34" r=".8"><stop offset="0" stop-color="#a6aeb7"/><stop offset=".6" stop-color="#5a626b"/><stop offset="1" stop-color="#30353b"/></radialGradient>
  </defs>

  <symbol id="rt-p-housing" viewBox="0 0 600 600">
    <path fill="url(#rt-g-or)" fill-rule="evenodd" stroke="#7a2e00" stroke-width="1.5" d="M50 484V448q0-8 8-8h54c14-8 26-48 28.3-101.9A170 170 0 1 1 459.7 338.1C462 392 474 432 488 440h54q8 0 8 8v36q0 8-8 8H58q-8 0-8-8zM418 280a118 118 0 1 0-236 0 118 118 0 1 0 236 0z"/>
    <path d="M56 449H544" stroke="rgba(0,0,0,.28)" stroke-width="2" fill="none"/>
    <path d="M56 451.5H544" stroke="rgba(255,255,255,.2)" stroke-width="1.2" fill="none"/>
    <circle cx="300" cy="280" r="150" fill="none" stroke="rgba(255,255,255,.24)" stroke-width="2"/>
    <circle cx="300" cy="280" r="147.5" fill="none" stroke="rgba(0,0,0,.16)" stroke-width="2"/>
    <circle cx="300" cy="280" r="122.5" fill="none" stroke="rgba(0,0,0,.34)" stroke-width="9"/>
    <circle cx="300" cy="280" r="168" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="2" pathLength="100" stroke-dasharray="24 76" transform="rotate(192 300 280)"/>
    <g fill="url(#rt-g-steel)" stroke="#3b4148" stroke-width="1">
      <rect x="64" y="433" width="32" height="7" rx="1.5"/><rect x="68" y="414" width="24" height="19" rx="1.5"/><rect x="74" y="404" width="12" height="10" rx="2"/>
      <rect x="504" y="433" width="32" height="7" rx="1.5"/><rect x="508" y="414" width="24" height="19" rx="1.5"/><rect x="514" y="404" width="12" height="10" rx="2"/>
      <rect x="286" y="96" width="28" height="16" rx="2"/><rect x="294" y="87" width="12" height="10" rx="1.5"/><circle cx="300" cy="82" r="7"/>
    </g>
    <path d="M76 414v19M84 414v19M516 414v19M524 414v19M295 96v16M305 96v16" stroke="rgba(0,0,0,.28)" stroke-width="1.2" fill="none"/>
  </symbol>

  <symbol id="rt-p-outer" viewBox="0 0 600 600">
    <path fill="url(#rt-g-steel)" fill-rule="evenodd" stroke="#3b4148" stroke-width="1.2" d="M418 280a118 118 0 1 0-236 0 118 118 0 1 0 236 0zM396 280a96 96 0 1 0-192 0 96 96 0 1 0 192 0z"/>
    <circle cx="300" cy="280" r="115.5" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.2"/>
    <circle cx="300" cy="280" r="99.5" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="3"/>
  </symbol>

  <symbol id="rt-p-cage" viewBox="0 0 600 600">
    <circle cx="300" cy="280" r="84" fill="none" stroke="url(#rt-g-brass)" stroke-width="10"/>
    <circle cx="300" cy="280" r="78.5" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1"/>
    <circle cx="300" cy="280" r="89.5" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1"/>
    {$balls}
  </symbol>

  <symbol id="rt-p-cage-t" viewBox="0 0 600 600">
    <circle cx="300" cy="280" r="84" fill="none" stroke="url(#rt-g-brass)" stroke-width="10"/>
    {$taper}
  </symbol>

  <symbol id="rt-p-cage-s" viewBox="0 0 600 600">
    <circle cx="300" cy="280" r="84" fill="none" stroke="url(#rt-g-brass)" stroke-width="10"/>
    {$barrel}
  </symbol>

  <symbol id="rt-p-inner" viewBox="0 0 600 600">
    <path fill="url(#rt-g-steel2)" fill-rule="evenodd" stroke="#3b4148" stroke-width="1.2" d="M372 280a72 72 0 1 0-144 0 72 72 0 1 0 144 0zM352 280a52 52 0 1 0-104 0 52 52 0 1 0 104 0z"/>
    <circle cx="300" cy="280" r="69" fill="none" stroke="rgba(0,0,0,.26)" stroke-width="2.5"/>
    <circle cx="331" cy="226.3" r="5.5" fill="#23272c"/><circle cx="331" cy="226.3" r="2.2" fill="#0d0f11"/>
    <circle cx="269" cy="226.3" r="5.5" fill="#23272c"/><circle cx="269" cy="226.3" r="2.2" fill="#0d0f11"/>
  </symbol>

  <symbol id="rt-p-shaft" viewBox="0 0 600 600">
    <circle cx="300" cy="280" r="52" fill="url(#rt-g-shaft)" stroke="#1d2126" stroke-width="1.2"/>
    <circle cx="300" cy="280" r="47" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/>
    <circle cx="300" cy="280" r="31" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1"/>
    <circle cx="300" cy="280" r="19" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="1"/>
    <path d="M292 228h16v15h-16z" fill="#15181c"/>
    <circle cx="300" cy="280" r="4" fill="#15181c"/>
  </symbol>
</svg>
SVG;
}

function rt_part(string $id): string
{
    return '<svg class="rt-part__svg" viewBox="0 0 600 600" aria-hidden="true" focusable="false"><use href="#rt-p-' . htmlspecialchars($id, ENT_QUOTES) . '"/></svg>';
}

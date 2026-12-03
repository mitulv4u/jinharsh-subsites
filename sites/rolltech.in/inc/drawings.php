<?php
// Line drawings for the product sheets, in the same "engineering drawing" style as the home page.
// Each drawing is 480 × 360. Parts with class rt-dr__rot turn, rt-dr__slide / rt-dr__pulse move in a loop;
// the loops pause when their section is off screen (see .is-off in assets/rt.css).
// Mounted bearings reuse the bearing sprite from inc/bearing.php (rt_bearing_sprite() must be printed on the page).

require_once __DIR__ . '/bearing.php';

// The outline shared by two circles and the band that joins them (a gearbox casting seen from the front).
function rt_dr_hull(array $a, array $b): string
{
    [$x1, $y1, $r1] = $a; [$x2, $y2, $r2] = $b;
    $dx = $x2 - $x1; $dy = $y2 - $y1; $d = sqrt($dx * $dx + $dy * $dy);
    $t = atan2($dy, $dx); $p = acos(($r1 - $r2) / $d);
    $pt = function ($x, $y, $r, $ang) { return sprintf('%.1f %.1f', $x + $r * cos($ang), $y + $r * sin($ang)); };
    return 'M' . $pt($x1, $y1, $r1, $t + $p) . 'L' . $pt($x2, $y2, $r2, $t + $p) . 'L' . $pt($x2, $y2, $r2, $t - $p) . 'L' . $pt($x1, $y1, $r1, $t - $p) . 'Z';
}

function rt_dr_bolts(float $cx, float $cy, float $r, int $n, float $start = 0, float $size = 4.5): string
{
    $o = '';
    for ($k = 0; $k < $n; $k++) {
        $a = deg2rad($start + $k * 360 / $n);
        $o .= sprintf('<circle cx="%.1f" cy="%.1f" r="%.1f"/>', $cx + $r * cos($a), $cy + $r * sin($a), $size);
    }
    return $o;
}

function rt_drawing(string $kind, string $label = ''): string
{
    $title = htmlspecialchars($label, ENT_QUOTES);
    $open = '<svg class="rt-dr" viewBox="0 0 480 360" role="img" aria-label="' . $title . ' drawing" focusable="false">';
    switch ($kind) {

    case 'reducer': // Torque-Arm II, shaft-mount reducer seen from the front
        $hull = rt_dr_hull([262, 160, 118], [128, 246, 58]);
        $bA = rt_dr_bolts(262, 160, 104, 12, 8);
        $bB = rt_dr_bolts(128, 246, 44, 6, 100, 3.6);
        return $open . <<<SVG
  <g class="rt-dr__cl"><path d="M262 18V326M108 160H416M128 196v100M80 246h96"/></g>
  <g class="rt-dr__body">
    <circle cx="262" cy="160" r="118"/><circle cx="128" cy="246" r="58"/><path d="{$hull}"/>
  </g>
  <g class="rt-dr__fill"><circle cx="262" cy="160" r="118"/><circle cx="128" cy="246" r="58"/><path d="{$hull}"/></g>
  <circle class="rt-dr__line" cx="262" cy="160" r="96"/>
  <g class="rt-dr__bolt">{$bA}{$bB}</g>
  <path class="rt-dr__acc" d="M350 236l70 58a10 10 0 0 1-12 16l-74-56z"/>
  <circle class="rt-dr__steel" cx="418" cy="304" r="9"/>
  <circle class="rt-dr__acc" cx="262" cy="160" r="56"/>
  <circle class="rt-dr__hole" cx="262" cy="160" r="30"/>
  <g class="rt-dr__rot"><circle cx="262" cy="160" r="30" fill="none" stroke="none"/><rect class="rt-dr__key" x="255" y="125" width="14" height="10" rx="1.5"/><path class="rt-dr__tick" d="M262 136v8M262 176v8M238 160h8M278 160h8"/></g>
  <circle class="rt-dr__steel" cx="128" cy="246" r="17"/>
  <g class="rt-dr__rot rt-dr__rot--fast"><circle cx="128" cy="246" r="17" fill="none" stroke="none"/><rect class="rt-dr__key" x="124" y="230" width="8" height="6" rx="1"/></g>
  <g class="rt-dr__dim"><path d="M144 34H380M144 28v12M380 28v12"/><path class="rt-dr__ar" d="M144 34l10-4v8zM380 34l-10-4v8z"/><text x="262" y="24">TWIN TAPER BUSHING</text></g>
</svg>
SVG;

    case 'gearmotor': // Quantis in-line helical gearmotor, side view
        $fins = '';
        for ($x = 62; $x <= 196; $x += 11) $fins .= "M{$x} 120V240";
        return $open . <<<SVG
  <g class="rt-dr__cl"><path d="M14 180H470"/></g>
  <path class="rt-dr__body" d="M40 118q-22 0-22 22v80q0 22 22 22z"/>
  <rect class="rt-dr__body" x="40" y="110" width="170" height="140" rx="10"/>
  <path class="rt-dr__fin" d="{$fins}"/>
  <rect class="rt-dr__body" x="116" y="84" width="64" height="26" rx="4"/>
  <rect class="rt-dr__steel" x="210" y="100" width="14" height="160" rx="3"/>
  <rect class="rt-dr__acc" x="224" y="88" width="148" height="184" rx="16"/>
  <path class="rt-dr__shade" d="M236 120H360M236 240H360"/>
  <g class="rt-dr__bolt">
    <circle cx="240" cy="104" r="4.5"/><circle cx="356" cy="104" r="4.5"/><circle cx="240" cy="256" r="4.5"/><circle cx="356" cy="256" r="4.5"/>
  </g>
  <rect class="rt-dr__body" x="234" y="272" width="128" height="16" rx="3"/>
  <rect class="rt-dr__steel" x="372" y="160" width="70" height="40" rx="4"/>
  <clipPath id="rt-dr-cl-gm"><rect x="376" y="162" width="62" height="36"/></clipPath>
  <g clip-path="url(#rt-dr-cl-gm)"><rect class="rt-dr__key rt-dr__slide" x="392" y="150" width="40" height="7" rx="2"/></g>
  <g class="rt-dr__dim"><path d="M224 60H442M224 54v12M442 54v12"/><path class="rt-dr__ar" d="M224 60l10-4v8zM442 60l-10-4v8z"/><text x="333" y="50">IN-LINE HELICAL</text></g>
</svg>
SVG;

    case 'coupling-jaw': // Raptor: split urethane element between two hubs
    case 'coupling-tire': // Para-Flex: tyre element clamped to two hubs
        $jaw = $kind === 'coupling-jaw';
        $elem = $jaw
            ? '<rect class="rt-dr__acc" x="194" y="104" width="92" height="152" rx="20"/><path class="rt-dr__shade" d="M210 110V250M226 108V252M240 106V254M254 108V252M270 110V250"/>'
            : '<path class="rt-dr__acc" d="M196 122Q240 64 284 122V238Q240 296 196 238Z"/><path class="rt-dr__shade" d="M206 150Q240 112 274 150M206 210Q240 248 274 210"/>';
        $clamp = $jaw ? '' : '<g class="rt-dr__bolt"><rect x="178" y="118" width="14" height="124" rx="4"/><rect x="288" y="118" width="14" height="124" rx="4"/></g>';
        return $open . <<<SVG
  <g class="rt-dr__cl"><path d="M8 180H472M240 50V310"/></g>
  <rect class="rt-dr__steel" x="18" y="158" width="112" height="44" rx="4"/>
  <rect class="rt-dr__steel" x="350" y="158" width="112" height="44" rx="4"/>
  <rect class="rt-dr__body" x="108" y="112" width="86" height="136" rx="10"/>
  <rect class="rt-dr__body" x="286" y="112" width="86" height="136" rx="10"/>
  <clipPath id="rt-dr-cl-{$kind}-a"><rect x="112" y="116" width="78" height="128" rx="8"/></clipPath>
  <clipPath id="rt-dr-cl-{$kind}-b"><rect x="290" y="116" width="78" height="128" rx="8"/></clipPath>
  <g clip-path="url(#rt-dr-cl-{$kind}-a)"><g class="rt-dr__slide rt-dr__slide--hub"><path class="rt-dr__line" d="M112 100h78M112 164h78M112 228h78M112 292h78"/></g></g>
  <g clip-path="url(#rt-dr-cl-{$kind}-b)"><g class="rt-dr__slide rt-dr__slide--hub"><path class="rt-dr__line" d="M290 100h78M290 164h78M290 228h78M290 292h78"/></g></g>
  {$elem}
  {$clamp}
  <g class="rt-dr__dim"><path d="M108 318H372M108 312v12M372 312v12"/><path class="rt-dr__ar" d="M108 318l10-4v8zM372 318l-10-4v8z"/><text x="240" y="340">BETWEEN SHAFT ENDS</text></g>
</svg>
SVG;

    case 'sensor': // OPTIFY wireless condition monitor on a machine
        $hatch = '';
        for ($x = 40; $x <= 440; $x += 16) $hatch .= 'M' . $x . ' 300l16-22';
        return $open . <<<SVG
  <g class="rt-dr__cl"><path d="M240 60V320"/></g>
  <path class="rt-dr__line" d="M30 278H450"/>
  <path class="rt-dr__fin" d="{$hatch}"/>
  <rect class="rt-dr__steel" x="226" y="262" width="28" height="18" rx="2"/>
  <rect class="rt-dr__body" x="168" y="138" width="144" height="126" rx="26"/>
  <rect class="rt-dr__acc" x="176" y="124" width="128" height="30" rx="12"/>
  <path class="rt-dr__shade" d="M190 186H290M190 204H290M190 222H260"/>
  <g class="rt-dr__waves">
    <path class="rt-dr__pulse" style="--d:0" d="M330 150a44 44 0 0 1 0 64"/>
    <path class="rt-dr__pulse" style="--d:1" d="M350 132a72 72 0 0 1 0 100"/>
    <path class="rt-dr__pulse" style="--d:2" d="M370 114a100 100 0 0 1 0 136"/>
    <path class="rt-dr__pulse" style="--d:0" d="M150 150a44 44 0 0 0 0 64"/>
    <path class="rt-dr__pulse" style="--d:1" d="M130 132a72 72 0 0 0 0 100"/>
    <path class="rt-dr__pulse" style="--d:2" d="M110 114a100 100 0 0 0 0 136"/>
  </g>
  <g class="rt-dr__dim"><text x="240" y="92">TRI-AXIAL · TEMPERATURE</text></g>
</svg>
SVG;
    }
    return '';
}

// Mounted bearings: the assembled sprite bearing, with the cage that matches the bearing type.
function rt_bearing_drawing(string $cage = 'cage', string $label = ''): string
{
    $cage = in_array($cage, ['cage', 'cage-t', 'cage-s'], true) ? $cage : 'cage';
    $o = '<div class="rt-prod__bear" role="img" aria-label="' . htmlspecialchars($label, ENT_QUOTES) . ' drawing">';
    $o .= '<div class="rt-part">' . rt_part('housing') . '</div>';
    $o .= '<div class="rt-part">' . rt_part('outer') . '</div>';
    $o .= '<div class="rt-part"><div class="rt-spin rt-spin--slow">' . rt_part($cage) . '</div></div>';
    $o .= '<div class="rt-part"><div class="rt-spin">' . rt_part('inner') . '</div></div>';
    $o .= '<div class="rt-part"><div class="rt-spin">' . rt_part('shaft') . '</div></div>';
    return $o . '</div>';
}

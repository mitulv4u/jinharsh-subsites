<?php
// A gearbox and a coupling drawn as separate parts, for the home page's "What's inside" section (8 Dec 2026,
// the owner wanted more than the mounted bearing). Same 600 × 600 drawing as the bearing parts in inc/bearing.php
// and the same colours (its gradients rt-g-or, rt-g-steel, rt-g-steel2, rt-g-shaft, rt-g-ball must be on the page:
// print rt_bearing_sprite() and rt_parts_defs() once). Parts are inline, not <use>, so their gears can turn.

// Gearbox geometry: output gear at O, input pinion at P, 168 apart (module 6: 40 and 16 teeth).
const RT_GB_O = [305, 238];
const RT_GB_P = [208.64, 375.62]; // O + 168 at 125°
const RT_GB_PHI = 125;

function rt_parts_defs(): string
{
    return '<svg class="rt-sprite" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs>'
        . '<radialGradient id="rt-g-cav" cx=".42" cy=".38" r=".8"><stop offset="0" stop-color="#3a3f46"/><stop offset=".7" stop-color="#1f2328"/><stop offset="1" stop-color="#121417"/></radialGradient>'
        . '<linearGradient id="rt-g-web" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3cad1"/><stop offset=".55" stop-color="#858e97"/><stop offset="1" stop-color="#4f5760"/></linearGradient>'
        . '<linearGradient id="rt-g-rub" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d636b"/><stop offset=".45" stop-color="#2d3137"/><stop offset="1" stop-color="#16181b"/></linearGradient>'
        . '<linearGradient id="rt-g-orv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa060"/><stop offset=".4" stop-color="#ff6b00"/><stop offset="1" stop-color="#b94400"/></linearGradient>'
        . '</defs></svg>';
}

// a spur gear outline: n teeth between the root and tip circles, the first tooth centred at $phase degrees
function rt_gear_path(float $cx, float $cy, int $n, float $rr, float $ro, float $phase): string
{
    $step = 2 * M_PI / $n;
    $pt = function ($r, $a) use ($cx, $cy) { return sprintf('%.2f %.2f', $cx + $r * cos($a), $cy + $r * sin($a)); };
    $d = '';
    for ($k = 0; $k < $n; $k++) {
        $c = deg2rad($phase) + $k * $step;
        $d .= ($k ? 'L' : 'M') . $pt($rr, $c - .28 * $step) . 'L' . $pt($ro, $c - .15 * $step)
            . "A$ro $ro 0 0 1 " . $pt($ro, $c + .15 * $step) . 'L' . $pt($rr, $c + .28 * $step)
            . "A$rr $rr 0 0 1 " . $pt($rr, $c + .72 * $step);
    }
    return $d . 'Z';
}

// the outline around two circles and the band joining them (a gearbox casting seen from the front)
function rt_hull_path(array $a, array $b): string
{
    [$x1, $y1, $r1] = $a; [$x2, $y2, $r2] = $b;
    $t = atan2($y2 - $y1, $x2 - $x1); $p = acos(($r1 - $r2) / hypot($x2 - $x1, $y2 - $y1));
    $pt = function ($x, $y, $r, $ang) { return sprintf('%.2f %.2f', $x + $r * cos($ang), $y + $r * sin($ang)); };
    // big arc round circle 1 from the upper tangent to the lower one, then the small arc round circle 2
    return 'M' . $pt($x1, $y1, $r1, $t + $p) . "A$r1 $r1 0 1 1 " . $pt($x1, $y1, $r1, $t - $p)
        . 'L' . $pt($x2, $y2, $r2, $t - $p) . "A$r2 $r2 0 0 1 " . $pt($x2, $y2, $r2, $t + $p) . 'Z';
}

function rt_ring_bolts(float $cx, float $cy, float $r, int $n, float $start, float $skipAt = -999, float $skipW = 0, float $size = 5.5): string
{
    $o = '';
    for ($k = 0; $k < $n; $k++) {
        $deg = $start + $k * 360 / $n;
        $off = abs(fmod(fmod($deg - $skipAt, 360) + 540, 360) - 180);
        if ($off < $skipW) continue;
        $a = deg2rad($deg);
        $o .= sprintf('<circle cx="%.2f" cy="%.2f" r="%.1f"/>', $cx + $r * cos($a), $cy + $r * sin($a), $size);
    }
    return $o;
}

function rt_svg_part(string $inner): string
{
    return '<svg class="rt-part__svg" viewBox="0 0 600 600" aria-hidden="true" focusable="false">' . $inner . '</svg>';
}

function rt_gearbox_part(string $id): string
{
    [$ox, $oy] = RT_GB_O; [$px, $py] = RT_GB_P; $phi = RT_GB_PHI;
    switch ($id) {
    case 'housing':
        $outer = rt_hull_path([$ox, $oy, 176], [$px, $py, 90]);
        $cav = rt_hull_path([$ox, $oy, 150], [$px, $py, 68]);
        $boltsO = rt_ring_bolts($ox, $oy, 163, 16, 0, $phi, 34);
        $boltsP = rt_ring_bolts($px, $py, 79, 8, 22.5, $phi + 180, 50);
        return rt_svg_part(<<<SVG
  <path d="M470 300 L548 410" stroke="#3b4148" stroke-width="15" stroke-linecap="round"/>
  <path d="M470 300 L548 410" stroke="url(#rt-g-steel)" stroke-width="11" stroke-linecap="round"/>
  <rect x="497" y="337" width="26" height="40" rx="4" transform="rotate(-35.3 510 357)" fill="url(#rt-g-or)" stroke="#7a2e00" stroke-width="1.2"/>
  <circle cx="551" cy="414" r="15" fill="url(#rt-g-steel)" stroke="#3b4148" stroke-width="1.2"/><circle cx="551" cy="414" r="6" fill="#15181c"/>
  <path fill="url(#rt-g-or)" stroke="#7a2e00" stroke-width="1.5" d="M458 280 L486 292 L482 318 L452 312 Z"/>
  <path fill="url(#rt-g-or)" fill-rule="evenodd" stroke="#7a2e00" stroke-width="1.5" d="{$outer}{$cav}"/>
  <path d="{$cav}" fill="url(#rt-g-cav)"/>
  <path d="{$cav}" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="5"/>
  <circle cx="{$ox}" cy="{$oy}" r="171" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="2" pathLength="100" stroke-dasharray="22 78" transform="rotate(200 {$ox} {$oy})"/>
  <g fill="url(#rt-g-steel)" stroke="#3b4148" stroke-width="1">{$boltsO}{$boltsP}</g>
SVG);

    case 'gear':
        $teeth = rt_gear_path($ox, $oy, 40, 112.5, 126, $phi + 4.5);
        $holes = rt_ring_bolts($ox, $oy, 82, 6, 30, -999, 0, 14);
        return rt_svg_part(<<<SVG
  <g class="rt-gspin">
    <path d="{$teeth}" fill="url(#rt-g-steel2)" stroke="#2f343a" stroke-width="1.2"/>
    <circle cx="{$ox}" cy="{$oy}" r="104" fill="url(#rt-g-web)" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>
    <g fill="#16191d" stroke="rgba(0,0,0,.5)">{$holes}</g>
    <circle cx="{$ox}" cy="{$oy}" r="66" fill="url(#rt-g-steel2)" stroke="#2f343a" stroke-width="1.2"/>
    <circle cx="{$ox}" cy="{$oy}" r="108" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/>
    <circle cx="{$ox}" cy="{$oy}" r="44" fill="#16191d"/>
  </g>
SVG);

    case 'pinion':
        $teeth = rt_gear_path($px, $py, 16, 40.5, 54, $phi + 180);
        return rt_svg_part(<<<SVG
  <g class="rt-gspin rt-gspin--pin">
    <path d="{$teeth}" fill="url(#rt-g-steel2)" stroke="#2f343a" stroke-width="1.2"/>
    <circle cx="{$px}" cy="{$py}" r="35" fill="url(#rt-g-web)" stroke="rgba(0,0,0,.3)" stroke-width="1.2"/>
    <circle cx="{$px}" cy="{$py}" r="22" fill="url(#rt-g-shaft)" stroke="#1d2126" stroke-width="1.2"/>
    <rect x="{$px}" y="{$py}" width="8" height="8" transform="translate(-4 -24)" fill="#15181c"/>
  </g>
SVG);

    case 'bearings':
        $ring = function ($cx, $cy, $ro, $ri, $n, $br) {
            $mid = ($ro + $ri) / 2; $balls = '';
            for ($k = 0; $k < $n; $k++) { $a = 2 * M_PI * $k / $n; $balls .= sprintf('<circle cx="%.2f" cy="%.2f" r="%.1f"/>', $cx + $mid * cos($a), $cy + $mid * sin($a), $br); }
            $w = ($ro - $ri) * .28;
            return sprintf('<circle cx="%1$.2f" cy="%2$.2f" r="%3$.2f" fill="none" stroke="url(#rt-g-steel)" stroke-width="%4$.2f"/>', $cx, $cy, $ro - $w / 2, $w)
                 . sprintf('<circle cx="%1$.2f" cy="%2$.2f" r="%3$.2f" fill="none" stroke="url(#rt-g-steel2)" stroke-width="%4$.2f"/>', $cx, $cy, $ri + $w / 2, $w)
                 . sprintf('<circle cx="%.2f" cy="%.2f" r="%.2f" fill="none" stroke="url(#rt-g-brass)" stroke-width="%.2f"/>', $cx, $cy, $mid, $br * .9)
                 . '<g fill="url(#rt-g-ball)" stroke="#2f343a" stroke-width=".7">' . $balls . '</g>'
                 . sprintf('<circle cx="%.2f" cy="%.2f" r="%.2f" fill="none" stroke="#2f343a" stroke-width="1"/>', $cx, $cy, $ro)
                 . sprintf('<circle cx="%.2f" cy="%.2f" r="%.2f" fill="none" stroke="#2f343a" stroke-width="1"/>', $cx, $cy, $ri);
        };
        return rt_svg_part($ring($ox, $oy, 64, 44, 12, 6.2) . $ring($px, $py, 36, 22, 9, 3.8));

    case 'hub':
        $bolts = rt_ring_bolts($ox, $oy, 33, 3, -90, -999, 0, 4.6);
        return rt_svg_part(<<<SVG
  <g class="rt-gspin">
    <circle cx="{$ox}" cy="{$oy}" r="44" fill="url(#rt-g-or)" stroke="#7a2e00" stroke-width="1.3"/>
    <circle cx="{$ox}" cy="{$oy}" r="40" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/>
    <g fill="url(#rt-g-steel)" stroke="#3b4148" stroke-width="1">{$bolts}</g>
    <circle cx="{$ox}" cy="{$oy}" r="24" fill="url(#rt-g-shaft)" stroke="#1d2126" stroke-width="1.2"/>
    <rect x="{$ox}" y="{$oy}" width="10" height="9" transform="translate(-5 -26)" fill="#15181c"/>
    <circle cx="{$ox}" cy="{$oy}" r="3.5" fill="#15181c"/>
  </g>
SVG);
    }
    return '';
}

// Coupling, side view along the shafts (axis at y = 280): motor on the left, machine on the right.
function rt_coupling_part(string $id): string
{
    switch ($id) {
    case 'element':
        $ribs = '';
        foreach ([277, 289, 300, 311, 323] as $x) $ribs .= "M$x 196V364";
        return rt_svg_part(<<<SVG
  <rect x="262" y="188" width="76" height="184" rx="22" fill="url(#rt-g-rub)" stroke="#0e1012" stroke-width="1.3"/>
  <path d="{$ribs}" stroke="rgba(0,0,0,.45)" stroke-width="2"/>
  <path d="M271 198q29-8 58 0" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2"/>
  <path d="M262 280H338" stroke="rgba(255,255,255,.12)" stroke-width="1.5" stroke-dasharray="4 4"/>
SVG);

    case 'hub-a': case 'hub-b':
        $m = $id === 'hub-b' ? ' transform="matrix(-1 0 0 1 600 0)"' : '';
        return rt_svg_part(<<<SVG
  <g{$m}>
    <rect x="140" y="230" width="54" height="100" rx="8" fill="url(#rt-g-orv)" stroke="#7a2e00" stroke-width="1.3"/>
    <rect x="186" y="196" width="76" height="168" rx="12" fill="url(#rt-g-orv)" stroke="#7a2e00" stroke-width="1.3"/>
    <path d="M196 204V356" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
    <path d="M252 204V356" stroke="rgba(0,0,0,.22)" stroke-width="2"/>
    <ellipse cx="166" cy="232" rx="7" ry="3" fill="#15181c"/>
    <path d="M140 280H262" stroke="rgba(0,0,0,.18)" stroke-width="1" stroke-dasharray="6 4"/>
  </g>
SVG);

    case 'shaft-a': case 'shaft-b':
        $m = $id === 'shaft-b' ? ' transform="matrix(-1 0 0 1 600 0)"' : '';
        return rt_svg_part(<<<SVG
  <g{$m}>
    <path d="M46 254H232V306H46Q38 306 38 298V262Q38 254 46 254Z" fill="url(#rt-g-steel)" stroke="#3b4148" stroke-width="1.2"/>
    <rect x="150" y="254" width="74" height="7" rx="2" fill="#2a2e34"/>
    <path d="M44 262H230" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>
  </g>
SVG);
    }
    return '';
}

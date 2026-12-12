/**
 * IRThermometer3D — Reusable Three.js (r128) Interactive 3D General Tools IRT215 Viewer
 * Classic script exposing window.IRThermometer3D (no ES module imports, no build step).
 */
(function () {
  'use strict';

  /* ========================================================================
     EDITABLE CONFIGURATION
     ======================================================================== */
  var IRT215_CONFIG = {
    // DOM selector for the hero card media stage
    containerSelector: '.hero-stage-media',
    // Selector for the animated temperature spec badge inside the card
    specValSelector: '.hero-spec-chip-val',

    // Reduced-motion behavior: set ignoreReducedMotion: true to force full animation;
    // when false and OS prefers-reduced-motion: reduce, rotates slowly (~40s/turn) with float off
    ignoreReducedMotion: true,
    reducedMotionRotationPeriodSeconds: 40,

    // Auto-rotation: 12 seconds per full 360° Y-axis turn
    rotationPeriodSeconds: 12,
    // Fixed subtle pitch tilt in degrees (~8°)
    pitchTiltDeg: 8,
    // Gentle vertical floating sine wave amplitude and speed
    floatAmplitude: 0.045,
    floatSpeed: 1.6,

    // Interactive drag/touch inertia & auto-rotation resume delay (ms)
    dragSensitivity: 0.009,
    inertiaDamping: 0.92,
    autoResumeDelayMs: 2000,

    // Pulsing red laser beam toggle and pulse speed
    laserEnabled: true,
    laserPulseSpeed: 4.5,
    laserLength: 1.18,

    // Entrance fade/scale and spec badge count-up duration (ms)
    badgeCountUpDurationMs: 1100,

    // Material & lighting colors (matched to General Tools IRT215 industrial housing)
    colors: {
      bodyCharcoal: 0x2B2F36,
      yellowShell: 0xF5C400,
      darkRubber: 0x14161B,
      metalRing: 0x9CA6B4,
      lensGlass: 0x09131F,
      laserRed: 0xff1e2d,
      lcdBg: '#2AC4FF',
      lcdText: '#061522',
      keyLight: 0xffffff,
      yellowRimLight: 0xffe26a,
      blueFillLight: 0x6cb4ff
    },

    // LCD text & hover animation readings
    lcd: {
      status: 'SCAN',
      defaultValue: '63.4',
      unit: '°F',
      hoverValues: ['63.4', '72.1', '58.9', '301.5'],
      hoverIntervalMs: 700
    }
  };

  function deepMerge(base, extra) {
    var out = {};
    var k;
    for (k in base) {
      if (Object.prototype.hasOwnProperty.call(base, k)) {
        if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
          out[k] = deepMerge(base[k], extra && extra[k] ? extra[k] : {});
        } else {
          out[k] = extra && Object.prototype.hasOwnProperty.call(extra, k) ? extra[k] : base[k];
        }
      }
    }
    return out;
  }

  function hasWebGLSupport() {
    try {
      var testCanvas = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl2') ||
          testCanvas.getContext('webgl') ||
          testCanvas.getContext('experimental-webgl'))
      );
    } catch (_) {
      return false;
    }
  }

  function createRoundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function createStadiumPath(x, y, w, h, r) {
    var hw = w * 0.5;
    var hh = h * 0.5;
    var rad = Math.min(r, hw, hh);
    var s = new THREE.Shape();
    s.moveTo(x - hw + rad, y - hh);
    s.lineTo(x + hw - rad, y - hh);
    s.quadraticCurveTo(x + hw, y - hh, x + hw, y - hh + rad);
    s.lineTo(x + hw, y + hh - rad);
    s.quadraticCurveTo(x + hw, y + hh, x + hw - rad, y + hh);
    s.lineTo(x - hw + rad, y + hh);
    s.quadraticCurveTo(x - hw, y + hh, x - hw, y + hh - rad);
    s.lineTo(x - hw, y - hh + rad);
    s.quadraticCurveTo(x - hw, y - hh, x - hw + rad, y - hh);
    return s;
  }

  /* ========================================================================
     PROCEDURAL CANVAS TEXTURES & STUDIO ENVIRONMENT (r128 Core)
     ======================================================================== */
  var SEVEN_SEG_MAP = {
    '0': [1, 1, 1, 1, 1, 1, 0],
    '1': [0, 1, 1, 0, 0, 0, 0],
    '2': [1, 1, 0, 1, 1, 0, 1],
    '3': [1, 1, 1, 1, 0, 0, 1],
    '4': [0, 1, 1, 0, 0, 1, 1],
    '5': [1, 0, 1, 1, 0, 1, 1],
    '6': [1, 0, 1, 1, 1, 1, 1],
    '7': [1, 1, 1, 0, 0, 0, 0],
    '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 1, 1, 0, 1, 1],
    '-': [0, 0, 0, 0, 0, 0, 1],
    ' ': [0, 0, 0, 0, 0, 0, 0]
  };

  function drawPolygon(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawSevenSegDigit(ctx, ch, x, y, w, h, t, onColor, ghostColor) {
    var segs = SEVEN_SEG_MAP[ch] || SEVEN_SEG_MAP[' '];
    var hh = h * 0.5;
    var g = Math.max(2, t * 0.35);
    var skew = -0.09; // Authentic slight forward italic lean of IRT215 LCD
    var coords = [
      // a (top)
      [[g, 0], [w - g, 0], [w - g - t, t], [g + t, t]],
      // b (top-right)
      [[w, g], [w, hh - g], [w - t, hh - g - t * 0.6], [w - t, g + t]],
      // c (bottom-right)
      [[w, hh + g], [w, h - g], [w - t, h - g - t], [w - t, hh + g + t * 0.6]],
      // d (bottom)
      [[g + t, h - t], [w - g - t, h - t], [w - g, h], [g, h]],
      // e (bottom-left)
      [[0, hh + g], [t, hh + g + t * 0.6], [t, h - g - t], [0, h - g]],
      // f (top-left)
      [[0, g], [t, g + t], [t, hh - g - t * 0.6], [0, hh - g]],
      // g (middle)
      [[g + t * 0.5, hh - t * 0.5], [w - g - t * 0.5, hh - t * 0.5], [w - g - t, hh + t * 0.5], [g + t, hh + t * 0.5]]
    ];
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, 0, skew, 1, 0, 0);
    for (var s = 0; s < 7; s++) {
      ctx.fillStyle = segs[s] ? onColor : ghostColor;
      drawPolygon(ctx, coords[s]);
    }
    ctx.restore();
  }

  function createLcdCanvasTexture(cfg) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 416;
    var ctx = canvas.getContext('2d');
    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;

    function drawReading(valueStr) {
      var w = canvas.width;
      var h = canvas.height;

      // Cyan backlit LCD gradient + inner shadow cast from recessed bezel top/left lips
      var grad = ctx.createRadialGradient(w * 0.52, h * 0.52, 24, w * 0.5, h * 0.5, w * 0.72);
      grad.addColorStop(0, '#5BD7FF');
      grad.addColorStop(0.60, cfg.colors.lcdBg);
      grad.addColorStop(1, '#107EC6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      var topShadow = ctx.createLinearGradient(0, 0, 0, 42);
      topShadow.addColorStop(0, 'rgba(3, 14, 24, 0.52)');
      topShadow.addColorStop(1, 'rgba(3, 14, 24, 0)');
      ctx.fillStyle = topShadow;
      ctx.fillRect(0, 0, w, 42);

      var leftShadow = ctx.createLinearGradient(0, 0, 28, 0);
      leftShadow.addColorStop(0, 'rgba(3, 14, 24, 0.36)');
      leftShadow.addColorStop(1, 'rgba(3, 14, 24, 0)');
      ctx.fillStyle = leftShadow;
      ctx.fillRect(0, 0, 28, h);

      // Subtle LCD glass inner rim
      ctx.strokeStyle = 'rgba(4, 18, 30, 0.42)';
      ctx.lineWidth = 12;
      ctx.strokeRect(4, 4, w - 8, h - 8);

      // Top-left "SCAN"
      ctx.fillStyle = cfg.colors.lcdText;
      ctx.font = 'bold 34px "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(cfg.lcd.status, 34, 28);

      // Top-right 4-bar Battery Icon (matching IRT215 photo)
      var bx = 368;
      var by = 30;
      ctx.strokeStyle = cfg.colors.lcdText;
      ctx.lineWidth = 5;
      createRoundedRectPath(ctx, bx, by, 92, 42, 6);
      ctx.stroke();
      ctx.fillRect(bx + 94, by + 11, 9, 20);
      for (var i = 0; i < 4; i++) {
        ctx.fillRect(bx + 9 + i * 19, by + 8, 14, 26);
      }

      // Unit (°F) positioned above decimal digit like IRT215
      ctx.font = '800 50px "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(cfg.lcd.unit, w - 42, 118);

      // Draw authentic 7-segment temperature digits + faint ghost LCD segments
      var raw = String(valueStr || '63.4');
      var dotIdx = raw.indexOf('.');
      var cleanChars = raw.replace('.', '').split('');
      var slots = cleanChars.length <= 3 ? [' ', cleanChars[0] || ' ', cleanChars[1] || ' ', cleanChars[2] || ' '] : cleanChars.slice(-4);
      var ghostColor = 'rgba(6, 21, 34, 0.075)';
      var startX = 68;
      var baseY = 178;
      var digitW = 72;
      var digitH = 166;
      var segThick = 16;
      var gap = 24;

      for (var d = 0; d < slots.length; d++) {
        var dx = startX + d * (digitW + gap) + (d === 3 ? 16 : 0);
        var dy = d === 3 ? baseY + 34 : baseY;
        var dw = d === 3 ? 56 : digitW;
        var dh = d === 3 ? 132 : digitH;
        var st = d === 3 ? 13 : segThick;
        drawSevenSegDigit(ctx, slots[d], dx, dy, dw, dh, st, cfg.colors.lcdText, ghostColor);
      }

      // Decimal point before last digit
      if (dotIdx !== -1) {
        ctx.fillStyle = cfg.colors.lcdText;
        ctx.fillRect(startX + 3 * (digitW + gap) - 18, baseY + digitH - 18, 15, 18);
      }

      tex.needsUpdate = true;
    }

    drawReading(cfg.lcd.defaultValue);
    return { texture: tex, drawReading: drawReading };
  }

  function createNormalMapFromNoise(size, strength, blockPx, seedInit) {
    var height = new Float32Array(size * size);
    var seed = seedInit || 1337;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    var step = Math.max(1, blockPx || 1);
    for (var y = 0; y < size; y += step) {
      for (var x = 0; x < size; x += step) {
        var h = rand();
        for (var dy = 0; dy < step && y + dy < size; dy++) {
          for (var dx = 0; dx < step && x + dx < size; dx++) {
            height[(y + dy) * size + (x + dx)] = h;
          }
        }
      }
    }

    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var img = ctx.createImageData(size, size);
    var data = img.data;

    for (var py = 0; py < size; py++) {
      var ym1 = (py - 1 + size) % size;
      var yp1 = (py + 1) % size;
      for (var px = 0; px < size; px++) {
        var xm1 = (px - 1 + size) % size;
        var xp1 = (px + 1) % size;
        var dxH = (height[py * size + xp1] - height[py * size + xm1]) * strength;
        var dyH = (height[yp1 * size + px] - height[ym1 * size + px]) * strength;
        var len = Math.sqrt(dxH * dxH + dyH * dyH + 1);
        var idx = (py * size + px) * 4;
        data[idx] = Math.round(((-dxH / len) * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round(((-dyH / len) * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
  }

  function createLoftedGeometry(stations, radialSegments, capStart, capEnd) {
    var nStations = stations.length;
    var segs = radialSegments || 28;
    var cols = segs + 1;
    var positions = [];
    var uvs = [];
    var indices = [];

    for (var i = 0; i < nStations; i++) {
      var st = stations[i];
      var ux = st.ux !== undefined ? st.ux : 0;
      var uy = st.uy !== undefined ? st.uy : 1;
      var v = i / Math.max(1, nStations - 1);
      for (var j = 0; j < cols; j++) {
        var u = j / segs;
        var ang = u * Math.PI * 2;
        var c = Math.cos(ang);
        var sn = Math.sin(ang);
        positions.push(
          st.cx + ux * st.rU * c,
          st.cy + uy * st.rU * c,
          st.rZ * sn
        );
        uvs.push(u, v);
      }
    }

    for (var si = 0; si < nStations - 1; si++) {
      for (var sj = 0; sj < segs; sj++) {
        var a = si * cols + sj;
        var b = si * cols + (sj + 1);
        var d = (si + 1) * cols + sj;
        var e = (si + 1) * cols + (sj + 1);
        indices.push(a, b, d);
        indices.push(d, b, e);
      }
    }

    if (capStart) {
      var s0 = stations[0];
      var startPole = positions.length / 3;
      positions.push(s0.cx + (capStart.dx || 0), s0.cy + (capStart.dy || 0), 0);
      uvs.push(0.5, 0);
      for (var cs = 0; cs < segs; cs++) {
        indices.push(startPole, cs + 1, cs);
      }
    }

    if (capEnd) {
      var sLast = stations[nStations - 1];
      var endBase = (nStations - 1) * cols;
      var endPole = positions.length / 3;
      positions.push(sLast.cx + (capEnd.dx || 0), sLast.cy + (capEnd.dy || 0), 0);
      uvs.push(0.5, 1);
      for (var ce = 0; ce < segs; ce++) {
        indices.push(endPole, endBase + ce, endBase + ce + 1);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function createFresnelLensTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createRadialGradient(112, 108, 6, 128, 128, 124);
    grad.addColorStop(0, '#1C3F60');
    grad.addColorStop(0.35, '#0F253B');
    grad.addColorStop(0.75, '#09121D');
    grad.addColorStop(1, '#04070C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Concentric Fresnel sensor rings
    for (var r = 18; r <= 116; r += 14) {
      ctx.strokeStyle = 'rgba(130, 195, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createLaserBeamAlphaTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 32;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(255, 70, 80, 0.95)');
    grad.addColorStop(0.18, 'rgba(255, 30, 45, 0.78)');
    grad.addColorStop(0.78, 'rgba(255, 30, 45, 0.52)');
    grad.addColorStop(1, 'rgba(255, 60, 70, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 32);
    return new THREE.CanvasTexture(canvas);
  }

  function createLaserGlowTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 220, 225, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 45, 60, 0.92)');
    grad.addColorStop(0.45, 'rgba(255, 20, 35, 0.35)');
    grad.addColorStop(1, 'rgba(255, 10, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createStudioEnvMap(renderer) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');

    // Deep studio ambient gradient
    var bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#27344A');
    bg.addColorStop(0.45, '#121826');
    bg.addColorStop(0.55, '#0B0F1A');
    bg.addColorStop(1, '#161C2B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    // Overhead key softbox
    var keyBox = ctx.createRadialGradient(210, 56, 8, 210, 56, 95);
    keyBox.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    keyBox.addColorStop(0.5, 'rgba(225, 238, 255, 0.45)');
    keyBox.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = keyBox;
    ctx.fillRect(100, 0, 220, 140);

    // Warm yellow/amber rim strip
    var rimBox = ctx.createLinearGradient(340, 20, 460, 140);
    rimBox.addColorStop(0, 'rgba(255, 228, 120, 0)');
    rimBox.addColorStop(0.5, 'rgba(255, 220, 90, 0.72)');
    rimBox.addColorStop(1, 'rgba(255, 228, 120, 0)');
    ctx.fillStyle = rimBox;
    ctx.fillRect(340, 20, 120, 120);

    // Cool blue fill strip
    var fillBox = ctx.createRadialGradient(80, 130, 6, 80, 130, 75);
    fillBox.addColorStop(0, 'rgba(110, 185, 255, 0.55)');
    fillBox.addColorStop(1, 'rgba(110, 185, 255, 0)');
    ctx.fillStyle = fillBox;
    ctx.fillRect(0, 55, 160, 150);

    var eqTex = new THREE.CanvasTexture(canvas);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.encoding = THREE.sRGBEncoding;

    if (THREE.PMREMGenerator && renderer) {
      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      var rt = pmrem.fromEquirectangular(eqTex);
      eqTex.dispose();
      pmrem.dispose();
      return rt;
    }
    return { texture: eqTex, dispose: function () { eqTex.dispose(); } };
  }

  function createSideDecalTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 512, 256);

    // Clip to rounded badge shape so no hard rectangular sticker corners ever appear
    createRoundedRectPath(ctx, 8, 8, 496, 240, 48);
    ctx.save();
    ctx.clip();

    ctx.fillStyle = '#15181E';
    ctx.fillRect(0, 0, 512, 256);

    // Crisp yellow pinstripe plate border (matching IRT215 photo)
    ctx.strokeStyle = '#F5C400';
    ctx.lineWidth = 8;
    createRoundedRectPath(ctx, 18, 18, 476, 220, 40);
    ctx.stroke();

    // Top yellow oval badge with "GENERAL®"
    ctx.fillStyle = '#F5C400';
    ctx.beginPath();
    ctx.ellipse(256, 80, 152, 35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111419';
    ctx.font = '900 40px "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GENERAL', 252, 82);
    ctx.font = '700 18px sans-serif';
    ctx.fillText('®', 362, 70);

    // Subtle yellow horizontal divider
    ctx.fillStyle = 'rgba(245, 196, 0, 0.8)';
    ctx.fillRect(50, 134, 412, 3);

    // White "IRT215" text
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 48px "Segoe UI", ui-sans-serif, sans-serif';
    ctx.fillText('IRT215', 238, 186);

    // IEC Double-insulated square mark in bottom-right corner
    ctx.strokeStyle = 'rgba(245, 196, 0, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(408, 162, 38, 38);
    ctx.strokeRect(418, 172, 18, 18);

    ctx.restore();

    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createButtonLabelTexture(kind) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 160;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#F5C400';
    ctx.fillRect(0, 0, 256, 160);

    // Subtle molded button inner highlight
    ctx.strokeStyle = 'rgba(17, 20, 25, 0.28)';
    ctx.lineWidth = 8;
    createRoundedRectPath(ctx, 10, 10, 236, 140, 56);
    ctx.stroke();

    ctx.fillStyle = '#111419';
    ctx.strokeStyle = '#111419';
    if (kind === 'LASER') {
      // Laser starburst + beam icon matching real IRT215 lower center button
      var cx = 112;
      var cy = 80;
      ctx.lineWidth = 7;
      for (var a = 0; a < 8; a++) {
        var ang = (a * Math.PI) / 4;
        var r1 = 10;
        var r2 = a === 0 ? 74 : 30;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.font = (kind === 'MODE' ? '800 50px' : '800 52px') + ' "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kind, 128, 82);
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createRearHeaderTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#16181D';
    ctx.fillRect(0, 0, 512, 192);

    ctx.fillStyle = '#F5C400';
    ctx.beginPath();
    ctx.ellipse(256, 66, 142, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111419';
    ctx.font = '900 40px "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GENERAL', 252, 68);
    ctx.font = '700 18px sans-serif';
    ctx.fillText('®', 360, 56);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 42px "Segoe UI", ui-sans-serif, sans-serif';
    ctx.fillText('IRT215', 256, 142);

    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createShadowTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /* ========================================================================
     IRT215 PROCEDURAL 3D GEOMETRY BUILDER (THREE r128 Core Only)
     ======================================================================== */
  function buildIRT215Model(cfg) {
    var root = new THREE.Group();
    var disposables = { geometries: [], materials: [], textures: [] };

    function trackGeo(g) {
      disposables.geometries.push(g);
      return g;
    }
    function trackMat(m) {
      disposables.materials.push(m);
      return m;
    }
    function trackTex(t) {
      disposables.textures.push(t);
      return t;
    }

    var absNormalTex = trackTex(createNormalMapFromNoise(256, 1.4, 2, 1337));
    var rubberNormalTex = trackTex(createNormalMapFromNoise(256, 4.2, 2, 7331));
    var fresnelTex = trackTex(createFresnelLensTexture());
    var beamAlphaTex = trackTex(createLaserBeamAlphaTexture());

    var charcoalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.colors.bodyCharcoal,
        roughness: 0.44,
        metalness: 0.08,
        normalMap: absNormalTex,
        normalScale: new THREE.Vector2(0.32, 0.32),
        envMapIntensity: 0.88
      })
    );
    var yellowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.colors.yellowShell,
        roughness: 0.38,
        metalness: 0.04,
        normalMap: absNormalTex,
        normalScale: new THREE.Vector2(0.28, 0.28),
        envMapIntensity: 1.15
      })
    );
    var rubberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.colors.darkRubber,
        roughness: 0.86,
        metalness: 0.03,
        normalMap: rubberNormalTex,
        normalScale: new THREE.Vector2(0.85, 0.85),
        envMapIntensity: 0.72
      })
    );
    var darkBezelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x181B21,
        roughness: 0.54,
        metalness: 0.08,
        normalMap: absNormalTex,
        normalScale: new THREE.Vector2(0.28, 0.28),
        envMapIntensity: 0.95
      })
    );
    var barrelWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0C0E13,
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    );
    var seamMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0E1015,
        roughness: 0.9,
        metalness: 0.02
      })
    );
    var metalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.colors.metalRing,
        roughness: 0.22,
        metalness: 0.9,
        envMapIntensity: 1.4
      })
    );
    var lensMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: fresnelTex,
        color: 0xffffff,
        roughness: 0.06,
        metalness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75
      })
    );

    var deviceMeshGroup = new THREE.Group();
    deviceMeshGroup.rotation.y = -Math.PI / 2;

    // 1. Organic Lofted Gunmetal Optical Barrel (smooth cylindrical-oval cross-sections, zero flat slabs)
    var barrelStations = [
      { cx: -0.92, cy: 0.62, ux: 0, uy: 1, rU: 0.365, rZ: 0.300 },
      { cx: -0.74, cy: 0.64, ux: 0, uy: 1, rU: 0.388, rZ: 0.316 },
      { cx: -0.44, cy: 0.67, ux: 0, uy: 1, rU: 0.408, rZ: 0.326 },
      { cx: -0.06, cy: 0.68, ux: 0, uy: 1, rU: 0.422, rZ: 0.335 },
      { cx: 0.34, cy: 0.66, ux: 0.08, uy: 0.996, rU: 0.434, rZ: 0.340 },
      { cx: 0.68, cy: 0.56, ux: 0.169, uy: 0.985, rU: 0.446, rZ: 0.340 }
    ];
    var barrelGeo = trackGeo(createLoftedGeometry(barrelStations, 36, { dx: -0.02, dy: 0 }, { dx: 0.02, dy: 0 }));
    deviceMeshGroup.add(new THREE.Mesh(barrelGeo, charcoalMat));

    // Smooth top ergonomic thumb/sight ridge running along top of barrel
    var topRidgeStations = [
      { cx: -0.78, cy: 1.01, ux: 0, uy: 1, rU: 0.085, rZ: 0.15 },
      { cx: -0.35, cy: 1.06, ux: 0, uy: 1, rU: 0.095, rZ: 0.165 },
      { cx: 0.18, cy: 1.05, ux: 0.05, uy: 0.998, rU: 0.090, rZ: 0.165 },
      { cx: 0.56, cy: 0.98, ux: 0.14, uy: 0.990, rU: 0.075, rZ: 0.15 }
    ];
    deviceMeshGroup.add(new THREE.Mesh(trackGeo(createLoftedGeometry(topRidgeStations, 22, { dx: -0.04, dy: -0.02 }, { dx: 0.04, dy: -0.02 })), charcoalMat));

    // 2. Front Yellow Molded Protective Muzzle Boot + Rear Yellow Collar Trim (matches real IRT215 color zones)
    var frontBootStations = [
      { cx: -1.03, cy: 0.61, ux: 0, uy: 1, rU: 0.392, rZ: 0.322 },
      { cx: -0.95, cy: 0.62, ux: 0, uy: 1, rU: 0.402, rZ: 0.330 },
      { cx: -0.82, cy: 0.63, ux: 0, uy: 1, rU: 0.396, rZ: 0.325 },
      { cx: -0.75, cy: 0.63, ux: 0, uy: 1, rU: 0.376, rZ: 0.308 }
    ];
    deviceMeshGroup.add(new THREE.Mesh(trackGeo(createLoftedGeometry(frontBootStations, 36, null, null)), yellowMat));

    // Yellow rear perimeter wrap seamlessly joining barrel to rear display housing
    var rearCollarStations = [
      { cx: 0.56, cy: 0.58, ux: 0.15, uy: 0.988, rU: 0.436, rZ: 0.336 },
      { cx: 0.64, cy: 0.56, ux: 0.169, uy: 0.985, rU: 0.456, rZ: 0.348 },
      { cx: 0.74, cy: 0.53, ux: 0.169, uy: 0.985, rU: 0.454, rZ: 0.346 }
    ];
    deviceMeshGroup.add(new THREE.Mesh(trackGeo(createLoftedGeometry(rearCollarStations, 36, null, null)), yellowMat));

    // 3. Sculpted Lofted Ergonomic Pistol Grip + Contoured Pebbled Rubber Overmold + Trigger Neck
    var neckShape = new THREE.Shape();
    neckShape.moveTo(-0.56, 0.34);
    neckShape.lineTo(0.46, 0.36);
    neckShape.lineTo(0.54, 0.04);
    neckShape.quadraticCurveTo(0.40, -0.10, -0.06, -0.10);
    neckShape.quadraticCurveTo(-0.18, 0.16, -0.46, 0.22);
    neckShape.closePath();
    var neckGeo = trackGeo(
      new THREE.ExtrudeGeometry(neckShape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.11,
        bevelSize: 0.075,
        bevelSegments: 5,
        curveSegments: 16
      })
    );
    neckGeo.translate(0, 0, -0.17);
    deviceMeshGroup.add(new THREE.Mesh(neckGeo, charcoalMat));

    var gripStations = [
      { cx: 0.32, cy: 0.26, ux: 0.988, uy: -0.15, rU: 0.325, rZ: 0.275 },
      { cx: 0.26, cy: 0.00, ux: 0.990, uy: -0.14, rU: 0.310, rZ: 0.262 },
      { cx: 0.21, cy: -0.30, ux: 0.990, uy: -0.14, rU: 0.325, rZ: 0.268 },
      { cx: 0.18, cy: -0.64, ux: 0.992, uy: -0.12, rU: 0.342, rZ: 0.278 },
      { cx: 0.16, cy: -0.96, ux: 0.994, uy: -0.11, rU: 0.325, rZ: 0.268 },
      { cx: 0.14, cy: -1.24, ux: 0.996, uy: -0.09, rU: 0.295, rZ: 0.246 },
      { cx: 0.13, cy: -1.34, ux: 1, uy: 0, rU: 0.265, rZ: 0.222 }
    ];
    deviceMeshGroup.add(new THREE.Mesh(trackGeo(createLoftedGeometry(gripStations, 32, { dx: 0, dy: 0.03 }, { dx: 0, dy: -0.03 })), charcoalMat));

    // Pebbled Santoprene dark rubber wrap hugging the palm & lower handle
    var rubberGripStations = [
      { cx: 0.23, cy: -0.22, ux: 0.990, uy: -0.14, rU: 0.315, rZ: 0.274 },
      { cx: 0.20, cy: -0.58, ux: 0.992, uy: -0.12, rU: 0.352, rZ: 0.292 },
      { cx: 0.17, cy: -0.95, ux: 0.994, uy: -0.11, rU: 0.335, rZ: 0.282 },
      { cx: 0.14, cy: -1.25, ux: 0.996, uy: -0.09, rU: 0.302, rZ: 0.256 },
      { cx: 0.13, cy: -1.31, ux: 1, uy: 0, rU: 0.260, rZ: 0.220 }
    ];
    deviceMeshGroup.add(new THREE.Mesh(trackGeo(createLoftedGeometry(rubberGripStations, 32, null, { dx: 0, dy: -0.025 })), rubberMat));

    // Contoured bottom battery compartment cap + latch seam
    var capGeo = trackGeo(new THREE.CylinderGeometry(0.255, 0.240, 0.065, 28));
    capGeo.scale(1.16, 1, 0.88);
    var batteryCap = new THREE.Mesh(capGeo, darkBezelMat);
    batteryCap.position.set(0.13, -1.35, 0);
    deviceMeshGroup.add(batteryCap);

    // Molded vertical clamshell seam down backstrap of handle
    var seamGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.98, 8));
    var rearSeam = new THREE.Mesh(seamGeo, seamMat);
    rearSeam.position.set(0.515, -0.78, 0);
    rearSeam.rotation.z = -0.085;
    deviceMeshGroup.add(rearSeam);

    // 4 sculpted recessed neck louver ribs (authentic IRT215 flank detail)
    var louverGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.125, 10));
    for (var lv = 0; lv < 4; lv++) {
      for (var sideSign = -1; sideSign <= 1; sideSign += 2) {
        var louver = new THREE.Mesh(louverGeo, darkBezelMat);
        louver.position.set(-0.56 + lv * 0.082, 0.29, sideSign * 0.285);
        louver.rotation.z = 0.22;
        deviceMeshGroup.add(louver);
      }
    }

    // 3 tiny recessed stainless steel clamshell screw heads
    var screwGeo = trackGeo(new THREE.CylinderGeometry(0.020, 0.020, 0.022, 12));
    var screwPos = [
      [-0.30, 0.28, -0.29],
      [0.34, -0.22, -0.27],
      [0.24, -1.08, -0.26]
    ];
    for (var sc = 0; sc < screwPos.length; sc++) {
      var screw = new THREE.Mesh(screwGeo, metalMat);
      screw.position.set(screwPos[sc][0], screwPos[sc][1], screwPos[sc][2]);
      screw.rotation.x = Math.PI / 2;
      deviceMeshGroup.add(screw);
    }

    // Horizontal ergonomic finger ribs on front of grip
    var ribGeo = trackGeo(new THREE.CylinderGeometry(0.020, 0.020, 0.30, 12));
    for (var r = 0; r < 5; r++) {
      var rib = new THREE.Mesh(ribGeo, darkBezelMat);
      rib.position.set(-0.14 - r * 0.011, -0.44 - r * 0.145, 0);
      rib.rotation.x = Math.PI / 2;
      deviceMeshGroup.add(rib);
    }

    // 4. Trigger cavity recess + Sculpted yellow concave finger trigger
    var triggerRecess = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.36, 0.22)), seamMat);
    triggerRecess.position.set(-0.14, -0.06, 0);
    deviceMeshGroup.add(triggerRecess);

    var triggerShape = new THREE.Shape();
    triggerShape.moveTo(-0.12, 0.12);
    triggerShape.quadraticCurveTo(-0.42, 0.04, -0.34, -0.29);
    triggerShape.lineTo(-0.16, -0.27);
    triggerShape.quadraticCurveTo(-0.24, -0.04, -0.07, 0.09);
    triggerShape.closePath();

    var triggerGeo = trackGeo(
      new THREE.ExtrudeGeometry(triggerShape, {
        depth: 0.15,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.024,
        bevelSegments: 4,
        curveSegments: 14
      })
    );
    triggerGeo.translate(0, 0, -0.075);
    deviceMeshGroup.add(new THREE.Mesh(triggerGeo, yellowMat));

    // 5. Rounded Circular-Oval Front Optical Muzzle + Recessed Fresnel IR Lens + Laser Aperture
    var muzzleX = -1.03;
    var muzzleFrameShape = createStadiumPath(0, 0.61, 0.56, 0.71, 0.26);
    var lensApertureHole = new THREE.Path();
    lensApertureHole.absarc(0, 0.53, 0.205, 0, Math.PI * 2, true);
    muzzleFrameShape.holes.push(lensApertureHole);

    var laserHole = new THREE.Path();
    laserHole.absarc(0, 0.85, 0.048, 0, Math.PI * 2, true);
    muzzleFrameShape.holes.push(laserHole);

    var muzzleFrameGeo = trackGeo(
      new THREE.ExtrudeGeometry(muzzleFrameShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.042,
        bevelSize: 0.035,
        bevelSegments: 5,
        curveSegments: 24
      })
    );
    muzzleFrameGeo.rotateY(-Math.PI / 2);
    var muzzleFrame = new THREE.Mesh(muzzleFrameGeo, yellowMat);
    muzzleFrame.position.set(muzzleX + 0.11, 0, 0);
    deviceMeshGroup.add(muzzleFrame);

    // Recessed matte-black IR optical barrel liner + stepped concentric baffles
    var barrelOuterGeo = trackGeo(new THREE.CylinderGeometry(0.212, 0.212, 0.24, 32, 1, true));
    var barrelOuter = new THREE.Mesh(barrelOuterGeo, barrelWallMat);
    barrelOuter.position.set(muzzleX + 0.06, 0.53, 0);
    barrelOuter.rotation.z = Math.PI / 2;
    deviceMeshGroup.add(barrelOuter);

    var laserTubeGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.20, 16, 1, true));
    var laserTube = new THREE.Mesh(laserTubeGeo, barrelWallMat);
    laserTube.position.set(muzzleX + 0.05, 0.85, 0);
    laserTube.rotation.z = Math.PI / 2;
    deviceMeshGroup.add(laserTube);

    var sensorRingGeo = trackGeo(new THREE.TorusGeometry(0.205, 0.020, 14, 36));
    var sensorRing = new THREE.Mesh(sensorRingGeo, metalMat);
    sensorRing.position.set(muzzleX - 0.02, 0.53, 0);
    sensorRing.rotation.y = Math.PI / 2;
    deviceMeshGroup.add(sensorRing);

    var innerBaffleGeo = trackGeo(new THREE.TorusGeometry(0.155, 0.013, 10, 32));
    var innerBaffle = new THREE.Mesh(innerBaffleGeo, darkBezelMat);
    innerBaffle.position.set(muzzleX + 0.015, 0.53, 0);
    innerBaffle.rotation.y = Math.PI / 2;
    deviceMeshGroup.add(innerBaffle);

    var irLensGeo = trackGeo(new THREE.CircleGeometry(0.16, 32));
    var irLens = new THREE.Mesh(irLensGeo, lensMat);
    irLens.position.set(muzzleX + 0.028, 0.53, 0);
    irLens.rotation.y = -Math.PI / 2;
    deviceMeshGroup.add(irLens);

    // Recessed upper laser diode brass/steel bezel & glowing red emitter diode core
    var laserBezelGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.011, 10, 24));
    var laserBezel = new THREE.Mesh(laserBezelGeo, metalMat);
    laserBezel.position.set(muzzleX - 0.02, 0.85, 0);
    laserBezel.rotation.y = Math.PI / 2;
    deviceMeshGroup.add(laserBezel);

    var diodeMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff3b4a })
    );
    var diodeGeo = trackGeo(new THREE.CircleGeometry(0.030, 16));
    var diodeMesh = new THREE.Mesh(diodeGeo, diodeMat);
    diodeMesh.position.set(muzzleX + 0.02, 0.85, 0);
    diodeMesh.rotation.y = -Math.PI / 2;
    deviceMeshGroup.add(diodeMesh);

    // 6. Pulsing Red Laser Beam (Additive soft glow + crisp beam core + optical target bloom)
    var laserGroup = new THREE.Group();
    laserGroup.position.set(muzzleX + 0.01, 0.85, 0);

    var beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: beamAlphaTex,
        color: cfg.colors.laserRed,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    var beamGeo = trackGeo(new THREE.CylinderGeometry(0.0075, 0.013, cfg.laserLength, 12));
    var beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.rotation.z = Math.PI / 2;
    beamMesh.position.x = -cfg.laserLength / 2;
    laserGroup.add(beamMesh);

    var dotMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffb3ba,
        transparent: true,
        opacity: 0.98
      })
    );
    var dotGeo = trackGeo(new THREE.SphereGeometry(0.020, 12, 12));
    var dotMesh = new THREE.Mesh(dotGeo, dotMat);
    dotMesh.position.x = -cfg.laserLength;
    laserGroup.add(dotMesh);

    var laserGlowTex = trackTex(createLaserGlowTexture());
    var haloMat = trackMat(
      new THREE.SpriteMaterial({
        map: laserGlowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    var haloMesh = new THREE.Sprite(haloMat);
    haloMesh.position.set(-cfg.laserLength, 0, 0);
    haloMesh.scale.set(0.24, 0.24, 1);
    laserGroup.add(haloMesh);

    laserGroup.visible = !!cfg.laserEnabled;
    deviceMeshGroup.add(laserGroup);

    // 7. Molded Recessed Side Nameplate Pocket + Alpha-Masked Rounded Decals on BOTH Flanks
    var decalPocketShape = createStadiumPath(0, 0, 0.86, 0.41, 0.085);
    var decalPocketGeo = trackGeo(
      new THREE.ExtrudeGeometry(decalPocketShape, {
        depth: 0.025,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 3,
        curveSegments: 14
      })
    );
    var sideDecalTex = trackTex(createSideDecalTexture());
    var sideDecalMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: sideDecalTex,
        transparent: true,
        alphaTest: 0.2,
        roughness: 0.36,
        metalness: 0.08,
        envMapIntensity: 1.05
      })
    );
    var sideDecalGeo = trackGeo(new THREE.PlaneGeometry(0.84, 0.40));

    var pocketLeft = new THREE.Mesh(decalPocketGeo, darkBezelMat);
    pocketLeft.position.set(-0.20, 0.66, 0.312);
    deviceMeshGroup.add(pocketLeft);

    var decalRight = new THREE.Mesh(sideDecalGeo, sideDecalMat);
    decalRight.position.set(-0.20, 0.66, 0.351);
    deviceMeshGroup.add(decalRight);

    var pocketRight = new THREE.Mesh(decalPocketGeo, darkBezelMat);
    pocketRight.position.set(-0.20, 0.66, -0.312);
    pocketRight.rotation.y = Math.PI;
    deviceMeshGroup.add(pocketRight);

    var decalLeft = new THREE.Mesh(sideDecalGeo, sideDecalMat);
    decalLeft.position.set(-0.20, 0.66, -0.351);
    decalLeft.rotation.y = Math.PI;
    deviceMeshGroup.add(decalLeft);

    // 8. Rounded Stadium Rear Bezel + Chamfered LCD Window + 3 Molded Pill Buttons (MODE, °C/°F, Laser)
    var rearPanel = new THREE.Group();
    rearPanel.position.set(0.71, 0.48, 0);
    rearPanel.rotation.z = -0.17; // Matches sloped lofted barrel rear face (-0.17 rad)

    // Outer dark rubber shock bumper (stadium shape rotated so its face normal is +X)
    var outerBezelShape = createStadiumPath(0, 0, 0.68, 1.14, 0.28);
    var outerBezelGeo = trackGeo(
      new THREE.ExtrudeGeometry(outerBezelShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.045,
        bevelSize: 0.038,
        bevelSegments: 5,
        curveSegments: 22
      })
    );
    outerBezelGeo.rotateY(Math.PI / 2);
    rearPanel.add(new THREE.Mesh(outerBezelGeo, darkBezelMat));

    // Inner yellow bezel frame around LCD and button pad
    var innerYellowShape = createStadiumPath(0, -0.02, 0.57, 1.02, 0.24);
    var innerYellowGeo = trackGeo(
      new THREE.ExtrudeGeometry(innerYellowShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.016,
        bevelSegments: 3,
        curveSegments: 20
      })
    );
    innerYellowGeo.rotateY(Math.PI / 2);
    var innerYellowMesh = new THREE.Mesh(innerYellowGeo, yellowMat);
    innerYellowMesh.position.x = 0.12;
    rearPanel.add(innerYellowMesh);

    // Dark sculpted upper faceplate framing GENERAL/IRT215 header and LCD window
    var screenHoodShape = createStadiumPath(0, 0.15, 0.49, 0.61, 0.16);
    var screenHoodGeo = trackGeo(
      new THREE.ExtrudeGeometry(screenHoodShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 3,
        curveSegments: 16
      })
    );
    screenHoodGeo.rotateY(Math.PI / 2);
    var screenHoodMesh = new THREE.Mesh(screenHoodGeo, darkBezelMat);
    screenHoodMesh.position.x = 0.16;
    rearPanel.add(screenHoodMesh);

    // Rear top GENERAL / IRT215 header plate
    var headerTex = trackTex(createRearHeaderTexture());
    var headerMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: headerTex,
        roughness: 0.4,
        metalness: 0.05
      })
    );
    var headerGeo = trackGeo(new THREE.PlaneGeometry(0.41, 0.15));
    var headerMesh = new THREE.Mesh(headerGeo, headerMat);
    headerMesh.position.set(0.199, 0.36, 0);
    headerMesh.rotation.y = Math.PI / 2;
    rearPanel.add(headerMesh);

    // Glowing Cyan 7-Segment LCD CanvasTexture
    var lcdObj = createLcdCanvasTexture(cfg);
    trackTex(lcdObj.texture);
    var lcdMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: lcdObj.texture,
        emissive: new THREE.Color(cfg.colors.lcdBg),
        emissiveMap: lcdObj.texture,
        emissiveIntensity: 0.58,
        roughness: 0.25,
        metalness: 0.04
      })
    );
    var lcdGeo = trackGeo(new THREE.PlaneGeometry(0.41, 0.335));
    var lcdMesh = new THREE.Mesh(lcdGeo, lcdMat);
    lcdMesh.position.set(0.199, 0.09, 0);
    lcdMesh.rotation.y = Math.PI / 2;
    rearPanel.add(lcdMesh);

    // Clearcoat protective glass over LCD (picks up real studio softbox highlights)
    var glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.14,
        roughness: 0.04,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.8
      })
    );
    var glassGeo = trackGeo(new THREE.PlaneGeometry(0.42, 0.345));
    var glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.set(0.205, 0.09, 0);
    glassMesh.rotation.y = Math.PI / 2;
    rearPanel.add(glassMesh);

    // 3 tactile molded pill buttons matching real IRT215: MODE, °C/°F, and lower Laser Starburst
    var wellShape = createStadiumPath(0, 0, 0.204, 0.126, 0.056);
    var wellGeo = trackGeo(
      new THREE.ExtrudeGeometry(wellShape, {
        depth: 0.014,
        bevelEnabled: false,
        curveSegments: 12
      })
    );
    wellGeo.rotateY(Math.PI / 2);

    var pillShape = createStadiumPath(0, 0, 0.18, 0.105, 0.048);
    var pillGeo = trackGeo(
      new THREE.ExtrudeGeometry(pillShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 3,
        curveSegments: 12
      })
    );
    pillGeo.rotateY(Math.PI / 2);

    var pillFaceGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.092));
    var btnSpecs = [
      { kind: 'MODE', y: -0.225, z: -0.118 },
      { kind: '°C/°F', y: -0.225, z: 0.118 },
      { kind: 'LASER', y: -0.375, z: 0 }
    ];
    for (var b = 0; b < btnSpecs.length; b++) {
      var spec = btnSpecs[b];
      var btnWell = new THREE.Mesh(wellGeo, darkBezelMat);
      btnWell.position.set(0.170, spec.y, spec.z);
      rearPanel.add(btnWell);

      var btnBody = new THREE.Mesh(pillGeo, yellowMat);
      btnBody.position.set(0.172, spec.y, spec.z);
      rearPanel.add(btnBody);

      var btnTex = trackTex(createButtonLabelTexture(spec.kind));
      var btnFaceMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: btnTex,
          roughness: 0.38,
          metalness: 0.04
        })
      );
      var btnFace = new THREE.Mesh(pillFaceGeo, btnFaceMat);
      btnFace.position.set(0.205, spec.y, spec.z);
      btnFace.rotation.y = Math.PI / 2;
      rearPanel.add(btnFace);
    }

    deviceMeshGroup.add(rearPanel);

    // Center & scale device cleanly inside the stage
    deviceMeshGroup.scale.set(0.84, 0.84, 0.84);
    deviceMeshGroup.position.set(0, 0.14, 0);
    root.add(deviceMeshGroup);

    // 9. Soft elliptical ground shadow underneath device
    var shadowTex = trackTex(createShadowTexture());
    var shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      })
    );
    var shadowGeo = trackGeo(new THREE.PlaneGeometry(1.65, 1.2));
    var shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.24, 0);

    return {
      deviceGroup: root,
      shadowMesh: shadowMesh,
      laserGroup: laserGroup,
      beamMat: beamMat,
      dotMat: dotMat,
      haloMat: haloMat,
      haloMesh: haloMesh,
      updateLcdReading: lcdObj.drawReading,
      dispose: function () {
        disposables.geometries.forEach(function (g) { g.dispose(); });
        disposables.materials.forEach(function (m) { m.dispose(); });
        disposables.textures.forEach(function (t) { t.dispose(); });
      }
    };
  }

  /* ========================================================================
     SPEC BADGE COUNT-UP HELPER
     ======================================================================== */
  function animateSpecBadgeCountUp(container, cfg) {
    var valEl = container.querySelector(cfg.specValSelector);
    if (!valEl) return;
    var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced && !cfg.ignoreReducedMotion) {
      valEl.textContent = '-20 to 400 °C';
      return;
    }
    var start = null;
    var duration = cfg.badgeCountUpDurationMs;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var currentMax = Math.round(eased * 400);
      valEl.textContent = '-20 to ' + currentMax + ' °C';
      if (p < 1) requestAnimationFrame(step);
      else valEl.textContent = '-20 to 400 °C';
    }
    requestAnimationFrame(step);
  }

  /* ========================================================================
     REUSABLE COMPONENT CLASS: IRThermometer3D
     ======================================================================== */
  function IRThermometer3D(container, userConfig) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.config = deepMerge(IRT215_CONFIG, userConfig || {});
    this.disposed = false;
    this.isInitialized = false;
    this.isVisible = true;
    this.isDragging = false;
    this.rafId = null;
    this.hoverTimer = null;
    this.resumeTimer = null;
    this.resumeAtMs = 0;
    this.autoRotateActive = true;
    this.rotY = -0.58; // Starting hero 3/4 angle showcasing side decal, yellow top, and rear LCD
    this.basePitch = (this.config.pitchTiltDeg * Math.PI) / 180;
    this.rotX = this.basePitch;
    this.velY = 0;
    this.velX = 0;
    this.lastTime = performance.now();
    this.startTime = this.lastTime;

    if (!this.container) return;
    this._setupObservers();
  }

  IRThermometer3D.prototype._setupObservers = function () {
    var self = this;

    // Initialize only once the hero card enters the viewport (threshold 0.01)
    if ('IntersectionObserver' in window) {
      this._io = new IntersectionObserver(
        function (entries) {
          var entry = entries[0];
          if (!entry) return;
          self.isVisible = !!entry.isIntersecting;
          if (entry.isIntersecting && !self.isInitialized) {
            self._initScene();
          } else if (self.isInitialized) {
            self._syncAnimationLoop();
          }
        },
        { threshold: 0.01 }
      );
      this._io.observe(this.container);
    } else {
      this._initScene();
    }

    this._onVisibilityChange = function () {
      self._syncAnimationLoop();
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  };

  IRThermometer3D.prototype._initScene = function () {
    if (this.isInitialized || this.disposed) return;
    this.isInitialized = true;

    if (typeof window.THREE === 'undefined' || !hasWebGLSupport()) {
      return; // Leave static fallback <picture> visible
    }

    var cfg = this.config;
    var rect = this.container.getBoundingClientRect();
    var width = Math.max(rect.width || 480, 100);
    var height = Math.max(rect.height || 300, 100);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (_) {
      return; // Fallback silently to static hero photo
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    this.mountEl = document.createElement('div');
    this.mountEl.className = 'hero-3d-mount';
    this.mountEl.setAttribute('aria-hidden', 'true');
    this.mountEl.appendChild(this.renderer.domElement);
    this.container.appendChild(this.mountEl);

    this.scene = new THREE.Scene();
    this.envRT = createStudioEnvMap(this.renderer);
    if (this.envRT && this.envRT.texture) {
      this.scene.environment = this.envRT.texture;
    }

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    this.camera.position.set(0, 0.08, 5.1);

    // Studio lighting: Hemisphere + White Key + Warm Yellow Rim + Cool Blue Fill
    var hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0b0f1a, 0.42);
    this.scene.add(hemiLight);

    var keyLight = new THREE.DirectionalLight(cfg.colors.keyLight, 1.05);
    keyLight.position.set(3.2, 4.4, 4.6);
    this.scene.add(keyLight);

    var yellowRimLight = new THREE.DirectionalLight(cfg.colors.yellowRimLight, 0.88);
    yellowRimLight.position.set(-4.0, 2.5, -3.2);
    this.scene.add(yellowRimLight);

    var blueFillLight = new THREE.DirectionalLight(cfg.colors.blueFillLight, 0.48);
    blueFillLight.position.set(2.8, -1.6, -2.5);
    this.scene.add(blueFillLight);

    this.model = buildIRT215Model(cfg);
    this.scene.add(this.model.deviceGroup);
    this.scene.add(this.model.shadowMesh);

    this._bindInteractions();
    this._setupResizeObserver();

    // Render first frame & trigger fade/scale-in + spec count-up
    this._renderFrame(0, 0, performance.now());
    this.container.classList.add('is-3d-ready');
    var self = this;
    requestAnimationFrame(function () {
      if (self.mountEl) self.mountEl.classList.add('is-visible');
    });
    animateSpecBadgeCountUp(this.container, cfg);

    this._syncAnimationLoop();
  };

  IRThermometer3D.prototype._setupResizeObserver = function () {
    var self = this;
    if ('ResizeObserver' in window) {
      this._ro = new ResizeObserver(function (entries) {
        if (!self.renderer || !self.camera || !entries.length) return;
        var cr = entries[0].contentRect;
        var w = Math.max(cr.width, 1);
        var h = Math.max(cr.height, 1);
        self.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        self.renderer.setSize(w, h, false);
        self.camera.aspect = w / h;
        self.camera.updateProjectionMatrix();
        self._renderFrame(0, (performance.now() - self.startTime) / 1000, performance.now());
      });
      this._ro.observe(this.container);
    }
  };

  IRThermometer3D.prototype._bindInteractions = function () {
    var self = this;
    var cfg = this.config;
    var el = this.mountEl;
    if (!el) return;

    var startX = 0;
    var startY = 0;
    var prevX = 0;
    var prevY = 0;
    var totalMove = 0;

    function scheduleAutoResume() {
      if (self.resumeTimer) clearTimeout(self.resumeTimer);
      self.resumeAtMs = performance.now() + cfg.autoResumeDelayMs;
      self.resumeTimer = setTimeout(function () {
        self.autoRotateActive = true;
        self.resumeAtMs = 0;
      }, cfg.autoResumeDelayMs);
    }

    this._onPointerDown = function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      self.isDragging = true;
      self.autoRotateActive = false;
      self.resumeAtMs = 0;
      if (self.resumeTimer) clearTimeout(self.resumeTimer);
      self.velX = 0;
      self.velY = 0;
      startX = prevX = e.clientX;
      startY = prevY = e.clientY;
      totalMove = 0;
      el.classList.add('is-dragging');
      if (el.setPointerCapture) {
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
    };

    this._onPointerMove = function (e) {
      if (!self.isDragging) return;
      var dx = e.clientX - prevX;
      var dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      totalMove += Math.abs(dx) + Math.abs(dy);

      self.velY = dx * cfg.dragSensitivity;
      self.velX = dy * cfg.dragSensitivity * 0.7;
      self.rotY += self.velY;
      self.rotX = Math.max(-0.55, Math.min(0.65, self.rotX + self.velX));
    };

    this._onPointerUp = function (e) {
      if (!self.isDragging) return;
      self.isDragging = false;
      el.classList.remove('is-dragging');
      if (el.releasePointerCapture && e && e.pointerId !== undefined) {
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      scheduleAutoResume();

      // Open product quick-view modal only on clean tap/click without drag
      if (e && totalMove < 6 && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) {
        if (typeof window.openProductModal === 'function') {
          window.openProductModal(14);
        }
      }
    };

    this._onPointerCancel = function () {
      if (!self.isDragging) return;
      self.isDragging = false;
      el.classList.remove('is-dragging');
      scheduleAutoResume();
    };

    // Hover LCD temperature cycling
    var readingIdx = 0;
    this._onPointerEnter = function () {
      if (self.hoverTimer) return;
      self.hoverTimer = setInterval(function () {
        if (!self.model) return;
        readingIdx = (readingIdx + 1) % cfg.lcd.hoverValues.length;
        self.model.updateLcdReading(cfg.lcd.hoverValues[readingIdx]);
      }, cfg.lcd.hoverIntervalMs);
    };

    this._onPointerLeave = function () {
      if (self.hoverTimer) {
        clearInterval(self.hoverTimer);
        self.hoverTimer = null;
      }
      if (self.model) {
        self.model.updateLcdReading(cfg.lcd.defaultValue);
      }
      if (self.isDragging) {
        self.isDragging = false;
        el.classList.remove('is-dragging');
        scheduleAutoResume();
      }
    };

    el.addEventListener('pointerdown', this._onPointerDown);
    el.addEventListener('pointermove', this._onPointerMove);
    el.addEventListener('pointerup', this._onPointerUp);
    el.addEventListener('pointercancel', this._onPointerCancel);
    el.addEventListener('pointerenter', this._onPointerEnter);
    el.addEventListener('pointerleave', this._onPointerLeave);
    window.addEventListener('blur', this._onPointerCancel);
  };

  IRThermometer3D.prototype._syncAnimationLoop = function () {
    var shouldRun = !this.disposed && this.isVisible && !document.hidden;
    if (shouldRun && !this.rafId) {
      this.lastTime = performance.now();
      var self = this;
      var tick = function () {
        if (self.disposed || !self.isVisible || document.hidden) {
          self.rafId = null;
          return;
        }
        var now = performance.now();
        var rawDt = (now - self.lastTime) / 1000;
        var dt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, 0.1) : 0;
        self.lastTime = now;
        var elapsedSec = (now - self.startTime) / 1000;
        self._renderFrame(dt, Number.isFinite(elapsedSec) ? elapsedSec : 0, now);
        self.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    } else if (!shouldRun && this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  };

  IRThermometer3D.prototype._renderFrame = function (dt, elapsedSec, nowMs) {
    if (!this.renderer || !this.scene || !this.camera || !this.model) return;
    var cfg = this.config;
    var osReducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var useSlowMotion = osReducedMotion && !cfg.ignoreReducedMotion;
    var t = Number.isFinite(elapsedSec) ? elapsedSec : 0;
    var currentMs = Number.isFinite(nowMs) ? nowMs : performance.now();
    var safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;

    if (!this.isDragging && !this.autoRotateActive && this.resumeAtMs > 0 && currentMs >= this.resumeAtMs) {
      this.autoRotateActive = true;
      this.resumeAtMs = 0;
    }

    if (!this.isDragging) {
      if (Math.abs(this.velY) > 0.0001 || Math.abs(this.velX) > 0.0001) {
        this.rotY += this.velY;
        this.rotX = Math.max(-0.55, Math.min(0.65, this.rotX + this.velX));
        this.velY *= cfg.inertiaDamping;
        this.velX *= cfg.inertiaDamping;
      } else if (this.autoRotateActive) {
        var period = useSlowMotion ? cfg.reducedMotionRotationPeriodSeconds : cfg.rotationPeriodSeconds;
        var angularSpeed = (Math.PI * 2) / Math.max(period, 1);
        this.rotY += angularSpeed * safeDt;
        // Smoothly ease pitch back toward configured ~8° tilt
        this.rotX += (this.basePitch - this.rotX) * Math.min(safeDt * 3, 1);
      }
    }

    // Gentle vertical float (disabled in reduced-motion mode when ignoreReducedMotion is false) + inverse shadow scaling
    var floatY = useSlowMotion ? 0 : Math.sin(t * cfg.floatSpeed) * cfg.floatAmplitude;
    this.model.deviceGroup.position.y = floatY;
    this.model.deviceGroup.rotation.y = this.rotY;
    this.model.deviceGroup.rotation.x = this.rotX;

    var shadowScale = 1 - floatY * 1.4;
    this.model.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    this.model.shadowMesh.material.opacity = 0.62 - floatY * 1.1;

    // Pulsing laser beam & dot
    if (this.model.laserGroup.visible) {
      var pulse = useSlowMotion ? 1 : 0.68 + 0.32 * Math.sin(t * cfg.laserPulseSpeed);
      this.model.beamMat.opacity = 0.55 + 0.35 * pulse;
      this.model.dotMat.opacity = 0.72 + 0.28 * pulse;
      this.model.haloMat.opacity = 0.62 + 0.35 * pulse;
      var dotScale = 0.24 * (0.85 + 0.28 * pulse);
      this.model.haloMesh.scale.set(dotScale, dotScale, 1);
    }

    this.renderer.render(this.scene, this.camera);
  };

  IRThermometer3D.prototype.setLaser = function (enabled) {
    this.config.laserEnabled = !!enabled;
    if (this.model && this.model.laserGroup) {
      this.model.laserGroup.visible = !!enabled;
    }
  };

  IRThermometer3D.prototype.dispose = function () {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.hoverTimer) clearInterval(this.hoverTimer);
    if (this.resumeTimer) clearTimeout(this.resumeTimer);
    if (this._io) this._io.disconnect();
    if (this._ro) this._ro.disconnect();
    if (this._onVisibilityChange) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (this.mountEl) {
      this.mountEl.removeEventListener('pointerdown', this._onPointerDown);
      this.mountEl.removeEventListener('pointermove', this._onPointerMove);
      this.mountEl.removeEventListener('pointerup', this._onPointerUp);
      this.mountEl.removeEventListener('pointercancel', this._onPointerCancel);
      this.mountEl.removeEventListener('pointerenter', this._onPointerEnter);
      this.mountEl.removeEventListener('pointerleave', this._onPointerLeave);
      if (this.mountEl.parentNode) this.mountEl.parentNode.removeChild(this.mountEl);
    }
    if (this._onPointerCancel) {
      window.removeEventListener('blur', this._onPointerCancel);
    }
    if (this.model) this.model.dispose();
    if (this.envRT && typeof this.envRT.dispose === 'function') this.envRT.dispose();
    if (this.renderer) this.renderer.dispose();
    if (this.container) this.container.classList.remove('is-3d-ready');
  };

  window.IRThermometer3D = IRThermometer3D;
  window.IRT215_3D_CONFIG = IRT215_CONFIG;

  function autoMount() {
    var stageEl = document.querySelector(IRT215_CONFIG.containerSelector);
    if (!stageEl || stageEl.__irt215Instance) return;
    stageEl.__irt215Instance = new IRThermometer3D(stageEl);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
})();

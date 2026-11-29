// Interactive 360° / 180°-Cutaway 3D WebGL Spindle Assembly Viewer for GAMET Bearings
// Zero external dependencies (~14 KB). Renders Rear Type 'P' Spring-Preloaded Single-Row Bearing +
// Stepped Chrome Spindle Shaft + Splined Drive Gear + Front Type 'H' Double-Row Flanged Bearing.
(function () {
  const host = document.getElementById("spindleStudio");
  if (!host) return;

  const tabs = [...host.querySelectorAll("[data-sp-mode]")];
  const panes = [...host.querySelectorAll("[data-sp-pane]")];
  const canvas = document.getElementById("spindleCanvas");
  const cutBtn = document.getElementById("spCutBtn");
  const spinBtn = document.getElementById("spSpinBtn");
  const resetBtn = document.getElementById("spResetBtn");
  const explodeInput = document.getElementById("spExplode");

  let glReady = false;
  let running = false;

  function setMode(mode) {
    tabs.forEach((b) => {
      const on = b.dataset.spMode === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    panes.forEach((p) => { p.hidden = p.dataset.spPane !== mode; });
    if (mode === "360") {
      if (!glReady) initWebGL();
      running = true;
      resize();
    } else {
      running = false;
    }
  }
  tabs.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.spMode)));
  document.querySelectorAll("[data-open-sp-mode]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      setMode(el.dataset.openSpMode);
      host.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // ---------------- WebGL1 Metallic CAD Engine ----------------
  let gl, prog, uMVP, uModel, uEye;
  let meshes = [];
  let yaw = -0.38, pitch = 0.22, dist = 8.5;
  let targetYaw = -0.38, targetPitch = 0.22, targetDist = 8.5;
  let cut180 = true, spinning = true, explode = 0, spinAngle = 0;

  function matMul(a, b) {
    const o = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        o[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
      }
    }
    return o;
  }
  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function lookAt(ex, ey, ez, cx, cy, cz) {
    let zx = ex - cx, zy = ey - cy, zz = ez - cz;
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * ex + xy * ey + xz * ez), -(yx * ex + yy * ey + yz * ez), -(zx * ex + zy * ey + zz * ez), 1
    ]);
  }
  function modelMat(tx, rotX) {
    const c = Math.cos(rotX), s = Math.sin(rotX);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, tx, 0, 0, 1]);
  }

  // Ear-clipping triangulation for arbitrary (convex or concave) 2D cross-section polygons
  function polySignedArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      a += x0 * y1 - x1 * y0;
    }
    return a * 0.5;
  }
  function triangulate2D(rawPts) {
    const ccw = polySignedArea(rawPts) >= 0;
    const idx = rawPts.map((_, i) => i);
    if (!ccw) idx.reverse();
    const tris = [];
    let guard = 0;
    while (idx.length > 3 && guard++ < 400) {
      let clipped = false;
      for (let i = 0; i < idx.length; i++) {
        const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length];
        const [ax, ay] = rawPts[i0], [bx, by] = rawPts[i1], [cx, cy] = rawPts[i2];
        if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) <= 1e-7) continue;
        let inside = false;
        for (const k of idx) {
          if (k === i0 || k === i1 || k === i2) continue;
          const [px, py] = rawPts[k];
          const c1 = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
          const c2 = (cx - bx) * (py - by) - (cy - by) * (px - bx);
          const c3 = (ax - cx) * (py - cy) - (ay - cy) * (px - cx);
          if (c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7) { inside = true; break; }
        }
        if (!inside) {
          tris.push([i0, i1, i2]);
          idx.splice(i, 1);
          clipped = true;
          break;
        }
      }
      if (!clipped) break;
    }
    if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
    return tris;
  }

  // Geometry builder: positions, normals, colors
  function createBuilder() {
    const pos = [], nor = [], col = [];
    function tri(ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, r, g, b) {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      col.push(r, g, b, r, g, b, r, g, b);
    }
    function quad(p0, p1, p2, p3, n0, n1, n2, n3, c) {
      pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      nor.push(...n0, ...n1, ...n2, ...n0, ...n2, ...n3);
      for (let k = 0; k < 6; k++) col.push(c[0], c[1], c[2]);
    }
    // Revolve a closed 2D polygon [(x, r), ...] around the X axis from phi0 to phi1
    function revolve(pts, phi0, phi1, segs, color, cutCapColor) {
      const orient = polySignedArea(pts) >= 0 ? 1 : -1;
      for (let s = 0; s < segs; s++) {
        const a0 = phi0 + (phi1 - phi0) * (s / segs);
        const a1 = phi0 + (phi1 - phi0) * ((s + 1) / segs);
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        for (let i = 0; i < pts.length; i++) {
          const [xA, rA] = pts[i], [xB, rB] = pts[(i + 1) % pts.length];
          const dx = xB - xA, dr = rB - rA;
          const len = Math.hypot(dx, dr) || 1;
          // Outward 2D normal for CCW polygon is (dr, -dx) * orient
          const nx = (dr / len) * orient, nr = (-dx / len) * orient;
          const p0 = [xA, rA * c0, rA * s0], p1 = [xB, rB * c0, rB * s0];
          const p2 = [xB, rB * c1, rB * s1], p3 = [xA, rA * c1, rA * s1];
          const n0 = [nx, nr * c0, nr * s0], n3 = [nx, nr * c1, nr * s1];
          quad(p0, p1, p2, p3, n0, n0, n3, n3, color);
        }
      }
      // Cap the cutaway planes cleanly via ear-clipped triangles
      if (phi1 - phi0 < Math.PI * 1.99) {
        const cc = cutCapColor || color;
        const capTris = triangulate2D(pts);
        for (const [ang, sgn] of [[phi0, -1], [phi1, 1]]) {
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const nx = 0, ny = -sa * sgn, nz = ca * sgn;
          for (const [i0, i1, i2] of capTris) {
            const [xA, rA] = pts[i0], [xB, rB] = pts[i1], [xC, rC] = pts[i2];
            tri(xA, rA * ca, rA * sa, xB, rB * ca, rB * sa, xC, rC * ca, rC * sa, nx, ny, nz, cc[0], cc[1], cc[2]);
          }
        }
      }
    }
    // Tapered roller tilted along cone raceway around X axis at angle theta
    function rollerRing(x0, x1, rMid0, rMid1, rad0, rad1, count, color, hollowColor) {
      for (let k = 0; k < count; k++) {
        const th = (k / count) * Math.PI * 2;
        const ct = Math.cos(th), st = Math.sin(th);
        const c0 = [x0, rMid0 * ct, rMid0 * st], c1 = [x1, rMid1 * ct, rMid1 * st];
        let ax = c1[0] - c0[0], ay = c1[1] - c0[1], az = c1[2] - c0[2];
        const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
        // Orthonormal basis u, v perpendicular to roller axis a
        const ux = 0, uy = -st, uz = ct;
        const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
        const seg = 12;
        for (let s = 0; s < seg; s++) {
          const b0 = (s / seg) * Math.PI * 2, b1 = ((s + 1) / seg) * Math.PI * 2;
          const nA = [ux * Math.cos(b0) + vx * Math.sin(b0), uy * Math.cos(b0) + vy * Math.sin(b0), uz * Math.cos(b0) + vz * Math.sin(b0)];
          const nB = [ux * Math.cos(b1) + vx * Math.sin(b1), uy * Math.cos(b1) + vy * Math.sin(b1), uz * Math.cos(b1) + vz * Math.sin(b1)];
          const p0 = [c0[0] + nA[0] * rad0, c0[1] + nA[1] * rad0, c0[2] + nA[2] * rad0];
          const p1 = [c1[0] + nA[0] * rad1, c1[1] + nA[1] * rad1, c1[2] + nA[2] * rad1];
          const p2 = [c1[0] + nB[0] * rad1, c1[1] + nB[1] * rad1, c1[2] + nB[2] * rad1];
          const p3 = [c0[0] + nB[0] * rad0, c0[1] + nB[1] * rad0, c0[2] + nB[2] * rad0];
          quad(p0, p1, p2, p3, nA, nA, nB, nB, color);
          // End caps with hollow center
          const hr0 = rad0 * 0.42, hr1 = rad1 * 0.42;
          const h0A = [c0[0] + nA[0] * hr0, c0[1] + nA[1] * hr0, c0[2] + nA[2] * hr0];
          const h0B = [c0[0] + nB[0] * hr0, c0[1] + nB[1] * hr0, c0[2] + nB[2] * hr0];
          quad(h0A, p0, p3, h0B, [-ax, -ay, -az], [-ax, -ay, -az], [-ax, -ay, -az], [-ax, -ay, -az], color);
          tri(c0[0], c0[1], c0[2], h0A[0], h0A[1], h0A[2], h0B[0], h0B[1], h0B[2], -ax, -ay, -az, hollowColor[0], hollowColor[1], hollowColor[2]);
          const h1A = [c1[0] + nA[0] * hr1, c1[1] + nA[1] * hr1, c1[2] + nA[2] * hr1];
          const h1B = [c1[0] + nB[0] * hr1, c1[1] + nB[1] * hr1, c1[2] + nB[2] * hr1];
          quad(h1A, h1B, p2, p1, [ax, ay, az], [ax, ay, az], [ax, ay, az], [ax, ay, az], color);
          tri(c1[0], c1[1], c1[2], h1B[0], h1B[1], h1B[2], h1A[0], h1A[1], h1A[2], ax, ay, az, hollowColor[0], hollowColor[1], hollowColor[2]);
        }
      }
    }
    // Ring of axial helical preload springs (for Type P bearing!)
    function springRing(x0, x1, rPitch, coilR, wireR, turns, count, phi0, phi1, color) {
      for (let k = 0; k < count; k++) {
        const th = (k / count) * Math.PI * 2;
        if (phi1 - phi0 < Math.PI * 1.99) {
          // Only show springs inside the kept half + 1 cutaway edge spring
          const norm = ((th - phi0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          if (norm > (phi1 - phi0) + 0.15) continue;
        }
        const cy = rPitch * Math.cos(th), cz = rPitch * Math.sin(th);
        const steps = turns * 10;
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps, t1 = (i + 1) / steps;
          const a0 = t0 * turns * Math.PI * 2, a1 = t1 * turns * Math.PI * 2;
          const pA = [x0 + (x1 - x0) * t0, cy + coilR * Math.cos(a0), cz + coilR * Math.sin(a0)];
          const pB = [x0 + (x1 - x0) * t1, cy + coilR * Math.cos(a1), cz + coilR * Math.sin(a1)];
          for (let s = 0; s < 6; s++) {
            const w0 = (s / 6) * Math.PI * 2, w1 = ((s + 1) / 6) * Math.PI * 2;
            const n0 = [Math.cos(w0), Math.sin(w0) * Math.cos(a0), Math.sin(w0) * Math.sin(a0)];
            const n1 = [Math.cos(w1), Math.sin(w1) * Math.cos(a1), Math.sin(w1) * Math.sin(a1)];
            quad(
              [pA[0] + n0[0] * wireR, pA[1] + n0[1] * wireR, pA[2] + n0[2] * wireR],
              [pB[0] + n0[0] * wireR, pB[1] + n0[1] * wireR, pB[2] + n0[2] * wireR],
              [pB[0] + n1[0] * wireR, pB[1] + n1[1] * wireR, pB[2] + n1[2] * wireR],
              [pA[0] + n1[0] * wireR, pA[1] + n1[1] * wireR, pA[2] + n1[2] * wireR],
              n0, n0, n1, n1, color
            );
          }
        }
      }
    }
    return { pos, nor, col, revolve, rollerRing, springRing };
  }

  function uploadMesh(b, group, spinMul) {
    const vao = {
      count: b.pos.length / 3,
      group,
      spinMul,
      pBuf: gl.createBuffer(),
      nBuf: gl.createBuffer(),
      cBuf: gl.createBuffer(),
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, vao.pBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.pos), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, vao.nBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.nor), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, vao.cBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.col), gl.STATIC_DRAW);
    return vao;
  }

  function buildSceneMeshes() {
    meshes = [];
    const C_STEEL = [0.84, 0.87, 0.92];
    const C_CHROME = [0.91, 0.94, 0.98];
    const C_CUT_STEEL = [0.72, 0.78, 0.86];
    const C_COBALT = [0.16, 0.42, 0.92];
    const C_SLATE = [0.12, 0.17, 0.26];
    const C_CUT_SLATE = [0.18, 0.25, 0.38];
    const C_GEAR = [0.28, 0.37, 0.52];
    const C_SPRING = [0.36, 0.62, 0.98];
    const C_DARK = [0.05, 0.08, 0.15];

    // Cut away camera-facing half (z > 0, phi in [0, PI]) and keep back half (phi in [PI, 2*PI])
    // so both top (phi = 2*PI) and bottom (phi = PI) cross-sections face straight toward the viewer!
    const phi0 = cut180 ? Math.PI : 0;
    const phi1 = Math.PI * 2;
    const segs = cut180 ? 30 : 48;

    // 1. Stepped Chrome Spindle Shaft & Chuck Nose Flange (hollow bore cutaway when cut180!)
    const bShaft = createBuilder();
    const sPhi0 = cut180 ? Math.PI * 0.72 : 0;
    const sPhi1 = Math.PI * 2;
    bShaft.revolve([
      [-3.55, 0.32], [-3.10, 0.32], [-3.10, 0.46], [-2.05, 0.46], [-2.05, 0.54],
      [0.95, 0.54], [0.95, 0.62], [2.85, 0.62], [2.85, 0.92], [3.12, 0.92],
      [3.12, 1.38], [3.46, 1.38], [3.46, 0.28], [-3.55, 0.28]
    ], sPhi0, sPhi1, 44, C_CHROME, C_CUT_STEEL);
    // Cobalt chamfer accent rings on chuck nose & rear tail
    bShaft.revolve([[3.08, 1.39], [3.15, 1.39], [3.15, 1.24], [3.08, 1.24]], 0, Math.PI * 2, 44, C_COBALT);
    bShaft.revolve([[-3.56, 0.40], [-3.34, 0.40], [-3.34, 0.31], [-3.56, 0.31]], 0, Math.PI * 2, 36, C_COBALT);
    meshes.push(uploadMesh(bShaft, "shaft", 1.0));

    // 2. Center Splined Drive Gear & Cobalt Hex Locknuts (group: gear)
    const bGear = createBuilder();
    bGear.revolve([[-0.52, 0.54], [-0.26, 0.54], [-0.26, 0.88], [-0.52, 0.88]], 0, Math.PI * 2, 6, C_COBALT); // Left Hex Locknut!
    bGear.revolve([[0.82, 0.62], [1.08, 0.62], [1.08, 0.96], [0.82, 0.96]], 0, Math.PI * 2, 6, C_COBALT);   // Right Hex Locknut!
    bGear.revolve([
      [-0.22, 0.55], [0.78, 0.55], [0.78, 1.26], [0.56, 1.26],
      [0.56, 0.94], [0.04, 0.94], [0.04, 1.12], [-0.22, 1.12]
    ], 0, Math.PI * 2, 40, C_GEAR);
    // Gear splines around middle hub
    bGear.rollerRing(0.05, 0.55, 0.95, 0.95, 0.045, 0.045, 22, C_STEEL, C_GEAR);
    meshes.push(uploadMesh(bGear, "gear", 1.0));

    // 3. Rear Support: Gamet 'P' Type Single-Row Spring-Preloaded Bearing & Housing (group: rear)
    const bRearStatic = createBuilder();
    // Rear dark-slate cast housing & labyrinth cap
    bRearStatic.revolve([
      [-3.18, 0.54], [-2.95, 0.54], [-2.95, 1.04], [-1.32, 1.04],
      [-1.32, 1.38], [-2.35, 1.38], [-2.35, 1.62], [-2.75, 1.62],
      [-2.75, 1.34], [-3.18, 1.06]
    ], phi0, phi1, segs, C_SLATE, C_CUT_SLATE);
    // Sliding Type 'P' Extended Outer Carrier Cup + Preload Springs!
    bRearStatic.revolve([
      [-2.82, 0.88], [-2.22, 0.78], [-2.22, 1.02], [-1.42, 1.02],
      [-1.42, 0.70], [-1.54, 0.70], [-1.54, 0.92], [-2.12, 0.92],
      [-2.12, 0.68], [-2.22, 0.68], [-2.22, 0.94], [-2.82, 0.98]
    ], phi0, phi1, segs, C_STEEL, C_CUT_STEEL);
    bRearStatic.springRing(-2.08, -1.56, 0.81, 0.075, 0.024, 6, 12, phi0, phi1, C_SPRING);
    // Rear Inner Cone & Cobalt Locknut
    bRearStatic.revolve([[-3.08, 0.46], [-2.86, 0.46], [-2.86, 0.68], [-3.08, 0.68]], 0, Math.PI * 2, 6, C_COBALT);
    bRearStatic.revolve([[-2.84, 0.47], [-2.22, 0.47], [-2.22, 0.64], [-2.84, 0.56]], phi0, phi1, segs, C_CHROME, C_CUT_STEEL);
    meshes.push(uploadMesh(bRearStatic, "rear", 0));

    const bRearRollers = createBuilder();
    bRearRollers.rollerRing(-2.78, -2.28, 0.72, 0.69, 0.085, 0.095, 14, C_CHROME, C_DARK);
    meshes.push(uploadMesh(bRearRollers, "rear", 0.45));

    // 4. Front Support: Gamet 'H' Type Double-Row Flanged Bearing & Headstock Nose (group: front)
    const bFrontStatic = createBuilder();
    // Cast headstock wall & front labyrinth cover
    bFrontStatic.revolve([
      [1.18, 1.24], [2.46, 1.24], [2.46, 1.54], [2.72, 1.54],
      [2.98, 1.18], [2.98, 0.96], [2.78, 0.96], [2.78, 1.16],
      [2.32, 1.82], [1.18, 1.82]
    ], phi0, phi1, segs, C_SLATE, C_CUT_SLATE);
    // Double-Row Flanged Outer Cup ('H' Type — integral locating flange on right!)
    bFrontStatic.revolve([
      [1.24, 1.04], [1.78, 0.95], [1.92, 0.95], [2.46, 1.04],
      [2.46, 1.44], [2.30, 1.44], [2.30, 1.22], [1.24, 1.22]
    ], phi0, phi1, segs, C_STEEL, C_CUT_STEEL);
    // Twin Inner Cones + Matched Spacer ('HE')
    bFrontStatic.revolve([
      [1.22, 0.63], [2.48, 0.63], [2.48, 0.76], [1.94, 0.84],
      [1.76, 0.84], [1.22, 0.76]
    ], phi0, phi1, segs, C_CHROME, C_CUT_STEEL);
    meshes.push(uploadMesh(bFrontStatic, "front", 0));

    const bFrontRollers = createBuilder();
    // Opposed Double-Row Tapered Hollow Rollers!
    bFrontRollers.rollerRing(1.28, 1.76, 0.90, 0.89, 0.088, 0.098, 16, C_CHROME, C_DARK);
    bFrontRollers.rollerRing(2.42, 1.94, 0.90, 0.89, 0.088, 0.098, 16, C_CHROME, C_DARK);
    meshes.push(uploadMesh(bFrontRollers, "front", 0.42));
  }

  function initWebGL() {
    if (!canvas) return;
    gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return;
    glReady = true;

    const vsSrc = `
      attribute vec3 aPos;
      attribute vec3 aNor;
      attribute vec3 aCol;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      varying vec3 vPos;
      varying vec3 vNor;
      varying vec3 vCol;
      void main() {
        vec4 wp = uModel * vec4(aPos, 1.0);
        vPos = wp.xyz;
        vNor = mat3(uModel) * aNor;
        vCol = aCol;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }`;
    const fsSrc = `
      precision mediump float;
      varying vec3 vPos;
      varying vec3 vNor;
      varying vec3 vCol;
      uniform vec3 uEye;
      void main() {
        vec3 N = normalize(vNor);
        vec3 V = normalize(uEye - vPos);
        if (dot(N, V) < 0.0) N = -N;
        vec3 L1 = normalize(vec3(0.55, 0.78, 0.62));
        vec3 L2 = normalize(vec3(-0.65, 0.35, -0.45));
        vec3 L3 = normalize(vec3(0.0, -0.85, 0.35));
        float d1 = max(dot(N, L1), 0.0);
        float d2 = max(dot(N, L2), 0.0);
        float d3 = max(dot(N, L3), 0.0);
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);
        float s1 = pow(max(dot(N, H1), 0.0), 46.0);
        float s2 = pow(max(dot(N, H2), 0.0), 24.0);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        // Studio sky/horizon metallic environment reflection
        vec3 R = reflect(-V, N);
        vec3 env = mix(vec3(0.08, 0.13, 0.24), vec3(0.82, 0.90, 1.0), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 base = vCol * (0.30 + 0.68 * d1 + 0.28 * d2 + 0.14 * d3);
        vec3 color = mix(base, env * vCol * 1.35, 0.26) + vec3(0.92, 0.96, 1.0) * (s1 * 0.62 + s2 * 0.22) + vec3(0.28, 0.55, 1.0) * fres * 0.24;
        gl_FragColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(0.92)), 1.0);
      }`;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    uMVP = gl.getUniformLocation(prog, "uMVP");
    uModel = gl.getUniformLocation(prog, "uModel");
    uEye = gl.getUniformLocation(prog, "uEye");

    gl.enable(gl.DEPTH_TEST);
    buildSceneMeshes();
    wireControls();
    requestAnimationFrame(frame);
  }

  function resize() {
    if (!gl || !canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(220, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function wireControls() {
    let dragging = false, lx = 0, ly = 0;
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true; lx = e.clientX; ly = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      targetYaw -= (e.clientX - lx) * 0.0085;
      targetPitch = Math.max(-1.25, Math.min(1.25, targetPitch + (e.clientY - ly) * 0.0085));
      lx = e.clientX; ly = e.clientY;
    });
    const up = () => { dragging = false; };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      targetDist = Math.max(5.2, Math.min(13.0, targetDist + e.deltaY * 0.004));
    }, { passive: false });

    cutBtn?.addEventListener("click", () => {
      cut180 = !cut180;
      cutBtn.textContent = cut180 ? "Cutaway: 180° Open" : "Cutaway: 360° Full";
      cutBtn.classList.toggle("active", cut180);
      buildSceneMeshes();
    });
    spinBtn?.addEventListener("click", () => {
      spinning = !spinning;
      spinBtn.textContent = spinning ? "Rotation: Live" : "Rotation: Paused";
      spinBtn.classList.toggle("active", spinning);
    });
    resetBtn?.addEventListener("click", () => {
      targetYaw = -0.38; targetPitch = 0.22; targetDist = 8.5;
      if (explodeInput) explodeInput.value = "0";
      explode = 0;
    });
    explodeInput?.addEventListener("input", (e) => {
      explode = Number(e.target.value) / 100;
    });
    window.addEventListener("resize", resize, { passive: true });
  }

  let lastT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!running || !gl) return;
    resize();
    const dt = Math.min(0.05, (t - (lastT || t)) / 1000);
    lastT = t;
    if (spinning) spinAngle += dt * 1.65;

    yaw += (targetYaw - yaw) * 0.16;
    pitch += (targetPitch - pitch) * 0.16;
    dist += (targetDist - dist) * 0.16;

    const ex = dist * Math.cos(pitch) * Math.sin(yaw);
    const ey = dist * Math.sin(pitch);
    const ez = dist * Math.cos(pitch) * Math.cos(yaw);

    gl.clearColor(0.045, 0.075, 0.155, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform3f(uEye, ex, ey, ez);

    const vp = matMul(perspective(0.62, canvas.width / canvas.height, 0.2, 40.0), lookAt(ex, ey, ez, 0.1, 0, 0));
    const aPos = gl.getAttribLocation(prog, "aPos");
    const aNor = gl.getAttribLocation(prog, "aNor");
    const aCol = gl.getAttribLocation(prog, "aCol");
    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aNor);
    gl.enableVertexAttribArray(aCol);

    const offsets = {
      rear: -explode * 1.45,
      gear: 0,
      front: explode * 1.35,
      shaft: explode * 0.35,
    };

    for (const m of meshes) {
      const mod = modelMat(offsets[m.group] || 0, spinAngle * m.spinMul);
      gl.uniformMatrix4fv(uModel, false, mod);
      gl.uniformMatrix4fv(uMVP, false, matMul(vp, mod));

      gl.bindBuffer(gl.ARRAY_BUFFER, m.pBuf);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.nBuf);
      gl.vertexAttribPointer(aNor, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.cBuf);
      gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }
})();

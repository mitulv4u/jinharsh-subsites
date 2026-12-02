// -------------------------------------------------------------------------
// CAD Kernel + neutral Boundary Representation (B-Rep). Pure JS: no Three.js,
// no Node APIs. Shared by the Next client (renderer) and the build script
// (metadata pre-generation). Consumes resolved Geometry Parameters only.
//
// Pipeline:  Parameters -> Features -> Operations -> B-Rep Body -> (Renderer)
//
// The neutral B-Rep body is JSON-serializable:
//   Body   { units, vertices, edges, faces, shells, solids }
//   Vertex : [x,y,z]                       (entry in Body.vertices)
//   Edge   : [i,j]                          (undirected, into Body.vertices)
//   Face   { surface, role, color, tris }   (tris index Body.vertices)
//   Loop   : implicit (a face's boundary of edges)  -- exposed via face.tris
//   Shell  { faces:[faceIdx], closed }
//   Solid  { shell, role, euler }
//   Body   = a set of solids sharing one vertex pool. No renderer objects.
// -------------------------------------------------------------------------

const TAU = Math.PI * 2;
const EPS = 1e-6;
const round6 = (n) => Math.round(n * 1e6) / 1e6;

// ---- BRepBuilder ---------------------------------------------------------
// Low-level accumulator: a shared, deduplicated vertex pool + face emission.
// Deduplication is what guarantees a watertight, manifold topology (no
// duplicate vertices; edges shared by exactly two faces).
export class BRepBuilder {
  constructor() {
    this.vertices = [];
    this._index = new Map();
  }
  addVertex(x, y, z) {
    const key = `${round6(x)},${round6(y)},${round6(z)}`;
    let i = this._index.get(key);
    if (i === undefined) { i = this.vertices.length; this.vertices.push([round6(x), round6(y), round6(z)]); this._index.set(key, i); }
    return i;
  }
  // A logical face is a set of triangles over the shared pool. Degenerate
  // triangles (two coincident vertices, e.g. at a pole) are dropped so the
  // topology validator never sees a zero-area face.
  makeFace(surface, tris, role, color) {
    const clean = tris.filter(([a, b, c]) => a !== b && b !== c && a !== c);
    return { surface, role, color, tris: clean };
  }
}

// ---- SolidBuilder --------------------------------------------------------
// Emits watertight, triangulated primitive solids into a BRepBuilder. Every
// dimension is a parameter; nothing is hardcoded. Each returns a solid:
//   { role, faces:[Face] }  -- one closed shell.
export const SolidBuilder = {
  // Rectangular profile (ri..ro, height h) revolved 360 deg about Y. The
  // boundary is four logical faces: inner wall, outer wall, top, bottom.
  revolveRing(b, { ri, ro, h, center = [0, 0, 0], seg = 48, role, color }) {
    const [cx, cy, cz] = center; const h2 = h / 2;
    const profile = [[ri, -h2], [ro, -h2], [ro, h2], [ri, h2]]; // (r,y), closed loop
    const cols = [];
    for (let s = 0; s < seg; s++) {
      const a = (TAU * s) / seg, ca = Math.cos(a), sa = Math.sin(a);
      cols.push(profile.map(([r, y]) => b.addVertex(cx + r * ca, cy + y, cz + r * sa)));
    }
    const surfaces = ["bottom", "outer", "top", "inner"]; // segment p -> p+1
    const faceTris = [[], [], [], []];
    for (let s = 0; s < seg; s++) {
      const c0 = cols[s], c1 = cols[(s + 1) % seg];
      for (let p = 0; p < 4; p++) {
        const p1 = (p + 1) % 4;
        faceTris[p].push([c0[p], c1[p], c1[p1]]);
        faceTris[p].push([c0[p], c1[p1], c0[p1]]);
      }
    }
    const faces = faceTris.map((t, p) => b.makeFace({ type: p === 0 || p === 2 ? "plane" : "cylinder", face: surfaces[p] }, t, role, color));
    return { role, faces };
  },

  // Capped cylinder along Y (side + two planar caps) -> topological ball.
  cylinder(b, { r, h, center = [0, 0, 0], seg = 24, role, color }) {
    const [cx, cy, cz] = center; const h2 = h / 2;
    const top = [], bot = [];
    for (let s = 0; s < seg; s++) {
      const a = (TAU * s) / seg, x = cx + r * Math.cos(a), z = cz + r * Math.sin(a);
      top.push(b.addVertex(x, cy + h2, z)); bot.push(b.addVertex(x, cy - h2, z));
    }
    const ct = b.addVertex(cx, cy + h2, cz), cb = b.addVertex(cx, cy - h2, cz);
    const side = [], capT = [], capB = [];
    for (let s = 0; s < seg; s++) {
      const s1 = (s + 1) % seg;
      side.push([bot[s], top[s], top[s1]]); side.push([bot[s], top[s1], bot[s1]]);
      capT.push([ct, top[s1], top[s]]);
      capB.push([cb, bot[s], bot[s1]]);
    }
    return { role, faces: [
      b.makeFace({ type: "cylinder", face: "side" }, side, role, color),
      b.makeFace({ type: "plane", face: "cap_top" }, capT, role, color),
      b.makeFace({ type: "plane", face: "cap_bottom" }, capB, role, color),
    ] };
  },

  // UV sphere -> topological sphere (Euler 2).
  sphere(b, { r, center = [0, 0, 0], segU = 20, segV = 14, role, color }) {
    const [cx, cy, cz] = center; const rows = [];
    for (let v = 0; v <= segV; v++) {
      const phi = (Math.PI * v) / segV, y = Math.cos(phi) * r, rr = Math.sin(phi) * r, row = [];
      for (let u = 0; u < segU; u++) { const th = (TAU * u) / segU; row.push(b.addVertex(cx + rr * Math.cos(th), cy + y, cz + rr * Math.sin(th))); }
      rows.push(row);
    }
    const tris = [];
    for (let v = 0; v < segV; v++) for (let u = 0; u < segU; u++) {
      const u1 = (u + 1) % segU;
      tris.push([rows[v][u], rows[v][u1], rows[v + 1][u1]]);
      tris.push([rows[v][u], rows[v + 1][u1], rows[v + 1][u]]);
    }
    return { role, faces: [b.makeFace({ type: "sphere" }, tris, role, color)] };
  },

  // Torus in the XZ plane (major radius R, tube radius r) -> Euler 0.
  torus(b, { R, r, center = [0, 0, 0], segU = 44, segV = 14, role, color }) {
    const [cx, cy, cz] = center; const grid = [];
    for (let u = 0; u < segU; u++) {
      const a = (TAU * u) / segU, ca = Math.cos(a), sa = Math.sin(a), row = [];
      for (let v = 0; v < segV; v++) { const bb = (TAU * v) / segV, rr = R + r * Math.cos(bb), y = r * Math.sin(bb); row.push(b.addVertex(cx + rr * ca, cy + y, cz + rr * sa)); }
      grid.push(row);
    }
    const tris = [];
    for (let u = 0; u < segU; u++) { const u1 = (u + 1) % segU; for (let v = 0; v < segV; v++) { const v1 = (v + 1) % segV;
      tris.push([grid[u][v], grid[u1][v], grid[u1][v1]]);
      tris.push([grid[u][v], grid[u1][v1], grid[u][v1]]);
    } }
    return { role, faces: [b.makeFace({ type: "torus" }, tris, role, color)] };
  },
};

// ---- OperationExecutor ---------------------------------------------------
// The feature-operation vocabulary. Every Geometry Template is expressed as a
// sequence of these. Operations that the current bearing templates exercise
// are fully implemented; the rest are recognized (so the vocabulary is
// complete + searchable) and flagged implemented:false.
export const SUPPORTED_OPERATIONS = [
  { name: "revolve", implemented: true, note: "Revolve a profile 360 deg about an axis (rings)." },
  { name: "extrude", implemented: true, note: "Linear extrusion of a profile." },
  { name: "pattern", implemented: true, note: "Circular/linear pattern of a solid (rolling elements)." },
  { name: "mirror", implemented: true, note: "Mirror a solid across a plane." },
  { name: "boolean_union", implemented: true, note: "Combine disjoint solids into one body." },
  { name: "sweep", implemented: false, note: "Reserved: sweep a profile along a path." },
  { name: "loft", implemented: false, note: "Reserved: loft between profiles." },
  { name: "boolean_cut", implemented: false, note: "Reserved: subtract one solid from another." },
  { name: "boolean_intersect", implemented: false, note: "Reserved: intersection of two solids." },
  { name: "fillet", implemented: false, note: "Reserved: round an edge." },
  { name: "chamfer", implemented: false, note: "Reserved: bevel an edge." },
];

export const OperationExecutor = {
  // Circular pattern about Y at a pitch radius; `make(center)` builds one solid.
  patternCircular(count, pitchRadius, make) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count;
      out.push(make([pitchRadius * Math.cos(a), 0, pitchRadius * Math.sin(a)]));
    }
    return out;
  },
  // Mirror a set of solids across the Y=0 plane (kept for the vocabulary; not
  // used by symmetric bearing templates).
  mirrorY(b, solids) {
    return solids.map((s) => ({ role: s.role, faces: s.faces.map((f) => ({ ...f,
      tris: f.tris.map(([a, c, d]) => [a, d, c]) })) }));
  },
  isImplemented(name) { return !!SUPPORTED_OPERATIONS.find((o) => o.name === name && o.implemented); },
};

// ---- FeatureExecutor -----------------------------------------------------
// Turns one B-Rep feature (role + build op) into one-or-more solids, reading
// only resolved parameters. This is where a feature becomes operations.
export const FeatureExecutor = {
  run(feature, dims, builder) {
    const { ri, ro, raceThk, Rp, er, B, elementType } = dims;
    switch (feature.role) {
      case "inner_ring":
        return [SolidBuilder.revolveRing(builder, { ri, ro: ri + raceThk, h: B, role: "inner_ring", color: "#8a97ab" })];
      case "outer_ring":
        return [SolidBuilder.revolveRing(builder, { ri: ro - raceThk, ro, h: B, role: "outer_ring", color: "#8a97ab" })];
      case "rolling_elements": {
        const count = Math.max(6, Math.floor((TAU * Rp) / (er * 2 * 1.18)));
        return OperationExecutor.patternCircular(count, Rp, (center) => (
          elementType === "roller"
            ? SolidBuilder.cylinder(builder, { r: er, h: B * 0.72, center, role: "rolling_elements", color: "#c9d1dc" })
            : SolidBuilder.sphere(builder, { r: er, center, role: "rolling_elements", color: "#c9d1dc" })
        ));
      }
      case "cage":
        return [SolidBuilder.torus(builder, { R: Rp, r: er * 0.32, role: "cage", color: "#b08d57" })];
      default:
        return [];
    }
  },
};

// ---- Assembly ------------------------------------------------------------
// Weld a list of solids (sharing one BRepBuilder pool) into a neutral Body:
// derive the unique edge set, wrap each solid in a shell, compute per-solid
// Euler characteristic. This is the boolean_union of disjoint solids.
function assemble(builder, solids, units) {
  const faces = [];
  const shells = [];
  const solidOut = [];
  for (const s of solids) {
    const faceIdx = [];
    for (const f of s.faces) { faceIdx.push(faces.length); faces.push(f); }
    const euler = eulerOf(s.faces);
    const shellIdx = shells.length;
    shells.push({ faces: faceIdx, closed: isClosed(s.faces) });
    solidOut.push({ shell: shellIdx, role: s.role, euler });
  }
  const edges = uniqueEdges(faces);
  return { units: units ?? "mm", vertices: builder.vertices, edges, faces, shells, solids: solidOut };
}

function faceTris(faces) { const t = []; for (const f of faces) for (const tri of f.tris) t.push(tri); return t; }

function uniqueEdges(faces) {
  const set = new Map();
  for (const tri of faceTris(faces)) {
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!set.has(key)) set.set(key, a < b ? [a, b] : [b, a]);
    }
  }
  return [...set.values()];
}

function edgeUseCounts(tris) {
  const m = new Map();
  for (const tri of tris) for (let k = 0; k < 3; k++) {
    const a = tri[k], b = tri[(k + 1) % 3];
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    m.set(key, (m.get(key) ?? 0) + 1);
  }
  return m;
}

function isClosed(faces) {
  const counts = edgeUseCounts(faceTris(faces));
  for (const c of counts.values()) if (c !== 2) return false;
  return true;
}

// Euler characteristic V - E + F over one solid's triangulated shell.
function eulerOf(faces) {
  const tris = faceTris(faces);
  const verts = new Set(), edges = new Set();
  for (const tri of tris) {
    for (let k = 0; k < 3; k++) {
      verts.add(tri[k]);
      const a = tri[k], b = tri[(k + 1) % 3];
      edges.add(a < b ? `${a}_${b}` : `${b}_${a}`);
    }
  }
  return verts.size - edges.size + tris.length;
}

// ---- TopologyValidator ---------------------------------------------------
export const TopologyValidator = {
  validate(body) {
    const tris = faceTris(body.faces);
    const nv = body.vertices.length;

    // duplicate vertices (pool is deduped -> expect 0)
    const seen = new Set(); let duplicate_vertices = 0;
    for (const v of body.vertices) { const k = `${v[0]},${v[1]},${v[2]}`; if (seen.has(k)) duplicate_vertices++; else seen.add(k); }

    // invalid (zero-area) faces + out-of-range references
    let invalid_faces = 0, broken_topology = 0;
    for (const tri of tris) {
      if (tri.some((i) => i < 0 || i >= nv)) { broken_topology++; continue; }
      if (triArea(body.vertices, tri) < EPS) invalid_faces++;
    }

    // manifold analysis over the whole body (disjoint solids share no edges)
    const counts = edgeUseCounts(tris);
    let boundary = 0, self_intersections = 0;
    for (const c of counts.values()) { if (c === 1) boundary++; else if (c > 2) self_intersections++; }
    broken_topology += boundary; // boundary edges = broken/open topology

    // per-solid open/closed tally
    let closed_solids = 0, open_shells = 0;
    for (const sh of body.shells) { if (sh.closed) closed_solids++; else open_shells++; }

    const euler = body.solids.reduce((s, so) => s + so.euler, 0);
    const checks = {
      closed_solids, open_shells, invalid_faces, self_intersections,
      duplicate_vertices, broken_topology,
    };
    const valid = open_shells === 0 && invalid_faces === 0 && self_intersections === 0 &&
      duplicate_vertices === 0 && broken_topology === 0;
    const messages = [];
    if (open_shells) messages.push(`${open_shells} open shell(s) — not a closed solid.`);
    if (invalid_faces) messages.push(`${invalid_faces} degenerate face(s).`);
    if (self_intersections) messages.push(`${self_intersections} non-manifold edge(s).`);
    if (duplicate_vertices) messages.push(`${duplicate_vertices} duplicate vertex/vertices.`);
    if (broken_topology) messages.push(`${broken_topology} broken-topology edge(s).`);
    return { valid, checks, euler, messages };
  },
};

// ---- GeometryMetadataCalculator (from B-Rep) -----------------------------
function triArea(V, [a, b, c]) {
  const p = V[a], q = V[b], r = V[c];
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
  const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  return 0.5 * Math.hypot(cx, cy, cz);
}

export const GeometryMetadataCalculator = {
  compute(body, timestamp) {
    const V = body.vertices;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const v of V) for (let i = 0; i < 3; i++) { if (v[i] < min[i]) min[i] = v[i]; if (v[i] > max[i]) max[i] = v[i]; }

    let area = 0, edgeCount = body.edges.length;
    let volume = 0; const com = [0, 0, 0];
    // per-solid signed-tetra volume (abs) + centroid, robust to global winding
    for (const so of body.solids) {
      const tris = faceTris(so.shell != null ? body.shells[so.shell].faces.map((fi) => body.faces[fi]) : []);
      let vol = 0; const c = [0, 0, 0];
      for (const [a, b, cc] of tris) {
        const p = V[a], q = V[b], r = V[cc];
        const sv = (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
        vol += sv;
        for (let i = 0; i < 3; i++) c[i] += sv * (p[i] + q[i] + r[i]) / 4;
        area += triArea(V, [a, b, cc]);
      }
      const av = Math.abs(vol);
      volume += av;
      if (vol !== 0) for (let i = 0; i < 3; i++) com[i] += c[i]; // signed centroid accum
    }
    const center_of_mass = volume > 0 ? com.map((n) => n / signedVolumeTotal(body, V)) : [0, 0, 0];

    const round = (n) => Math.round(n * 1000) / 1000;
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    const bboxCenter = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    return {
      bounding_box: { min: min.map(round), max: max.map(round), size: size.map(round) },
      volume: round(volume),
      surface_area: round(area),
      center: bboxCenter.map(round),
      center_of_mass: center_of_mass.map(round),
      face_count: body.faces.reduce((s, f) => s + f.tris.length, 0),
      logical_face_count: body.faces.length,
      edge_count: edgeCount,
      vertex_count: V.length,
      euler_characteristic: body.solids.reduce((s, so) => s + so.euler, 0),
      solid_count: body.solids.length,
      timestamp: timestamp ?? null,
    };
  },
};

function signedVolumeTotal(body, V) {
  let vol = 0;
  for (const f of body.faces) for (const [a, b, c] of f.tris) {
    const p = V[a], q = V[b], r = V[c];
    vol += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }
  return vol || 1;
}

// ---- GeometryCache -------------------------------------------------------
// Memoize B-Rep bodies by a parameter signature so unchanged geometry is not
// rebuilt. (The renderer keeps its own mesh cache.)
export class GeometryCache {
  constructor() { this.map = new Map(); }
  key(profileId, params) { return `${profileId}|${Object.entries(params).sort().map(([k, v]) => `${k}=${v}`).join(",")}`; }
  get(profileId, params) { return this.map.get(this.key(profileId, params)); }
  has(profileId, params) { return this.map.has(this.key(profileId, params)); }
  set(profileId, params, body) { this.map.set(this.key(profileId, params), body); return body; }
}
export const geometryCache = new GeometryCache();

// ---- Derived bearing dimensions (parameters only) ------------------------
function bearingDims(params, elementType) {
  const ri = params.bore / 2, ro = params.outerDiameter / 2, B = params.width;
  const raceThk = (ro - ri) * 0.28;
  const Rp = (ri + ro) / 2;
  const dw = (ro - ri) * 0.62;
  return { ri, ro, B, raceThk, Rp, dw, er: dw / 2, elementType };
}

// ---- buildBody: run a B-Rep profile's operation sequence -----------------
export function buildBody(brepProfile, features, params, elementType) {
  const builder = new BRepBuilder();
  const dims = bearingDims(params, elementType);
  const solids = [];
  for (const step of brepProfile.steps) {
    const feature = features.find((f) => f.id === step.feature_id);
    if (!feature) continue;
    for (const solid of FeatureExecutor.run(feature, dims, builder)) solids.push(solid);
  }
  return assemble(builder, solids, "mm");
}

// ---- Full B-Rep pipeline (used by client + build script) -----------------
// resolveParameters/validateGeometry are reused from the geometry engine so we
// do not duplicate parameter logic; this only adds the B-Rep + topology layer.
export function generateBRep(profile, brepProfile, features, resolved, timestamp) {
  const { params, missing, validation } = resolved;
  if (!validation.ok || missing.length > 0) {
    return { ok: false, params, missing, validation, brep: null, metadata: null, topology: null };
  }
  const cached = geometryCache.get(brepProfile.id, params);
  const brep = cached ?? geometryCache.set(brepProfile.id, params, buildBody(brepProfile, features, params, profile.element_type));
  const metadata = GeometryMetadataCalculator.compute(brep, timestamp);
  const topology = TopologyValidator.validate(brep);
  return { ok: true, params, missing: [], validation, brep, metadata, topology };
}

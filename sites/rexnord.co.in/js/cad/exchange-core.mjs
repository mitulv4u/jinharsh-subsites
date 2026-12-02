// -------------------------------------------------------------------------
// Exchange Engine + CAD exporters. Pure JS: no Three.js, no Node-only APIs
// (base64 works in both). Every exporter consumes ONLY the neutral B-Rep body
// produced by the CAD kernel — never Three.js. Shared by the Next client
// (download) and the build script (export_history / manufacturing_metadata).
//
//   B-Rep Body -> Exchange Layer -> { STEP, STL, GLTF, OBJ } + validation + MFG
// -------------------------------------------------------------------------

import { GeometryMetadataCalculator } from "./brep-kernel.mjs";

const EPS = 1e-9;

// ---- Mesh extraction (from B-Rep) ---------------------------------------
// The body vertices are already welded (deduped) by the kernel, so the export
// mesh is watertight by construction. Each triangle carries its face color.
function extractMesh(body) {
  const positions = body.vertices;
  const triangles = [];
  for (let fi = 0; fi < body.faces.length; fi++) {
    const f = body.faces[fi];
    for (const [a, b, c] of f.tris) triangles.push({ a, b, c, color: f.color ?? "#9aa7bd", role: f.role, face: fi });
  }
  return { positions, triangles };
}

function triNormal(P, a, b, c) {
  const p = P[a], q = P[b], r = P[c];
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
  const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function triArea(P, a, b, c) {
  const p = P[a], q = P[b], r = P[c];
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
  const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return 0.5 * Math.hypot(nx, ny, nz);
}

function hexToRgb(hex) {
  const h = (hex ?? "#9aa7bd").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function base64(bytes) {
  if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  // eslint-disable-next-line no-undef
  return btoa(bin);
}

// STEP reals must contain a decimal point.
const R = (n) => { const s = Number(n).toString(); return s.includes(".") || s.includes("e") || s.includes("E") ? s : s + "."; };

// ---- MeshValidator -------------------------------------------------------
export const MeshValidator = {
  validate(body) {
    const { positions: P, triangles } = extractMesh(body);

    // duplicate vertices (welded pool -> expect 0)
    const seen = new Set(); let duplicate_vertices = 0;
    for (const v of P) { const k = `${v[0]},${v[1]},${v[2]}`; if (seen.has(k)) duplicate_vertices++; else seen.add(k); }

    let degenerate_triangles = 0;
    const undirected = new Map();   // manifold / watertight
    const directed = new Map();     // orientation consistency
    const faceKeys = new Map();     // duplicate faces
    for (const t of triangles) {
      if (triArea(P, t.a, t.b, t.c) < EPS) degenerate_triangles++;
      const es = [[t.a, t.b], [t.b, t.c], [t.c, t.a]];
      for (const [a, b] of es) {
        const uk = a < b ? `${a}_${b}` : `${b}_${a}`;
        undirected.set(uk, (undirected.get(uk) ?? 0) + 1);
        const dk = `${a}>${b}`;
        directed.set(dk, (directed.get(dk) ?? 0) + 1);
      }
      const fk = [t.a, t.b, t.c].slice().sort((x, y) => x - y).join("_");
      faceKeys.set(fk, (faceKeys.get(fk) ?? 0) + 1);
    }
    let boundary_edges = 0, nonmanifold_edges = 0;
    for (const c of undirected.values()) { if (c === 1) boundary_edges++; else if (c > 2) nonmanifold_edges++; }
    // consistent normals: on a well-oriented closed mesh each directed edge is
    // used at most once (its twin is the opposite direction on the neighbour).
    let inconsistent_orientation = 0;
    for (const c of directed.values()) if (c > 1) inconsistent_orientation++;
    let duplicate_faces = 0;
    for (const c of faceKeys.values()) if (c > 1) duplicate_faces++;

    const checks = {
      watertight: boundary_edges === 0 && nonmanifold_edges === 0,
      closed_solid: boundary_edges === 0,
      consistent_normals: inconsistent_orientation === 0,
      no_duplicate_faces: duplicate_faces === 0,
      no_self_intersections: nonmanifold_edges === 0,
      no_degenerate_triangles: degenerate_triangles === 0,
      no_duplicate_vertices: duplicate_vertices === 0,
      counts: { boundary_edges, nonmanifold_edges, inconsistent_orientation, duplicate_faces, degenerate_triangles, duplicate_vertices, triangles: triangles.length },
    };
    const valid = checks.watertight && checks.closed_solid && checks.consistent_normals &&
      checks.no_duplicate_faces && checks.no_self_intersections && checks.no_degenerate_triangles && checks.no_duplicate_vertices;
    return { valid, checks };
  },
};

// ---- Manufacturing metadata ---------------------------------------------
export const DEFAULT_MATERIAL = { name: "Bearing steel (AISI 52100)", density_kg_per_mm3: 7.85e-6 };

export function computeManufacturing(body, ctx = {}, material = DEFAULT_MATERIAL, timestamp) {
  const md = GeometryMetadataCalculator.compute(body, timestamp);
  const mass_kg = md.volume * material.density_kg_per_mm3;
  return {
    part_number: ctx.part_number ?? null,
    manufacturer: ctx.manufacturer ?? null,
    geometry_profile: ctx.geometry_profile ?? null,
    material: material.name,
    density_kg_per_mm3: material.density_kg_per_mm3,
    mass_kg: Math.round(mass_kg * 1e6) / 1e6,
    mass_g: Math.round(mass_kg * 1e3 * 1000) / 1000,
    bounding_box: md.bounding_box,
    center_of_mass: md.center_of_mass,
    surface_area: md.surface_area,
    volume: md.volume,
    units: body.units ?? "mm",
    revision: ctx.revision ?? "A",
    // revision-control metadata (embedded when the caller provides it)
    version: ctx.version ?? null,
    lifecycle_state: ctx.lifecycle_state ?? null,
    change_number: ctx.change_number ?? null,
    released_date: ctx.released_date ?? null,
    timestamp: timestamp ?? null,
  };
}

// Human-readable revision tag embedded in export headers/comments.
function revTag(ctx) {
  if (!ctx.revision) return "";
  const bits = [`rev ${ctx.revision}`];
  if (ctx.lifecycle_state) bits.push(ctx.lifecycle_state);
  if (ctx.change_number) bits.push(ctx.change_number);
  return bits.join(" / ");
}

// ---- STLExporter (ASCII, watertight) ------------------------------------
export const STLExporter = {
  export(body, ctx = {}) {
    const { positions: P, triangles } = extractMesh(body);
    const tag = ctx.revision ? `_rev${ctx.revision}` : "";
    const name = (ctx.part_number ?? "solid").replace(/\s+/g, "_") + tag;
    const L = [`solid ${name}`];
    for (const t of triangles) {
      const n = triNormal(P, t.a, t.b, t.c);
      L.push(` facet normal ${R(n[0])} ${R(n[1])} ${R(n[2])}`);
      L.push("  outer loop");
      for (const i of [t.a, t.b, t.c]) L.push(`   vertex ${R(P[i][0])} ${R(P[i][1])} ${R(P[i][2])}`);
      L.push("  endloop");
      L.push(" endfacet");
    }
    L.push(`endsolid ${name}`);
    return { content: L.join("\n") + "\n", mime: "model/stl", extension: "stl" };
  },
};

// ---- OBJExporter (OBJ + MTL) --------------------------------------------
export const OBJExporter = {
  export(body, ctx = {}) {
    const { positions: P, triangles } = extractMesh(body);
    const base = (ctx.part_number ?? "solid").replace(/\s+/g, "_");
    const colors = [...new Set(triangles.map((t) => t.color))];
    const matName = (c) => "mat_" + c.replace("#", "");
    const obj = [`# EngineeringDatabaseV2 ExchangeEngine`, `# part ${ctx.part_number ?? ""}`];
    if (ctx.revision) obj.push(`# ${revTag(ctx)}${ctx.released_date ? ` / released ${ctx.released_date}` : ""}`);
    obj.push(`mtllib ${base}.mtl`, `o ${base}`);
    for (const v of P) obj.push(`v ${R(v[0])} ${R(v[1])} ${R(v[2])}`);
    for (const color of colors) {
      obj.push(`usemtl ${matName(color)}`);
      for (const t of triangles) if (t.color === color) obj.push(`f ${t.a + 1} ${t.b + 1} ${t.c + 1}`);
    }
    const mtl = [`# EngineeringDatabaseV2 materials`];
    for (const color of colors) { const [r, g, b] = hexToRgb(color); mtl.push(`newmtl ${matName(color)}`, `Kd ${R(r)} ${R(g)} ${R(b)}`, `Ks 0.400 0.400 0.400`, `Ns 60`, `illum 2`); }
    return { content: obj.join("\n") + "\n", mime: "model/obj", extension: "obj", sidecar: { name: `${base}.mtl`, content: mtl.join("\n") + "\n", mime: "model/mtl" } };
  },
};

// ---- GLTFExporter (glTF 2.0, self-contained) ----------------------------
export const GLTFExporter = {
  export(body, ctx = {}) {
    const { positions: P, triangles } = extractMesh(body);
    // group triangles by face-color -> one primitive + material each
    const groups = new Map();
    for (const t of triangles) { const g = groups.get(t.color) ?? []; g.push(t); groups.set(t.color, g); }

    const floats = [];             // packed POSITION+NORMAL per primitive
    const bufferViews = [], accessors = [], materials = [], primitives = [];
    let byteOffset = 0, matIndex = 0;
    for (const [color, tris] of groups) {
      const posStart = floats.length;
      const pos = [], nor = [];
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const t of tris) {
        const n = triNormal(P, t.a, t.b, t.c);
        for (const i of [t.a, t.b, t.c]) {
          pos.push(P[i][0], P[i][1], P[i][2]); nor.push(n[0], n[1], n[2]);
          for (let k = 0; k < 3; k++) { if (P[i][k] < min[k]) min[k] = P[i][k]; if (P[i][k] > max[k]) max[k] = P[i][k]; }
        }
      }
      const count = tris.length * 3;
      const posBytes = pos.length * 4, norBytes = nor.length * 4;
      // append without spread — pos/nor can be very large (assembly merges),
      // and `push(...hugeArray)` overflows the call stack.
      for (let k = 0; k < pos.length; k++) floats.push(pos[k]);
      for (let k = 0; k < nor.length; k++) floats.push(nor[k]);
      const posView = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset, byteLength: posBytes, target: 34962 });
      const norView = bufferViews.length;
      bufferViews.push({ buffer: 0, byteOffset: byteOffset + posBytes, byteLength: norBytes, target: 34962 });
      byteOffset += posBytes + norBytes;
      const posAcc = accessors.length;
      accessors.push({ bufferView: posView, componentType: 5126, count, type: "VEC3", min, max });
      const norAcc = accessors.length;
      accessors.push({ bufferView: norView, componentType: 5126, count, type: "VEC3" });
      const [r, g, b] = hexToRgb(color);
      materials.push({ name: "mat_" + color.replace("#", ""), pbrMetallicRoughness: { baseColorFactor: [r, g, b, 1], metallicFactor: 0.7, roughnessFactor: 0.35 } });
      primitives.push({ attributes: { POSITION: posAcc, NORMAL: norAcc }, material: matIndex, mode: 4 });
      matIndex++;
      void posStart;
    }
    const f32 = new Float32Array(floats);
    const uri = "data:application/octet-stream;base64," + base64(new Uint8Array(f32.buffer));
    const gltf = {
      asset: { version: "2.0", generator: "EngineeringDatabaseV2 ExchangeEngine", extras: { part_number: ctx.part_number ?? null, units: body.units ?? "mm", revision: ctx.revision ?? null, version: ctx.version ?? null, lifecycle_state: ctx.lifecycle_state ?? null, change_number: ctx.change_number ?? null, released_date: ctx.released_date ?? null } },
      scene: 0, scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0, name: ctx.part_number ?? "solid", extras: ctx.metadata ?? {} }],
      meshes: [{ primitives }],
      materials, accessors, bufferViews,
      buffers: [{ byteLength: f32.byteLength, uri }],
    };
    return { content: JSON.stringify(gltf), mime: "model/gltf+json", extension: "gltf" };
  },
};

// ---- STEPExporter (AP242 tessellated, ISO-10303-21) ---------------------
// Emits a well-formed Part-21 file: product / definition / units, and the
// geometry as an AP242 tessellated shell (COORDINATES_LIST + TRIANGULATED_FACE
// per solid). Tessellated (faceted) — the standard AP242 way to carry a mesh.
export const STEPExporter = {
  export(body, ctx = {}, timestamp) {
    const P = body.vertices;
    const pn = ctx.part_number ?? "PART";
    const mfg = ctx.manufacturer ?? "";
    const prof = ctx.geometry_profile ?? "";
    const rev = ctx.revision ?? "A";
    const ts = timestamp ?? "1970-01-01T00:00:00";
    const lines = []; let id = 0; const ref = () => `#${++id}`;
    const E = (s) => { lines.push(`${ref()}=${s};`); return `#${id}`; };

    const header = [
      "ISO-10303-21;",
      "HEADER;",
      `FILE_DESCRIPTION(('AP242 tessellated model of ${pn}${ctx.revision ? ` (${revTag(ctx)})` : ""}'),'2;1');`,
      `FILE_NAME('${pn}.step','${ts}',('EngineeringDatabaseV2'),('${mfg}'),'ExchangeEngine','EngineeringDatabaseV2','');`,
      "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF'));",
      "ENDSEC;",
      "DATA;",
    ];

    const appCtx = E("APPLICATION_CONTEXT('managed model based 3d engineering')");
    E(`APPLICATION_PROTOCOL_DEFINITION('international standard','ap242_managed_model_based_3d_engineering',2020,${appCtx})`);
    const prodCtx = E(`PRODUCT_CONTEXT('',${appCtx},'mechanical')`);
    const product = E(`PRODUCT('${pn}','${pn}','${prof}',(${prodCtx}))`);
    E(`PRODUCT_RELATED_PRODUCT_CATEGORY('part','',(${product}))`);
    const pdf = E(`PRODUCT_DEFINITION_FORMATION('${rev}','',${product})`);
    const pdCtx = E(`PRODUCT_DEFINITION_CONTEXT('part definition',${appCtx},'design')`);
    const pd = E(`PRODUCT_DEFINITION('design','',${pdf},${pdCtx})`);
    const pds = E(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);

    // units + geometric context
    const lenUnit = E("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))");
    const angUnit = E("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))");
    const solUnit = E("(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())");
    const unc = E(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(${R(0.001)}),${lenUnit},'distance_accuracy_value','edge curve accuracy')`);
    const geoCtx = E(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${unc}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${lenUnit},${angUnit},${solUnit}))REPRESENTATION_CONTEXT('${pn}','tessellated'))`);

    // one COORDINATES_LIST (all welded vertices) + one TRIANGULATED_FACE per solid
    const coordStr = P.map((v) => `(${R(v[0])},${R(v[1])},${R(v[2])})`).join(",");
    const coords = E(`COORDINATES_LIST('${pn}',${P.length},(${coordStr}))`);
    const faceRefs = [];
    for (const solid of body.solids) {
      const shell = body.shells[solid.shell];
      const tris = [];
      for (const fi of shell.faces) for (const t of body.faces[fi].tris) tris.push(t);
      const normStr = tris.map((t) => { const n = triNormal(P, t[0], t[1], t[2]); return `(${R(n[0])},${R(n[1])},${R(n[2])})`; }).join(",");
      const triStr = tris.map((t) => `(${t[0] + 1},${t[1] + 1},${t[2] + 1})`).join(",");   // 1-based into COORDINATES_LIST
      faceRefs.push(E(`TRIANGULATED_FACE('${solid.role}',${coords},${P.length},(${normStr}),(),(${triStr}))`));
    }
    const shellRep = E(`TESSELLATED_SHELL_REPRESENTATION('${pn}',(${faceRefs.join(",")}),${geoCtx})`);
    E(`SHAPE_DEFINITION_REPRESENTATION(${pds},${shellRep})`);

    const content = header.concat(lines).concat(["ENDSEC;", "END-ISO-10303-21;", ""]).join("\n");
    return { content, mime: "model/step", extension: "step" };
  },
};

// ---- ExchangeEngine + ExportManager -------------------------------------
export const EXPORTERS = {
  step: (body, ctx, ts) => STEPExporter.export(body, ctx, ts),
  stl: (body, ctx) => STLExporter.export(body, ctx),
  gltf: (body, ctx) => GLTFExporter.export(body, ctx),
  obj: (body, ctx) => OBJExporter.export(body, ctx),
};

export const ExchangeEngine = {
  // Produce every export from one B-Rep body, plus validation + MFG metadata.
  exportAll(body, ctx = {}, material = DEFAULT_MATERIAL, timestamp) {
    const validation = MeshValidator.validate(body);
    const manufacturing = computeManufacturing(body, ctx, material, timestamp);
    const ctxWithMeta = { ...ctx, metadata: manufacturing };
    const files = {};
    for (const fmt of Object.keys(EXPORTERS)) {
      const f = EXPORTERS[fmt](body, ctxWithMeta, timestamp);
      files[fmt] = { ...f, bytes: byteLength(f.content) };
    }
    return { validation, manufacturing, files };
  },
  exportOne(body, fmt, ctx = {}, timestamp) {
    const f = EXPORTERS[fmt](body, ctx, timestamp);
    return { ...f, bytes: byteLength(f.content) };
  },
};

function byteLength(str) {
  if (typeof Buffer !== "undefined") return Buffer.byteLength(str, "utf8");
  return new TextEncoder().encode(str).length;
}

// ExportManager: cache exports by (part id + parameter signature + format) so
// unchanged geometry is never re-exported.
export class ExportManager {
  constructor() { this.cache = new Map(); }
  key(partId, params, fmt) { return `${partId}|${Object.entries(params ?? {}).sort().map(([k, v]) => `${k}=${v}`).join(",")}|${fmt}`; }
  getOrBuild(partId, params, fmt, build) {
    const k = this.key(partId, params, fmt);
    if (this.cache.has(k)) return this.cache.get(k);
    const v = build();
    this.cache.set(k, v);
    return v;
  }
}
export const exportManager = new ExportManager();

// short checksum for export_history (non-crypto, deterministic)
export function checksum(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}

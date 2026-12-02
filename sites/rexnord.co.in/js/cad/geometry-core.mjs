// Parametric geometry engine core (pure, no Three.js, no Node APIs).
// Shared by the Next app (client render) and the Node build script (metadata).
// Consumes Engineering Values only; every dimension derives from parameters.

const TAU = Math.PI * 2;

// ---- GeometryParameterResolver -------------------------------------
// assembledValues: [{ property: { canonical_key }, normalized, unit }]
export function resolveParameters(assembledValues, parameterMap) {
  const byKey = new Map();
  for (const v of assembledValues) {
    const key = v.property?.canonical_key;
    if (key && v.normalized != null && byKey.get(key) == null) byKey.set(key, v.normalized);
  }
  const params = {};
  const missing = [];
  const resolved = [];
  for (const m of parameterMap.mappings) {
    const val = byKey.get(m.property_canonical_key);
    if (typeof val === "number" && Number.isFinite(val)) {
      params[m.param] = val;
      resolved.push({ param: m.param, property_canonical_key: m.property_canonical_key, value: val });
    } else if (m.required) {
      missing.push({ param: m.param, property_canonical_key: m.property_canonical_key });
    }
  }
  return { params, missing, resolved };
}

// ---- Validation ----------------------------------------------------
export function validateGeometry(params, profile) {
  const messages = [];
  for (const p of profile.required_params) {
    if (typeof params[p] !== "number" || !Number.isFinite(params[p])) {
      messages.push(`Required parameter "${p}" is missing or not numeric.`);
    }
  }
  const { bore, outerDiameter, width } = params;
  if (typeof bore === "number" && typeof outerDiameter === "number" && bore >= outerDiameter) {
    messages.push("Bore diameter must be smaller than outer diameter.");
  }
  if (typeof width === "number" && width <= 0) messages.push("Width must be positive.");
  return { ok: messages.length === 0, messages };
}

// ---- GeometryFeatureBuilder + GeometryAssembler --------------------
// Builds an abstract geometry (list of primitives) for a bearing profile.
export function buildGeometry(profile, params) {
  const d = params.bore;
  const D = params.outerDiameter;
  const B = params.width;
  const primitives = [];

  const ri = d / 2, ro = D / 2;
  const raceThk = ((ro - ri) * 0.28);
  const Rp = (ri + ro) / 2;                 // pitch radius
  const dw = (ro - ri) * 0.62;              // rolling element diameter
  const er = dw / 2;
  const isRoller = profile.element_type === "roller";

  // inner ring
  primitives.push({ type: "tube", role: "inner_ring", innerRadius: ri, outerRadius: ri + raceThk, height: B, position: [0, 0, 0], axis: "y", color: "#8a97ab" });
  // outer ring
  primitives.push({ type: "tube", role: "outer_ring", innerRadius: ro - raceThk, outerRadius: ro, height: B, position: [0, 0, 0], axis: "y", color: "#8a97ab" });

  // rolling elements (count derived from geometry — never hardcoded)
  const count = Math.max(6, Math.floor((TAU * Rp) / (dw * 1.18)));
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    const pos = [Rp * Math.cos(a), 0, Rp * Math.sin(a)];
    if (isRoller) {
      primitives.push({ type: "cylinder", role: "rolling_elements", radius: er, height: B * 0.72, position: pos, axis: "y", color: "#c9d1dc" });
    } else {
      primitives.push({ type: "sphere", role: "rolling_elements", radius: er, position: pos, color: "#c9d1dc" });
    }
  }

  // cage (thin torus at pitch radius)
  primitives.push({ type: "torus", role: "cage", ringRadius: Rp, tubeRadius: er * 0.32, position: [0, 0, 0], axis: "y", color: "#b08d57" });

  return { primitives, units: "mm" };
}

// ---- GeometryMetadataCalculator ------------------------------------
function primitiveVolume(p) {
  if (p.type === "tube") return Math.PI * (p.outerRadius ** 2 - p.innerRadius ** 2) * p.height;
  if (p.type === "cylinder") return Math.PI * p.radius ** 2 * p.height;
  if (p.type === "sphere") return (4 / 3) * Math.PI * p.radius ** 3;
  if (p.type === "torus") return 2 * Math.PI * Math.PI * p.ringRadius * p.tubeRadius ** 2;
  return 0;
}
function primitiveArea(p) {
  if (p.type === "tube") return TAU * (p.outerRadius + p.innerRadius) * p.height + TAU * (p.outerRadius ** 2 - p.innerRadius ** 2);
  if (p.type === "cylinder") return TAU * p.radius * p.height + TAU * p.radius ** 2;
  if (p.type === "sphere") return 4 * Math.PI * p.radius ** 2;
  if (p.type === "torus") return 4 * Math.PI * Math.PI * p.ringRadius * p.tubeRadius;
  return 0;
}
function primitiveExtents(p) {
  const [x, y, z] = p.position;
  if (p.type === "sphere") { const r = p.radius; return [[x - r, y - r, z - r], [x + r, y + r, z + r]]; }
  if (p.type === "torus") { const R = p.ringRadius + p.tubeRadius, t = p.tubeRadius; return [[x - R, y - t, z - R], [x + R, y + t, z + R]]; }
  // tube / cylinder, axis y
  const R = p.outerRadius ?? p.radius;
  const h = p.height / 2;
  return [[x - R, y - h, z - R], [x + R, y + h, z + R]];
}

export function computeMetadata(abstract, timestamp) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let volume = 0, area = 0;
  for (const p of abstract.primitives) {
    volume += primitiveVolume(p);
    area += primitiveArea(p);
    const [lo, hi] = primitiveExtents(p);
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], lo[i]); max[i] = Math.max(max[i], hi[i]); }
  }
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    bounding_box: { min: min.map(round), max: max.map(round), size: size.map(round) },
    volume: round(volume),
    surface_area: round(area),
    center: center.map(round),
    timestamp: timestamp ?? null,
  };
}

// Full pipeline convenience (used by the build script and the client).
export function generate(profile, parameterMap, assembledValues, timestamp) {
  const { params, missing } = resolveParameters(assembledValues, parameterMap);
  const validation = validateGeometry(params, profile);
  if (!validation.ok || missing.length > 0) {
    return { ok: false, params, missing, validation, abstract: null, metadata: null };
  }
  const abstract = buildGeometry(profile, params);
  const metadata = computeMetadata(abstract, timestamp);
  return { ok: true, params, missing: [], validation, abstract, metadata };
}

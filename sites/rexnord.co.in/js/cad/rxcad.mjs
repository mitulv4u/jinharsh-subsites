// RXCAD — dimension-accurate CAD generation for the Rexnord parts site.
// Runs 100% in the browser (no server): takes a bearing's clean bore / outer
// diameter / width, builds a neutral B-Rep solid with the EngineeringDatabaseV2
// CAD kernel, and exports STEP (AP242), STL, OBJ or glTF for download.
// Nothing is fabricated — the solid is derived from the part's real dimensions.
import { validateGeometry } from "./geometry-core.mjs";
import { generateBRep } from "./brep-kernel.mjs";
import { ExchangeEngine } from "./exchange-core.mjs";
import { geometryProfiles, brepProfiles, brepFeatures } from "./cad-data.mjs";

export const FORMATS = [
  { code: "step", label: "STEP (AP242)" },
  { code: "stl", label: "STL" },
  { code: "obj", label: "OBJ" },
  { code: "gltf", label: "glTF" },
];

function num(v) {
  if (v == null) return NaN;
  const m = String(v).match(/-?\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}

// Pull bore / outer diameter / width out of a spec dict, tolerant of label wording.
function paramsFrom(specs) {
  const keys = Object.keys(specs || {});
  const pick = (wants) => {
    for (const want of wants) {
      const k = keys.find((kk) => kk.toLowerCase() === want);
      if (k) return specs[k];
    }
    for (const want of wants) {
      const k = keys.find((kk) => kk.toLowerCase().includes(want));
      if (k) return specs[k];
    }
    return undefined;
  };
  return {
    bore: num(pick(["bore diameter", "bore dia", "bore d", "bore", "inner diameter"])),
    outerDiameter: num(pick(["outer diameter", "outside diameter", "outside dia", "outer dia", "outer d", "o.d"])),
    width: num(pick(["width", "thickness"])),
  };
}

function pickProfiles(part) {
  const type = ((part && part.type) || "").toLowerCase();
  const byFam = (list) => list.find((p) => (p.family_names || []).some((f) => f.toLowerCase() === type));
  let gp = byFam(geometryProfiles);
  let bp = byFam(brepProfiles);
  if (!gp || !bp) {
    // generic fallback: the "Ball / Roller Bearing" family
    gp = geometryProfiles.find((p) => (p.family_names || []).some((f) => /ball\s*\/?\s*roller/i.test(f))) || geometryProfiles[0];
    bp = brepProfiles.find((p) => p.element_type === gp.element_type) || brepProfiles[0];
  }
  return { gp, bp };
}

// True when we can build a real solid for this part (bearings with sane dims).
export function capable(specs, part) {
  if (!part || (part.category && part.category !== "Bearings")) return false;
  const p = paramsFrom(specs);
  return Number.isFinite(p.bore) && Number.isFinite(p.outerDiameter) && Number.isFinite(p.width)
    && p.bore > 0 && p.width > 0 && p.outerDiameter > p.bore;
}

function build(pn, specs, part) {
  const { gp, bp } = pickProfiles(part);
  const params = paramsFrom(specs);
  const validation = validateGeometry(params, gp);
  const resolved = { params, missing: [], validation };
  const res = generateBRep(gp, bp, brepFeatures, resolved, new Date().toISOString());
  if (!res.ok || !res.brep) {
    throw new Error("Could not build geometry: " + ((validation.messages || []).join("; ") || "invalid dimensions"));
  }
  return ExchangeEngine.exportAll(res.brep, {
    part_number: pn, manufacturer: (part && part.brand) || null,
    geometry_profile: gp.name, revision: "A",
  });
}

// Build the requested format and trigger a browser download. Returns {bytes, ext}.
export function download(pn, fmt, specs, part) {
  const ex = build(pn, specs, part);
  const f = ex.files[fmt];
  if (!f) throw new Error("Unknown format: " + fmt);
  const blob = new Blob([f.content], { type: f.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = String(pn).replace(/\s+/g, "_") + "." + f.extension;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { bytes: f.bytes, ext: f.extension };
}

// Expose as a global so the classic-script site UI can call it from onclick.
if (typeof window !== "undefined") {
  window.RXCAD = { FORMATS, capable, download };
}

// Pure catalogue logic for gametbearing.com: search, dimensional & faceted filters, sorting, comparison and quotation.

export const PAGE_SIZE = 36;
export const MAX_COMPARE = 4;
export const MAX_QTY = 99999;
export const QUOTE_TO = "sales@gametbearing.com";
export const CURRENCIES = [
  ["GBP", "British pounds (GBP £)"],
  ["USD", "US dollars (USD $)"],
  ["INR", "Indian rupees (INR ₹)"],
  ["EUR", "Euros (EUR €)"],
];
const currencyName = (c) => (c ? (CURRENCIES.find(([k]) => k === c) || [])[1] : "") || "British pounds (GBP £)";
export const FACET_MAX_VALUES = 14;

export function formatUnitPrice(priceObj, curr = "GBP") {
  if (!priceObj) return null;
  if (curr === "USD" && priceObj.usd) return `$${Number(priceObj.usd).toLocaleString("en-US")}`;
  if (curr === "INR" && priceObj.inr) return `₹${Number(priceObj.inr).toLocaleString("en-IN")}`;
  if (curr === "EUR" && priceObj.usd) return `€${Math.round(priceObj.usd * 0.92).toLocaleString("en-IE")}`;
  if (priceObj.gbp) return `£${Number(priceObj.gbp).toLocaleString("en-GB")}`;
  return null;
}

export function numericPrice(priceObj, curr = "GBP") {
  if (!priceObj) return null;
  if (curr === "USD") return priceObj.usd ?? null;
  if (curr === "INR") return priceObj.inr ?? null;
  if (curr === "EUR") return priceObj.usd ? Math.round(priceObj.usd * 0.92) : null;
  return priceObj.gbp ?? null;
}

const CARD_PRIORITY = {
  "Plain — Single Row": ["bore_d", "outer_D", "width_T", "weight_kg"],
  "Type C — Flanged Cup": ["bore_d", "outer_D", "width_T", "flange_F"],
  "Type G — Double Row Plain": ["bore_d", "outer_D", "width_T", "weight_kg"],
  "Type H — Double Row Flanged": ["bore_d", "outer_D", "width_T", "flange_F"],
  "Type P — Spring Preloaded": ["bore_d", "outer_D", "width_T", "max_rpm"],
};

export const STATUS_ORDER = ["verified", "unverified", "needs_review"];

export const GROUPS = [
  { name: "Plain — Single Row", art: "plain", categories: ["Plain — Single Row"], range: "Single-row plain outer cup for rear spindle positions & axial float" },
  { name: "Type C — Flanged Cup", art: "type_c", categories: ["Type C — Flanged Cup"], range: "Single-row flanged outer cup for precision through-bored housings" },
  { name: "Type G — Double Row Plain", art: "type_g", categories: ["Type G — Double Row Plain"], range: "Double-row plain outer cup for heavy radial & axial spindle loads" },
  { name: "Type H — Double Row Flanged", art: "type_h", categories: ["Type H — Double Row Flanged"], range: "Double-row flanged outer cup for high-rigidity through-bored spindle noses" },
  { name: "Type P — Spring Preloaded", art: "type_p", categories: ["Type P — Spring Preloaded"], range: "Integral coil-spring preloaded bearing for high-speed CNC spindles" },
];

export function groupOf(category) {
  return GROUPS.find((g) => g.categories.includes(category)) || null;
}

export function siteGroups(categories) {
  const byName = new Map(categories.map((c) => [c.name, c]));
  const groups = GROUPS.map((g) => {
    const cats = g.categories.filter((name) => byName.has(name));
    return {
      name: g.name, art: g.art, categories: cats, soon: !cats.length,
      records: cats.reduce((n, name) => n + (byName.get(name).records || 0), 0),
      blurb: cats.length ? cats.map((name) => byName.get(name).blurb).filter(Boolean).join(" · ") : g.range,
    };
  });
  for (const c of categories) {
    if (!groupOf(c.name)) groups.push({ name: c.name, art: c.art, categories: [c.name], soon: false, records: c.records || 0, blurb: c.blurb || "" });
  }
  return groups;
}

export function norm(s) {
  return String(s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

export function codeKey(s) {
  return String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const COLLATOR = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function naturalCompare(a, b) {
  return COLLATOR.compare(String(a ?? ""), String(b ?? ""));
}

export function displayTitle(p) {
  return p.title || p.heading || null;
}

export function imageState(p) {
  if (p.image) return p.image.evidence === "product_family"
    ? { kind: "family", label: `${p.type_suffix || ""} Type` } : { kind: "direct", label: "Bearing image" };
  if (p.image_candidate_unconfirmed) return { kind: "unconfirmed", label: "Image not confirmed" };
  return { kind: "none", label: "Image unavailable" };
}

export function searchText(p) {
  return [
    p.cat_nr, p.ord_nr, p.cone, p.cup, p.model_code, p.title, p.heading, p.category,
    p.type_suffix ? `type ${p.type_suffix}` : "", p.is_spacer ? "spacer ge he" : "",
    p.dimensions_inch, p.dimensions_mm,
    ...(p.specs || []).flatMap((s) => [s.label, s.value]),
  ].filter((x) => x != null && x !== "").join(" ");
}

export function indexEntry(p) {
  return {
    hay: norm(searchText(p)),
    codes: [p.cat_nr, p.cone, p.cup, p.model_code].map(codeKey).filter(Boolean),
  };
}

export function buildIndex(products) {
  const index = new Map();
  for (const p of products) index.set(p.id, indexEntry(p));
  return index;
}

export function matchesQuery(entry, query) {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  if (!entry) return false;
  const whole = codeKey(query);
  if (whole.length >= 3 && entry.codes.some((c) => c.includes(whole))) return true;
  return tokens.every((t) => {
    if (entry.hay.includes(t)) return true;
    const k = codeKey(t);
    return k.length >= 2 && entry.codes.some((c) => c.includes(k));
  });
}

export function emptyFilters() {
  return { query: "", boreMm: "", outerMm: "", categories: new Set(), facets: new Map(), withImage: false, statuses: new Set(), withNotes: false };
}

export function filterProducts(products, index, f) {
  const dVal = f.boreMm !== "" && f.boreMm != null ? parseFloat(f.boreMm) : NaN;
  const DVal = f.outerMm !== "" && f.outerMm != null ? parseFloat(f.outerMm) : NaN;
  return products.filter((p) =>
    (!f.categories.size || f.categories.has(p.category)) &&
    (isNaN(dVal) || (p.d_bore != null && Math.abs(p.d_bore - dVal) <= 0.5)) &&
    (isNaN(DVal) || (p.D_outer != null && Math.abs(p.D_outer - DVal) <= 0.5)) &&
    (!f.withImage || !!p.image) &&
    (!f.statuses.size || f.statuses.has(p.status)) &&
    (!f.withNotes || (p.notes || []).length > 0) &&
    [...f.facets].every(([key, values]) => !values.size || (p.specs || []).some((s) => s.key === key && values.has(s.value))) &&
    matchesQuery(index.get(p.id), f.query));
}

export function activeFilterCount(f) {
  let n = f.categories.size + f.statuses.size + (f.withImage ? 1 : 0) + (f.withNotes ? 1 : 0)
    + (f.query.trim() ? 1 : 0) + (String(f.boreMm || "").trim() ? 1 : 0) + (String(f.outerMm || "").trim() ? 1 : 0);
  for (const values of f.facets.values()) n += values.size;
  return n;
}

const FACET_KEYS = new Set(["bore_range", "od_range", "row_config", "cup_style", "series_group", "pricing_status"]);

export function facetGroups(products) {
  const groups = new Map();
  for (const p of products) {
    for (const s of p.specs || []) {
      if (!FACET_KEYS.has(s.key)) continue;
      if (!groups.has(s.key)) groups.set(s.key, { key: s.key, label: s.label, counts: new Map() });
      const g = groups.get(s.key);
      g.counts.set(s.value, (g.counts.get(s.value) || 0) + 1);
    }
  }
  return [...groups.values()]
    .filter((g) => g.counts.size >= 2 && g.counts.size <= FACET_MAX_VALUES)
    .map((g) => ({
      key: g.key,
      label: g.label,
      products: [...g.counts.values()].reduce((a, b) => a + b, 0),
      values: [...g.counts].map(([value, count]) => ({ value, count })).sort((a, b) => naturalCompare(a.value, b.value)),
    }));
}

export function sortProducts(list, mode, curr = "GBP") {
  const a = [...list];
  if (mode === "code") a.sort((x, y) => naturalCompare(x.cat_nr, y.cat_nr));
  else if (mode === "bore_asc") a.sort((x, y) => (x.d_bore ?? 1e9) - (y.d_bore ?? 1e9) || naturalCompare(x.cat_nr, y.cat_nr));
  else if (mode === "od_asc") a.sort((x, y) => (x.D_outer ?? 1e9) - (y.D_outer ?? 1e9) || naturalCompare(x.cat_nr, y.cat_nr));
  else if (mode === "price_asc") a.sort((x, y) => (numericPrice(x.price, curr) ?? 1e12) - (numericPrice(y.price, curr) ?? 1e12));
  else if (mode === "price_desc") a.sort((x, y) => (numericPrice(y.price, curr) ?? -1) - (numericPrice(x.price, curr) ?? -1));
  else if (mode === "title") a.sort((x, y) => naturalCompare(displayTitle(x), displayTitle(y)) || naturalCompare(x.cat_nr, y.cat_nr));
  return a;
}

export function neighbours(list, id) {
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) return { index: -1, total: list.length, prev: null, next: null };
  return { index: i, total: list.length, prev: list[i - 1]?.id ?? null, next: list[i + 1]?.id ?? null };
}

export function summarySpecs(p, n = 2) {
  const out = [];
  const push = (label, value) => { if (value != null && value !== "" && out.length < n && !out.some((o) => o.label === label)) out.push({ label, value: String(value) }); };
  for (const key of CARD_PRIORITY[p.category] || ["bore_d", "outer_D", "width_T"]) {
    const s = (p.specs || []).find((x) => x.key === key);
    if (s) push(s.label, s.value);
  }
  if (p.dimensions_mm) push("Dimensions (mm)", p.dimensions_mm);
  for (const s of p.specs || []) if (!FACET_KEYS.has(s.key)) push(s.label, s.value);
  return out;
}

function cell(v) {
  return v == null || v === "" ? { state: "missing", text: "Not specified" } : { state: "value", text: String(v) };
}

export function detailRows(p) {
  const rows = [
    ["Part Number", p.cat_nr],
    ["Cone / Cup Reference", p.ord_nr],
    ["Bearing Type", `${p.type_suffix || "Plain"}${p.is_spacer ? " (Spacer Variant)" : ""}`],
    ["Dimensions (d × D × T)", p.dimensions_mm],
    ["Inch Bore Equivalent", p.dimensions_inch],
    ...(p.specs || []).filter((s) => !FACET_KEYS.has(s.key)).map((s) => [s.label, s.value]),
  ].map(([label, value]) => ({ label, ...cell(value) }));
  return rows;
}

export function compareRows(products, curr = "GBP") {
  const core = [
    ["Bearing Type", (p) => p.category],
    ["Part Number", (p) => p.cat_nr],
    ["Cone / Cup", (p) => p.ord_nr],
    [`Indicative List (${curr})`, (p) => formatUnitPrice(p.price, curr) || "Quote on inquiry"],
    ["Bore (d)", (p) => p.d_bore != null ? `${Number(p.d_bore).toFixed(3)} mm` : null],
    ["Outer Dia (D)", (p) => p.D_outer != null ? `${Number(p.D_outer).toFixed(3)} mm` : null],
    ["Total Width (T/B)", (p) => p.T_width != null ? `${Number(p.T_width).toFixed(2)} mm` : null],
    ["Cup Width (C)", (p) => p.C_cup_width != null ? `${Number(p.C_cup_width).toFixed(2)} mm` : null],
    ["Flange (F)", (p) => p.F_flange != null ? `${Number(p.F_flange).toFixed(2)} mm` : null],
    ["Weight", (p) => p.weight_kg != null ? `${p.weight_kg} kg` : null],
    ["Max Speed", (p) => p.max_rpm != null ? `${Number(p.max_rpm).toLocaleString()} rpm` : null],
    ["Dynamic Load (C)", (p) => p.C_load != null ? `${Number(p.C_load).toLocaleString()} daN` : null],
    ["Static Load (C0)", (p) => p.C0_load != null ? `${Number(p.C0_load).toLocaleString()} daN` : null],
  ];
  return core.map(([label, get]) => ({ label, cells: products.map((p) => cell(get(p))) }));
}

export function productHash(id) {
  return `#p-${encodeURIComponent(id)}`;
}

export function idFromHash(hash) {
  if (!String(hash || "").startsWith("#p-")) return "";
  try { return decodeURIComponent(hash.slice(3)); } catch { return ""; }
}

export function parseQty(v) {
  const s = String(v ?? "").trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= MAX_QTY ? n : null;
}

export function quoteTotals(items, byId = null, curr = "GBP") {
  const valid = items.map((i) => parseQty(i.qty)).filter((q) => q != null);
  let estSum = 0, pricedLines = 0;
  if (byId) {
    for (const i of items) {
      const q = parseQty(i.qty);
      const p = byId.get(i.id);
      const unit = p ? numericPrice(p.price, curr) : null;
      if (q != null && unit != null) { estSum += unit * q; pricedLines += 1; }
    }
  }
  return { lines: items.length, units: valid.reduce((a, b) => a + b, 0), invalid: items.length - valid.length, estSum, pricedLines };
}

export function validateQuote(items, contact) {
  const errors = {};
  if (!items.length) errors.items = "Add at least one bearing to your quote.";
  for (const i of items) {
    if (parseQty(i.qty) == null) errors[`qty:${i.id}`] = `Enter a whole number from 1 to ${MAX_QTY}.`;
  }
  if (!String(contact.name ?? "").trim()) errors.name = "Enter your name.";
  const email = String(contact.email ?? "").trim();
  if (!email) errors.email = "Enter your email address.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Enter a valid email address, like name@company.com.";
  return errors;
}

function productLine(p, curr = "GBP") {
  const unit = formatUnitPrice(p.price, curr) || "Quote on inquiry";
  return {
    code: p.cat_nr || "Not specified",
    ord: p.ord_nr || "—",
    heading: displayTitle(p) || "",
    dims: p.dimensions_mm || "—",
    unit,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad2 = (n) => String(n).padStart(2, "0");

export function quoteTime(when) {
  const off = -when.getTimezoneOffset(), a = Math.abs(off);
  return `${when.getDate()} ${MONTHS[when.getMonth()]} ${when.getFullYear()}, ${pad2(when.getHours())}:${pad2(when.getMinutes())} `
    + `(UTC${off < 0 ? "-" : "+"}${pad2(Math.floor(a / 60))}:${pad2(a % 60)})`;
}

export function quoteRef(when) {
  return `QR-${when.getFullYear()}${pad2(when.getMonth() + 1)}${pad2(when.getDate())}-${pad2(when.getHours())}${pad2(when.getMinutes())}`;
}

export function quoteText(items, byId, contact, when = new Date(), { sent = false } = {}) {
  const curr = contact.currency || "GBP";
  const t = quoteTotals(items, byId, curr);
  const lines = [
    "GAMET BEARING QUOTATION REQUEST",
    sent ? `Sent to ${QUOTE_TO} via gametbearing.com.` : `Prepared on gametbearing.com (ready to send to ${QUOTE_TO}).`,
    `Reference: ${quoteRef(when)}`,
    `Prepared: ${quoteTime(when)}`,
    "",
    "CONTACT",
    ...[["Name", contact.name], ["Company", contact.company], ["Email", contact.email], ["Phone", contact.phone],
        ["Country", contact.country], ["Delivery location", contact.location], ["Currency", currencyName(curr)]]
      .filter(([, v]) => String(v ?? "").trim()).map(([k, v]) => `${k}: ${String(v).trim()}`),
    "",
    "BEARINGS REQUESTED",
  ];
  items.forEach((it, n) => {
    const p = byId.get(it.id);
    if (!p) return;
    const l = productLine(p, curr);
    lines.push(`${n + 1}. ${l.code}  |  Cone/Cup: ${l.ord}  |  Indicative List: ${l.unit}  |  Qty: ${parseQty(it.qty) ?? "invalid"}`);
    if (l.heading) lines.push(`   ${l.heading} (${l.dims})`);
  });
  lines.push("", `Total: ${t.lines} bearing line${t.lines === 1 ? "" : "s"}, ${t.units} unit${t.units === 1 ? "" : "s"}`);
  if (String(contact.notes ?? "").trim()) lines.push("", "NOTES / PRECISION SPEC (STD / Q / QK)", String(contact.notes).trim());
  lines.push("", "Note: Listed prices are indicative budgeting list prices. Discounted net OEM/MRO pricing & lead time confirmed on quotation. Q Spec = +25%, QK Spec = +50%.");
  return lines.join("\n");
}

const html = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function quoteHtml(items, byId, contact, when = new Date(), { screen = true, sent = false } = {}) {
  const curr = contact.currency || "GBP";
  const t = quoteTotals(items, byId, curr);
  const val = (k) => String(contact[k] ?? "").trim();
  const label = (s) => `<div style="font-size:9.5px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:#1d4ed8;margin:0 0 5px">${s}</div>`;
  const muted = "color:#6a6a70";
  const cellStyle = "padding:9px 8px;border-bottom:1px solid #e7e7ea;vertical-align:top";
  const head = "padding:7px 8px;font-size:9.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#55555b;background:#f5f5f7;border-bottom:2px solid #1d1d1f;text-align:left;white-space:nowrap";
  const rows = items.map((it, n) => {
    const p = byId.get(it.id);
    if (!p) return "";
    const l = productLine(p, curr);
    const pic = screen && p.image?.src
      ? `<img class="qd-pic" src="${html(p.image.thumb || p.image.src)}" alt="" width="46" height="46" style="width:46px;height:46px;object-fit:contain;background:#f5f5f7;border-radius:7px;flex:none"/>` : "";
    const text = `<div style="font-weight:700;font-family:Consolas,ui-monospace,monospace;font-size:12px;overflow-wrap:anywhere">${html(l.code)}</div>`
      + (l.heading ? `<div style="font-size:11.5px;color:#3a3a3f;margin-top:2px">${html(l.heading)}</div>` : "")
      + `<div style="font-size:10.5px;${muted};margin-top:2px">${html(p.category)} · ${html(l.dims)}</div>`;
    const product = pic ? `<div style="display:flex;gap:10px;align-items:flex-start">${pic}<div style="min-width:0">${text}</div></div>` : text;
    return `<tr style="break-inside:avoid"><td style="${cellStyle};${muted};width:22px">${n + 1}</td><td style="${cellStyle}">${product}</td>`
      + `<td style="${cellStyle};font-family:Consolas,ui-monospace,monospace;white-space:nowrap">${html(l.ord)}</td>`
      + `<td class="qd-src" style="${cellStyle};font-size:11.5px;font-weight:700;color:#1d4ed8;white-space:nowrap">${html(l.unit)}</td>`
      + `<td style="${cellStyle};text-align:right;font-weight:700;font-size:13px">${parseQty(it.qty) ?? "—"}</td></tr>`;
  }).join("");
  const who = ["company", "email", "phone"].map((k) => val(k)).filter(Boolean).map((v) => `<div>${html(v)}</div>`).join("");
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const place = [val("location"), val("country")].filter(Boolean).join(", ");
  const money = currencyName(curr);
  return `<div class="qd" style="font-family:'Ubuntu Sans',Arial,Helvetica,sans-serif;color:#1d1d1f;font-size:12px;line-height:1.45;letter-spacing:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>
<td style="vertical-align:bottom;padding-right:12px"><div style="font-size:20px;font-weight:750;letter-spacing:-.02em">Spindle Bearing Quotation Request</div>
<div style="font-size:11px;${muted}">GAMET Super-Precision Tapered Roller Bearings · gametbearing.com</div></td>
<td style="vertical-align:bottom;text-align:right;font-size:11px;${muted}">Ref. ${quoteRef(when)}<br/>${quoteTime(when)}</td></tr></table>
<div style="height:3px;background:#2563eb;border-radius:2px;margin:12px 0 18px"></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>
<td style="vertical-align:top;width:55%;padding:0 16px 16px 0">${label("Requested by")}<div style="font-size:13px;font-weight:700">${html(val("name"))}</div>${who}</td>
<td style="vertical-align:top;padding:0 0 16px">${place ? `${label("Delivery")}<div style="margin-bottom:10px">${html(place)}</div>` : ""}${label("Summary")}<div>${plural(t.lines, "bearing line")} · ${plural(t.units, "unit")}</div><div>Currency: ${html(money)}</div></td>
</tr></table>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
<thead><tr><th style="${head}">#</th><th style="${head}">Part Number &amp; Dimensions</th><th style="${head}">Cone / Cup</th><th class="qd-src" style="${head}">Indicative List</th><th style="${head};text-align:right">Qty</th></tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr><td colspan="4" style="padding:10px 8px;text-align:right;font-weight:700">Total units requested</td><td style="padding:10px 8px;text-align:right;font-weight:800;font-size:14px">${t.units}</td></tr></tfoot>
</table>
${val("notes") ? `<div style="margin-top:16px;padding:10px 12px;border-left:3px solid #2563eb;background:#eff6ff;border-radius:0 8px 8px 0">${label("Notes / Precision Grade")}<div style="white-space:pre-wrap">${html(val("notes"))}</div></div>` : ""}
<div style="margin-top:20px;padding-top:10px;border-top:1px solid #e7e7ea;font-size:10.5px;${muted}">${sent ? `<b style="color:#1d1d1f">Sent</b> to ${QUOTE_TO}. Our engineering sales desk will reply with net discounted pricing and stock/lead time.`
    : `<b style="color:#1d1d1f">Prepared.</b> Send or email this request to <b>${QUOTE_TO}</b>.`}
Indicative list prices are for budgeting only (Q Spec = +25%, QK Spec = +50%).</div>
</div>`;
}

export function quotePayload(items, byId, contact, when = new Date()) {
  const val = (k) => String(contact[k] ?? "").trim();
  const curr = val("currency") || "GBP";
  return {
    ref: quoteRef(when),
    prepared: quoteTime(when),
    contact: { name: val("name"), company: val("company"), email: val("email"), phone: val("phone"), country: val("country"),
      location: val("location"), currency: curr, notes: val("notes") },
    lines: items.filter((it) => byId.has(it.id)).map((it) => {
      const p = byId.get(it.id);
      return {
        id: p.id,
        cat_nr: p.cat_nr || "Not specified",
        ord_nr: p.ord_nr || "",
        title: `${displayTitle(p) || ""} (${formatUnitPrice(p.price, curr) || "POA"})`,
        category: p.category || "",
        catalogue: p.catalogue?.title || "GAMET TRB Catalogue",
        printed_page: p.printed_page ?? "",
        pdf_page: p.page ?? "",
        qty: parseQty(it.qty)
      };
    }),
  };
}

function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function quoteCsv(items, byId, curr = "GBP") {
  const rows = [["Line", "Part Number", "Cone / Cup", "Quantity", "Bearing Type", "Dimensions (mm)", `Indicative List (${curr})`]];
  items.forEach((it, n) => {
    const p = byId.get(it.id);
    if (!p) return;
    rows.push([n + 1, p.cat_nr ?? "", p.ord_nr ?? "", parseQty(it.qty) ?? "", p.category ?? "", p.dimensions_mm ?? "", formatUnitPrice(p.price, curr) ?? "Quote on inquiry"]);
  });
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// Interactive Rexnord Omega® Coupling Size Selector (per Rexnord 4000GB p. 4-5)
// Formula: Design kW/RPM = (Motor kW * Service Factor) / RPM; Design Torque = 9550 * Motor kW * SF / RPM

const PRESETS = [
  ["1.0", "1.0 — Centrifugal Blower / Light Fan (Uniform)"],
  ["1.25", "1.25 — Centrifugal Pump / Rotary Compressor"],
  ["1.5", "1.5 — Belt Conveyor / Agitator / Gear Reducer"],
  ["1.75", "1.75 — Reciprocating Pump (Multi-Cyl) / Paper Mill"],
  ["2.0", "2.0 — Screw Compressor / Extruder / Heavy Fan"],
  ["2.5", "2.5 — Crusher / Ball Mill / Heavy Shock Load"],
];

let couplings = [];

function renderSelector() {
  const host = document.getElementById("selectorWidget");
  if (!host) return;
  host.innerHTML = `
    <div class="sel-grid">
      <div class="sel-field"><label for="selKw">Motor Power (kW)</label><input id="selKw" type="number" min="0.1" step="any" value="37"/></div>
      <div class="sel-field"><label for="selRpm">Operating Speed (RPM)</label><input id="selRpm" type="number" min="10" step="10" value="1450"/></div>
      <div class="sel-field"><label for="selSf">Service Factor (4000GB p. 5)</label><select id="selSf">${PRESETS.map(([v, t]) => `<option value="${v}"${v === "1.5" ? " selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="sel-field"><label for="selBore">Max Shaft Bore (mm)</label><input id="selBore" type="number" min="10" max="203" step="1" value="55"/></div>
    </div>
    <div class="sel-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:-6px">
      <div class="sel-field"><label for="selType">Coupling Configuration</label><select id="selType"><option value="all">Both Close-Coupled (V), Spacer (VS) &amp; VSX</option><option value="E">Close-Coupled V-Series only</option><option value="ES">Spacer VS &amp; VSX only</option></select></div>
      <div class="sel-field"><label for="selTemp">Ambient Temperature</label><select id="selTemp"><option value="0">Up to 65 °C (+0.00 SF)</option><option value="0.25">66 °C (+0.25 SF)</option><option value="0.50">74 °C (+0.50 SF)</option><option value="0.75">82 °C (+0.75 SF)</option><option value="1.00">93 °C (+1.00 SF — max)</option></select></div>
    </div>
    <div class="sel-summary" id="selSummary" aria-live="polite"></div>
    <div class="sel-results" id="selResults"></div>`;

  const update = () => {
    const kw = Math.max(0.01, parseFloat(document.getElementById("selKw").value) || 0);
    const rpm = Math.max(1, parseFloat(document.getElementById("selRpm").value) || 1450);
    const sf = parseFloat(document.getElementById("selSf").value) + parseFloat(document.getElementById("selTemp").value);
    const bore = parseFloat(document.getElementById("selBore").value) || 0;
    const type = document.getElementById("selType").value;

    const designKwRpm = (kw * sf) / rpm;
    const designTorque = (9550 * kw * sf) / rpm;

    document.getElementById("selSummary").innerHTML = `
      <span>Effective SF: <b>${sf.toFixed(2)}</b> · Design Rating: <b>${designKwRpm.toFixed(4)} kW/RPM</b> · Design Torque: <b>${Math.round(designTorque).toLocaleString()} Nm</b></span>
      <span style="color:var(--muted);font-size:12px">Nominal ratings checked against bore ≥ ${bore} mm &amp; speed ≥ ${rpm.toLocaleString()} RPM</span>`;

    const matches = couplings.filter((p) => {
      const n = p.numeric;
      if (!n) return false;
      if (type === "E" && n.isSpacer) return false;
      if (type === "ES" && !n.isSpacer) return false;
      return n.kwPerRpm >= designKwRpm && n.maxBore >= bore && n.maxRpm >= rpm;
    });

    const resEl = document.getElementById("selResults");
    if (!matches.length) {
      resEl.innerHTML = `<div class="sel-rec" style="grid-column:1/-1"><strong>Consult Rexnord Engineering</strong><p class="sel-rec-meta">No standard Viva® size meets ${designKwRpm.toFixed(4)} kW/RPM, ${rpm} RPM and ${bore} mm bore simultaneously. Contact mail@rexnord.co.in for custom hubs or higher-torque options.</p></div>`;
      return;
    }
    resEl.innerHTML = matches.slice(0, 4).map((p, idx) => {
      const n = p.numeric;
      const buNote = n.bushing ? `Bushing ${n.bushing} (max ${n.maxBoreBu} mm)` : "Straight bore only";
      return `<div class="sel-rec${idx === 0 ? " top" : ""}">
        <div class="sel-rec-head"><strong>${p.cat_nr.replace("-M", "")}</strong>${idx === 0 ? '<span class="sel-badge">Recommended</span>' : ""}</div>
        <div class="sel-rec-meta">
          ${n.isSpacer ? "Spacer VS/VSX-Series" : "Close-Coupled V-Series"}<br/>
          Rating: <b>${n.kwPerRpm} kW/RPM</b> (${n.torqueNm.toLocaleString()} Nm)<br/>
          Max Bore: <b>${n.maxBore} mm</b> (SB) · ${buNote}<br/>
          Max Speed: <b>${n.maxRpm.toLocaleString()} RPM</b>
        </div>
        <div class="sel-rec-acts">
          <a class="btn primary sm" href="p/${encodeURIComponent(p.id)}.html">Datasheet</a>
          <a class="btn soft sm" href="#p-${encodeURIComponent(p.id)}">Quick View</a>
        </div>
      </div>`;
    }).join("");
  };

  host.addEventListener("input", update);
  host.addEventListener("change", update);
  update();
}

async function initSelector() {
  try {
    const data = window.vivaData ? await window.vivaData : await fetch("data/catalogue.json").then((r) => r.json());
    couplings = (data?.products || []).filter((p) => p.numeric);
    renderSelector();
  } catch (e) {
    console.error("Selector load error:", e);
  }
}

initSelector();

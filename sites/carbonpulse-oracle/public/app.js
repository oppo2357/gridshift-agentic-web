import { verifyCarbonSeal } from "/shared/carbon-engine.js";

let latestResults = [];
let selectedRegionId = "us-central1";

function renderCommunityKit() {
  const origin = window.location.origin;
  const linksSnippet = JSON.stringify(
    {
      version: 1,
      networks: {
        your_network: {
          carbon_oracle: `${origin}/carbon_oracle`,
        },
      },
    },
    null,
    2
  );
  const mcpCurl =
    `curl -s -X POST ${origin}/mcp \\\n` +
    `  -H "Content-Type: application/json" \\\n` +
    `  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"compare_regions_live","arguments":{"durationHours":6,"deadlineHours":24}}}'`;

  const elLinks = document.getElementById("kit-links-json");
  const elMcp = document.getElementById("kit-mcp-curl");
  if (elLinks) elLinks.textContent = linksSnippet;
  if (elMcp) elMcp.textContent = mcpCurl;

  const btnCopy = document.getElementById("btn-copy-snippet");
  if (btnCopy) {
    btnCopy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(linksSnippet);
        btnCopy.textContent = "Copied!";
        setTimeout(() => (btnCopy.textContent = "Copy links.json Snippet"), 1800);
      } catch {
        btnCopy.textContent = "Copy failed";
      }
    };
  }
}

function renderSvgChart(item) {
  const box = document.getElementById("forecast-chart");
  if (!box || !item || !Array.isArray(item.series)) return;
  const series = item.series.slice(0, 48);
  const w = 520;
  const h = 210;
  const pad = { top: 18, right: 16, bottom: 28, left: 42 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const vals = series.map((s) => s.gco2PerKwh);
  const maxVal = Math.max(120, Math.ceil(Math.max(...vals) / 50) * 50);
  const minVal = 0;

  const x = (i) => pad.left + (i / Math.max(1, series.length - 1)) * plotW;
  const y = (v) => pad.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;

  const win = item.windowSummary;
  const winX = x(win.bestStartOffsetHours);
  const winEndIdx = Math.min(series.length - 1, win.bestStartOffsetHours + win.durationHours - 1);
  const winW = Math.max(8, x(winEndIdx) - winX);

  const pts = series.map((s, i) => `${x(i).toFixed(1)},${y(s.gco2PerKwh).toFixed(1)}`).join(" ");
  const areaPts = `${pad.left},${pad.top + plotH} ${pts} ${x(series.length - 1).toFixed(1)},${pad.top + plotH}`;

  box.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="48-hour grid intensity for ${item.regionName}">
      <rect x="${winX.toFixed(1)}" y="${pad.top}" width="${winW.toFixed(1)}" height="${plotH}" fill="#d1fae5" opacity="0.75" />
      <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${w - pad.right}" y2="${pad.top + plotH}" stroke="#cbd5e1" />
      <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#cbd5e1" />
      <polygon points="${areaPts}" fill="#0f5c4d" opacity="0.12" />
      <polyline points="${pts}" fill="none" stroke="#0f5c4d" stroke-width="2.4" />
      <text x="${pad.left - 6}" y="${pad.top + 8}" text-anchor="end" font-size="10" fill="#475569">${maxVal}</text>
      <text x="${pad.left - 6}" y="${pad.top + plotH}" text-anchor="end" font-size="10" fill="#475569">0</text>
      <text x="${pad.left}" y="${h - 8}" font-size="10" fill="#475569">Now (UTC)</text>
      <text x="${pad.left + plotW / 2}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#475569">+24h</text>
      <text x="${w - pad.right}" y="${h - 8}" text-anchor="end" font-size="10" fill="#475569">+48h</text>
      <text x="${winX + 4}" y="${pad.top + 13}" font-size="10" font-weight="700" fill="#065f46">Best ${win.durationHours}h: ${win.bestAvgGco2} gCO2/kWh</text>
    </svg>
    <p class="muted" style="margin-top:6px;">
      Optimal window: <strong>${win.bestStartUtc}</strong> to <strong>${win.bestEndUtc}</strong>
      (${win.bestCleanEnergyPct}% clean · ${win.reductionVsImmediatePct}% lower than starting now at ${win.immediateAvgGco2} gCO2/kWh).
    </p>
  `;
}

function selectRegion(regionId) {
  selectedRegionId = regionId;
  const item = latestResults.find((r) => r.regionId === regionId) || latestResults[0];
  if (!item) return;

  document.querySelectorAll("#regions-tbody tr").forEach((tr) => {
    tr.classList.toggle("selected", tr.dataset.regionId === item.regionId);
  });

  document.getElementById("detail-region-title").textContent = `${item.regionName} (${item.regionId})`;
  document.getElementById("detail-region-sub").textContent =
    `Grid: ${item.gridOperator} · PUE ${item.pue} · Live Open-Meteo snapshot ${item.fetchedAtUtc}`;
  renderSvgChart(item);
}

async function refreshLiveGrid() {
  const dur = Number(document.getElementById("oracle-duration").value || 6);
  const ddl = Number(document.getElementById("oracle-deadline").value || 24);
  const tbody = document.getElementById("regions-tbody");
  tbody.innerHTML = `<tr><td colspan="6" class="muted">Fetching live Open-Meteo forecasts across 12 cloud datacenters…</td></tr>`;

  try {
    const res = await fetch(`./api/compare?duration=${dur}&deadline=${ddl}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.reason || "Compare failed");
    latestResults = data.results || [];

    const cleanest = latestResults[0];
    if (cleanest) {
      document.getElementById("stat-cleanest").textContent = cleanest.regionId;
      document.getElementById("stat-cleanest-meta").textContent =
        `${cleanest.windowSummary.bestAvgGco2} gCO2/kWh (${cleanest.windowSummary.bestCleanEnergyPct}% clean)`;
    }

    tbody.innerHTML = "";
    for (const r of latestResults) {
      const tr = document.createElement("tr");
      tr.dataset.regionId = r.regionId;
      const pillClass = r.windowSummary.bestAvgGco2 <= 120 ? "pill-good" : "pill-warn";
      tr.innerHTML = `
        <td><strong>${r.regionId}</strong><br><span class="muted" style="font-size:11px;">${r.regionName}</span></td>
        <td>${r.gridOperator}</td>
        <td>${r.windowSummary.immediateAvgGco2} g</td>
        <td><span class="pill ${pillClass}">${r.windowSummary.bestAvgGco2} g</span></td>
        <td>${r.windowSummary.bestCleanEnergyPct}%</td>
        <td>+${r.windowSummary.bestStartOffsetHours}h (-${r.windowSummary.reductionVsImmediatePct}%)</td>
      `;
      tr.onclick = () => selectRegion(r.regionId);
      tbody.appendChild(tr);
    }
    selectRegion(latestResults.some((r) => r.regionId === selectedRegionId) ? selectedRegionId : latestResults[0]?.regionId);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:#b91c1c;">Live fetch error: ${err.message}</td></tr>`;
  }
}

async function issueLiveSeal() {
  const dur = Number(document.getElementById("oracle-duration").value || 6);
  const ddl = Number(document.getElementById("oracle-deadline").value || 24);
  const box = document.getElementById("seal-output");
  box.classList.remove("hidden");
  box.textContent = "Computing SHA-256 Scope 2 Carbon Seal over live Open-Meteo snapshot…";

  try {
    const res = await fetch(`./api/seal?region=${encodeURIComponent(selectedRegionId)}&duration=${dur}&deadline=${ddl}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Seal error");
    const check = await verifyCarbonSeal(data.seal);
    box.textContent =
      `SEAL ID : ${data.seal.sealId}\n` +
      `VERIFY  : ${check.valid ? "PASS (Web Crypto SHA-256 verified)" : "FAIL"}\n` +
      `SHA-256 : ${data.seal.sha256}\n` +
      `WINDOW  : ${data.seal.payload.bestStartUtc} -> ${data.seal.payload.bestEndUtc} (${data.seal.payload.bestAvgGco2PerKwh} gCO2/kWh)\n` +
      `SOURCE  : ${data.seal.payload.source}`;
  } catch (err) {
    box.textContent = `Seal error: ${err.message}`;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  renderCommunityKit();
  document.getElementById("btn-refresh-oracle").addEventListener("click", refreshLiveGrid);
  document.getElementById("btn-issue-seal").addEventListener("click", issueLiveSeal);
  refreshLiveGrid();
});

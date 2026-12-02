import {
  CLOUD_REGIONS,
  WORKLOAD_PRESETS,
  evaluateWorkloadAcrossRegions,
  getPresetById,
  sanitizePeerRequest,
  verifyCarbonSeal,
} from "/shared/carbon-engine.js";

const LEDGER_KEY = "gridshift_scope2_ledger_v1";

export const DeskApp = {
  config: null,
  sessionConsentAlways: false,
  latestRows: [],
  latestSeals: {},
  traceEvents: [],

  logTrace(stage, message, payload = null) {
    const entry = {
      timeUtc: new Date().toISOString().slice(11, 19) + "Z",
      stage,
      message,
      payload,
    };
    this.traceEvents.unshift(entry);
    this.traceEvents = this.traceEvents.slice(0, 30);
    this.renderTrace();
  },

  readFormWorkload() {
    const presetId = document.getElementById("wl-preset")?.value || "8x_h100_sxm";
    const itPowerKw = Number(document.getElementById("wl-power")?.value || 10.2);
    const baseHourlyUsd = Number(document.getElementById("wl-rate")?.value || 32.0);
    const durationHours = Number(document.getElementById("wl-duration")?.value || 6);
    const deadlineHours = Number(document.getElementById("wl-deadline")?.value || 24);
    const projectCode = document.getElementById("wl-project")?.value || "LLM-TRAIN-Q4";
    const costCenter = document.getElementById("wl-costcenter")?.value || "CC-4190-AI-RES";
    const budgetCapUsd = Number(document.getElementById("wl-budget")?.value || 250);

    const regionIds = Array.from(document.querySelectorAll('input[name="region-cb"]:checked')).map(
      (el) => el.value
    );

    return {
      presetId,
      itPowerKw,
      baseHourlyUsd,
      durationHours,
      deadlineHours,
      regionIds: regionIds.length ? regionIds : ["us-central1", "europe-north1", "asia-northeast1"],
      // Private sly_data fields (MUST NEVER leave this browser origin!)
      projectCode,
      costCenter,
      budgetCapUsd,
    };
  },

  applyFormConfig(args = {}) {
    if (args.presetId) {
      const p = getPresetById(args.presetId);
      const sel = document.getElementById("wl-preset");
      if (sel) sel.value = p.id;
      const pw = document.getElementById("wl-power");
      if (pw) pw.value = String(p.itPowerKw);
      const rt = document.getElementById("wl-rate");
      if (rt) rt.value = String(p.baseHourlyUsd);
    }
    if (args.durationHours) {
      const el = document.getElementById("wl-duration");
      if (el) el.value = String(args.durationHours);
    }
    if (args.deadlineHours) {
      const el = document.getElementById("wl-deadline");
      if (el) el.value = String(args.deadlineHours);
    }
    if (Array.isArray(args.regionIds) && args.regionIds.length) {
      const set = new Set(args.regionIds);
      document.querySelectorAll('input[name="region-cb"]').forEach((cb) => {
        cb.checked = set.has(cb.value);
      });
    }
    this.updatePrivacyPreview();
    return { ok: true, workload: sanitizePeerRequest(this.readFormWorkload()).outbound };
  },

  getStateSnapshot() {
    const wl = this.readFormWorkload();
    const boundary = sanitizePeerRequest(wl);
    return {
      ok: true,
      site: "GridShift Desk",
      peerOrigin: this.config?.peerOrigin || "not-loaded",
      peerNetworkUrl: this.config?.peerNetworkUrl || "not-loaded",
      publicWorkloadParams: boundary.outbound,
      privateSlyDataFieldsProtected: boundary.redactedFields,
      committedSchedulesCount: this.loadLedger().length,
      hasLiveParetoPlan: this.latestRows.length > 0,
    };
  },

  getLatestPlanSummary() {
    if (!this.latestRows.length) {
      return {
        ok: false,
        reason: "No live peer forecast loaded yet. Click 'Plan & Verify via CarbonPulse Peer' or call carbon_oracle first.",
      };
    }
    const wl = this.readFormWorkload();
    return {
      ok: true,
      budgetCapUsd: wl.budgetCapUsd,
      rows: this.latestRows.map((r) => ({
        regionId: r.regionId,
        regionName: r.regionName,
        totalCostUsd: r.totalCostUsd,
        withinBudget: r.totalCostUsd <= wl.budgetCapUsd,
        optimalKgCo2e: r.optimalKgCo2e,
        savedKgCo2e: r.savedKgCo2e,
        reductionVsImmediatePct: r.reductionVsImmediatePct,
        bestStartUtc: r.bestStartUtc,
        isParetoOptimal: r.isParetoOptimal,
      })),
    };
  },

  previewCommit(regionId) {
    const row = this.latestRows.find((r) => r.regionId === regionId);
    if (!row) {
      return { ok: false, reason: `Region "${regionId}" is not in the active Pareto plan. Run live verification first.` };
    }
    const wl = this.readFormWorkload();
    const seal = this.latestSeals[regionId];
    return {
      ok: true,
      details: {
        "Project (local sly_data)": wl.projectCode,
        "Cost Center (local)": wl.costCenter,
        Region: `${row.regionName} (${row.regionId})`,
        "Optimal Start (UTC)": `${row.bestStartUtc} (+${row.bestStartOffsetHours}h shift)`,
        "Estimated Energy": `${row.totalEnergyKwh} kWh (PUE ${row.pue})`,
        "Scope 2 Emissions": `${row.optimalKgCo2e} kgCO2e (saves ${row.savedKgCo2e} kg / -${row.reductionVsImmediatePct}%)`,
        "Estimated Cost": `$${row.totalCostUsd} (cap $${wl.budgetCapUsd})`,
        "CarbonPulse Seal": seal ? `${seal.sealId} (SHA-256 verified)` : "Will request seal on commit",
      },
    };
  },

  loadLedger() {
    try {
      return JSON.parse(localStorage.getItem(LEDGER_KEY) || "[]");
    } catch {
      return [];
    }
  },

  saveLedger(items) {
    try {
      localStorage.setItem(LEDGER_KEY, JSON.stringify(items));
    } catch {}
    this.renderLedger();
  },

  async commitSchedule(regionId, note = "User-confirmed dispatch") {
    const row = this.latestRows.find((r) => r.regionId === regionId);
    if (!row) {
      return { ok: false, reason: `Region "${regionId}" not found in latest verified plan.` };
    }
    const wl = this.readFormWorkload();
    let seal = this.latestSeals[regionId];
    if (!seal && this.config?.peerMcpUrl) {
      seal = await this.fetchSealFromPeer(regionId, wl.durationHours, wl.deadlineHours);
    }
    const entry = {
      receiptId: `GS-${Date.now().toString(36).toUpperCase()}-${regionId.slice(0, 4).toUpperCase()}`,
      committedAtUtc: new Date().toISOString().slice(0, 19) + "Z",
      projectCode: wl.projectCode,
      costCenter: wl.costCenter,
      regionId: row.regionId,
      regionName: row.regionName,
      bestStartUtc: row.bestStartUtc,
      durationHours: wl.durationHours,
      totalEnergyKwh: row.totalEnergyKwh,
      optimalKgCo2e: row.optimalKgCo2e,
      savedKgCo2e: row.savedKgCo2e,
      totalCostUsd: row.totalCostUsd,
      sealId: seal?.sealId || "UNSEALED",
      sealSha256: seal?.sha256 || "",
      note,
    };
    const ledger = this.loadLedger();
    ledger.unshift(entry);
    this.saveLedger(ledger);
    this.logTrace("WRITE_COMMITTED", `Committed schedule ${entry.receiptId} for ${row.regionId}`, {
      sealId: entry.sealId,
      savedKgCo2e: entry.savedKgCo2e,
    });
    return { ok: true, entry };
  },

  async fetchSealFromPeer(regionId, durationHours, deadlineHours) {
    const res = await fetch(this.config.peerMcpUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: "issue_carbon_seal",
          arguments: { regionId, durationHours, deadlineHours },
        },
      }),
    });
    const rpc = await res.json();
    const payload = rpc?.result?.structuredContent;
    if (payload?.ok && payload.seal) {
      const check = await verifyCarbonSeal(payload.seal);
      this.latestSeals[regionId] = { ...payload.seal, verified: check.valid };
      this.logTrace(
        "SEAL_VERIFIED",
        `Verified ${payload.seal.sealId} from peer via Web Crypto SHA-256 (${check.valid ? "PASS" : "FAIL"})`,
        { sha256: payload.seal.sha256 }
      );
      return this.latestSeals[regionId];
    }
    return null;
  },

  updatePrivacyPreview() {
    const boundary = sanitizePeerRequest(this.readFormWorkload());
    const box = document.getElementById("privacy-preview");
    if (!box) return;
    const allowedHtml = Object.entries(boundary.outbound)
      .map(([k, v]) => `<span class="tag-allow">${k}: ${Array.isArray(v) ? v.length + " regions" : v}</span>`)
      .join(" ");
    const blockedHtml = boundary.redactedFields
      .map((k) => `<span class="tag-block">LOCKED: ${k}</span>`)
      .join(" ");
    box.innerHTML = `
      <div class="boundary-row"><strong>Outbound to Peer:</strong> ${allowedHtml}</div>
      <div class="boundary-row"><strong>Stripped Locally (sly_data):</strong> ${blockedHtml}</div>
    `;
  },

  askExplicitConsent(boundary) {
    if (this.sessionConsentAlways) {
      this.logTrace("CONSENT_REUSED", `Session approval active for ${this.config.peerOrigin}`);
      return Promise.resolve("always");
    }
    const card = document.getElementById("peer-consent-card");
    const summaryEl = document.getElementById("consent-summary");
    const diffEl = document.getElementById("consent-diff");

    const reqPreview = `Compare live 48h carbon forecasts for ${boundary.outbound.regionIds.join(", ")} (${boundary.outbound.durationHours}h job / ${boundary.outbound.deadlineHours}h deadline).`.slice(
      0,
      140
    );

    summaryEl.innerHTML = `
      <strong>Destination Origin:</strong> <code>${this.config.peerOrigin}</code><br>
      <strong>Network &amp; MCP:</strong> <code>${this.config.peerNetworkUrl}</code> · <code>/mcp</code><br>
      <strong>140-char Request:</strong> <code>${reqPreview}</code>
    `;
    diffEl.textContent =
      `OUTBOUND JSON : ${JSON.stringify(boundary.outbound)}\n` +
      `STRIPPED LOCAL: [${boundary.redactedFields.join(", ")}] (never transmitted)\n` +
      `BYOK KEY SENT : NONE (router credentials stay in caller browser)`;

    card.classList.remove("hidden");
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });

    return new Promise((resolve) => {
      const done = (choice) => {
        card.classList.add("hidden");
        if (choice === "always") this.sessionConsentAlways = true;
        this.logTrace("CONSENT_DECISION", `User clicked "${choice}" for ${this.config.peerOrigin}`);
        resolve(choice);
      };
      document.getElementById("btn-consent-once").onclick = () => done("allow");
      document.getElementById("btn-consent-always").onclick = () => done("always");
      document.getElementById("btn-consent-decline").onclick = () => done("decline");
    });
  },

  async runCrossOriginPlan() {
    if (!this.config) return;
    const wl = this.readFormWorkload();
    const boundary = sanitizePeerRequest(wl);
    const statusEl = document.getElementById("plan-status");

    const decision = await this.askExplicitConsent(boundary);
    if (decision === "decline") {
      statusEl.textContent = "Peer request declined by visitor. Zero network requests were sent to CarbonPulse Oracle.";
      return;
    }

    statusEl.textContent = `Contacting ${this.config.peerOrigin} cross-origin (verifying agent-manifest.json & calling /mcp)…`;

    try {
      // 1. Live cross-origin MVP 0.3 discovery & manifest verification
      const manRes = await fetch(this.config.peerManifestUrl);
      const acao = manRes.headers.get("access-control-allow-origin") || "(browser-verified CORS)";
      const manifest = await manRes.json();
      const netEntry = (manifest.networks || []).find((n) => n.name === "carbon_oracle");
      if (!netEntry) throw new Error("Peer manifest missing exact network 'carbon_oracle' (fail closed).");
      this.logTrace(
        "PEER_MANIFEST_OK",
        `Loaded ${this.config.peerManifestUrl} | front_man=${netEntry.front_man} | CORS=${acao}`
      );

      // 2. Live cross-origin MCP JSON-RPC 2.0 tools/call with ONLY sanitized outbound args
      const mcpRes = await fetch(this.config.peerMcpUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "compare_regions_live",
            arguments: boundary.outbound,
          },
        }),
      });
      const rpc = await mcpRes.json();
      const peerData = rpc?.result?.structuredContent;
      if (!peerData?.ok) throw new Error(rpc?.error?.message || "Peer compare_regions_live failed");

      this.logTrace(
        "PEER_MCP_OK",
        `Received live 48h Open-Meteo forecasts for ${peerData.comparedCount} regions (cleanest: ${peerData.cleanestRegionId})`
      );

      // 3. Evaluate local FinOps cost, budget compliance & exact 2D Pareto frontier in-browser
      const rows = evaluateWorkloadAcrossRegions(wl, peerData.results);
      this.latestRows = rows;

      // 4. Request cryptographic SHA-256 Scope 2 Carbon Seal for top cleanest region
      const top = rows[0];
      let seal = null;
      if (top) {
        seal = await this.fetchSealFromPeer(top.regionId, wl.durationHours, wl.deadlineHours);
      }

      this.renderResults(rows, wl, seal);
      statusEl.textContent = `Verified live plan across ${rows.length} regions via ${this.config.peerOrigin}. Private sly_data fields (${boundary.redactedFields.join(", ")}) remained local.`;
    } catch (err) {
      this.logTrace("PEER_FAIL_CLOSED", err.message);
      statusEl.textContent = `Fail-closed error contacting peer: ${err.message}`;
    }
  },

  renderResults(rows, wl, topSeal) {
    document.getElementById("results-section").classList.remove("hidden");
    const cleanest = rows[0];
    const cheapest = [...rows].sort((a, b) => a.totalCostUsd - b.totalCostUsd)[0];
    const paretoCount = rows.filter((r) => r.isParetoOptimal).length;

    document.getElementById("kpi-cleanest").textContent = cleanest ? cleanest.regionId : "-";
    document.getElementById("kpi-cleanest-sub").textContent = cleanest
      ? `${cleanest.optimalKgCo2e} kgCO2e (-${cleanest.reductionVsImmediatePct}% vs now)`
      : "";

    document.getElementById("kpi-cheapest").textContent = cheapest ? `$${cheapest.totalCostUsd}` : "-";
    document.getElementById("kpi-cheapest-sub").textContent = cheapest
      ? `${cheapest.regionId} (cap $${wl.budgetCapUsd})`
      : "";

    document.getElementById("kpi-pareto").textContent = `${paretoCount} / ${rows.length}`;
    document.getElementById("kpi-pareto-sub").textContent = "Non-dominated schedules";

    document.getElementById("kpi-seal").textContent = topSeal ? topSeal.sealId : "Pending";
    document.getElementById("kpi-seal-sub").textContent = topSeal?.verified
      ? "Web Crypto SHA-256 PASS"
      : "Click commit to seal";

    this.renderParetoSvg(rows, wl.budgetCapUsd);

    const tbody = document.getElementById("pareto-tbody");
    tbody.innerHTML = "";
    for (const r of rows) {
      const tr = document.createElement("tr");
      const budgetBadge =
        r.totalCostUsd <= wl.budgetCapUsd
          ? `<span class="pill pill-good">Within cap</span>`
          : `<span class="pill pill-warn">Over cap</span>`;
      const paretoBadge = r.isParetoOptimal ? `<span class="pill pill-pareto">Pareto</span>` : "";
      tr.innerHTML = `
        <td><strong>${r.regionId}</strong> ${paretoBadge}<br><span class="muted" style="font-size:11px;">${r.regionName}</span></td>
        <td>${r.bestStartUtc.slice(5, 16).replace("T", " ")} (+${r.bestStartOffsetHours}h)</td>
        <td><strong>${r.optimalKgCo2e} kg</strong><br><span class="muted" style="font-size:11px;">${r.bestAvgGco2} g/kWh (-${r.reductionVsImmediatePct}%)</span></td>
        <td><strong>$${r.totalCostUsd}</strong> ${budgetBadge}<br><span class="muted" style="font-size:11px;">${r.totalEnergyKwh} kWh · PUE ${r.pue}</span></td>
        <td><button type="button" class="btn-secondary btn-sm" data-commit="${r.regionId}">Commit…</button></td>
      `;
      tbody.appendChild(tr);
    }

    tbody.querySelectorAll("button[data-commit]").forEach((btn) => {
      btn.onclick = () => this.openCommitModal(btn.dataset.commit);
    });
  },

  renderParetoSvg(rows, budgetCapUsd) {
    const box = document.getElementById("pareto-chart");
    if (!box || !rows.length) return;
    const w = 520;
    const h = 220;
    const pad = { top: 20, right: 24, bottom: 32, left: 54 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    const minCost = Math.min(...rows.map((r) => r.totalCostUsd)) * 0.94;
    const maxCost = Math.max(...rows.map((r) => r.totalCostUsd), budgetCapUsd) * 1.05;
    const minCo2 = 0;
    const maxCo2 = Math.max(1, Math.max(...rows.map((r) => r.optimalKgCo2e)) * 1.15);

    const sx = (c) => pad.left + ((c - minCost) / Math.max(1e-6, maxCost - minCost)) * pw;
    const sy = (g) => pad.top + ph - ((g - minCo2) / (maxCo2 - minCo2)) * ph;

    const paretoPts = rows
      .filter((r) => r.isParetoOptimal)
      .sort((a, b) => a.totalCostUsd - b.totalCostUsd)
      .map((r) => `${sx(r.totalCostUsd).toFixed(1)},${sy(r.optimalKgCo2e).toFixed(1)}`)
      .join(" ");

    const capX = sx(budgetCapUsd);
    const circles = rows
      .map((r) => {
        const cx = sx(r.totalCostUsd).toFixed(1);
        const cy = sy(r.optimalKgCo2e).toFixed(1);
        const fill = r.isParetoOptimal ? "#0f5c4d" : "#94a3b8";
        return `
          <circle cx="${cx}" cy="${cy}" r="${r.isParetoOptimal ? 6 : 4.5}" fill="${fill}" stroke="#fff" stroke-width="1.5" />
          <text x="${Number(cx) + 7}" y="${Number(cy) + 3}" font-size="10" fill="#1e293b">${r.regionId}</text>
        `;
      })
      .join("");

    box.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Pareto frontier of compute cost versus Scope 2 carbon emissions">
        <line x1="${pad.left}" y1="${pad.top + ph}" x2="${w - pad.right}" y2="${pad.top + ph}" stroke="#cbd5e1" />
        <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + ph}" stroke="#cbd5e1" />
        <line x1="${capX.toFixed(1)}" y1="${pad.top}" x2="${capX.toFixed(1)}" y2="${pad.top + ph}" stroke="#d97706" stroke-dasharray="4 3" />
        <text x="${capX.toFixed(1)}" y="${pad.top - 5}" text-anchor="middle" font-size="10" fill="#b45309">Local Budget Cap $${budgetCapUsd}</text>
        ${paretoPts ? `<polyline points="${paretoPts}" fill="none" stroke="#0f5c4d" stroke-width="2" stroke-dasharray="5 3" />` : ""}
        ${circles}
        <text x="${pad.left + pw / 2}" y="${h - 6}" text-anchor="middle" font-size="11" fill="#475569">Total Compute Cost (USD)</text>
        <text x="14" y="${pad.top + ph / 2}" text-anchor="middle" font-size="11" fill="#475569" transform="rotate(-90 14 ${pad.top + ph / 2})">Scope 2 (kgCO2e)</text>
      </svg>
    `;
  },

  openCommitModal(regionId) {
    const check = this.previewCommit(regionId);
    if (!check.ok) return;
    const dialog = document.getElementById("commit-dialog");
    const dl = document.getElementById("commit-dialog-details");
    dl.innerHTML = Object.entries(check.details)
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
      .join("");
    dialog.showModal();
    document.getElementById("btn-confirm-commit").onclick = async () => {
      dialog.close("confirm");
      await this.commitSchedule(regionId, "Workbench user-confirmed dispatch");
    };
    document.getElementById("btn-cancel-commit").onclick = () => dialog.close("cancel");
  },

  renderLedger() {
    const box = document.getElementById("ledger-tbody");
    if (!box) return;
    const items = this.loadLedger();
    if (!items.length) {
      box.innerHTML = `<tr><td colspan="6" class="muted">No committed schedules yet. Run a live peer plan and confirm a dispatch above.</td></tr>`;
      return;
    }
    box.innerHTML = items
      .map(
        (it) => `
      <tr>
        <td><code>${it.receiptId}</code></td>
        <td><strong>${it.projectCode}</strong><br><span class="muted" style="font-size:11px;">${it.costCenter}</span></td>
        <td>${it.regionId}</td>
        <td>${it.bestStartUtc} (${it.durationHours}h)</td>
        <td>${it.optimalKgCo2e} kg (-${it.savedKgCo2e} kg) · $${it.totalCostUsd}</td>
        <td><code>${it.sealId}</code></td>
      </tr>
    `
      )
      .join("");
  },

  renderTrace() {
    const box = document.getElementById("protocol-trace");
    if (!box) return;
    if (!this.traceEvents.length) {
      box.textContent = "Protocol inspector ready. Click 'Plan & Verify via CarbonPulse Peer' to observe live cross-origin MVP 0.3 handshakes.";
      return;
    }
    box.textContent = this.traceEvents
      .map((e) => `[${e.timeUtc}] ${e.stage.padEnd(18)} | ${e.message}`)
      .join("\n");
  },

  async init() {
    // Populate presets
    const presetSel = document.getElementById("wl-preset");
    if (presetSel) {
      presetSel.innerHTML = WORKLOAD_PRESETS.map(
        (p) => `<option value="${p.id}">${p.label}</option>`
      ).join("");
      presetSel.onchange = () => {
        const p = getPresetById(presetSel.value);
        document.getElementById("wl-power").value = String(p.itPowerKw);
        document.getElementById("wl-rate").value = String(p.baseHourlyUsd);
        document.getElementById("wl-duration").value = String(p.defaultDurationHours);
        document.getElementById("wl-deadline").value = String(p.defaultDeadlineHours);
        this.updatePrivacyPreview();
      };
    }

    // Populate region checkboxes (default 6 diverse global regions checked)
    const defaultChecked = new Set([
      "us-central1",
      "us-west1",
      "europe-north1",
      "europe-west3",
      "asia-northeast1",
      "australia-southeast1",
    ]);
    const regBox = document.getElementById("region-checkboxes");
    if (regBox) {
      regBox.innerHTML = CLOUD_REGIONS.map(
        (r) => `
        <label class="region-chip">
          <input type="checkbox" name="region-cb" value="${r.id}" ${defaultChecked.has(r.id) ? "checked" : ""} />
          <span><strong>${r.id}</strong> <small>${r.country}</small></span>
        </label>
      `
      ).join("");
    }

    document.querySelectorAll("#workload-form input, #workload-form select").forEach((el) => {
      el.addEventListener("input", () => this.updatePrivacyPreview());
      el.addEventListener("change", () => this.updatePrivacyPreview());
    });

    try {
      const res = await fetch("./api/config");
      this.config = await res.json();
      const peerBadge = document.getElementById("peer-origin-link");
      if (peerBadge) {
        peerBadge.href = this.config.peerOrigin;
        peerBadge.textContent = this.config.peerOrigin;
      }
      this.logTrace("CONFIG_LOADED", `Bound peer origin ${this.config.peerOrigin} (closed peer_policy)`);
    } catch (err) {
      this.logTrace("CONFIG_ERR", err.message);
    }

    this.updatePrivacyPreview();
    this.renderLedger();
    this.renderTrace();

    document.getElementById("btn-run-plan")?.addEventListener("click", () => this.runCrossOriginPlan());
    document.getElementById("btn-export-ledger")?.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(this.loadLedger(), null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "gridshift-scope2-ledger.json";
      a.click();
    });
  },
};

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => DeskApp.init());
}

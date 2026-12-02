import test from "node:test";
import assert from "node:assert/strict";
import {
  CLOUD_REGIONS,
  computeHourlySeries,
  evaluateWorkloadAcrossRegions,
  findOptimalWindow,
  getRegionById,
  issueCarbonSeal,
  sanitizePeerRequest,
  solarCapacityFactor,
  verifyCarbonSeal,
  windCapacityFactor,
} from "../shared/carbon-engine.js";
import { createServer as createOracleServer, handleMcpJsonRpc } from "../sites/carbonpulse-oracle/server.mjs";
import { createServer as createDeskServer } from "../sites/gridshift-desk/server.mjs";
import { parseHocon } from "../sites/carbonpulse-oracle/public/runtime/hocon.js";
import { AgentNetwork, validateNetwork } from "../sites/carbonpulse-oracle/public/runtime/kernel.js";

function makeSyntheticHourly(peakHour = 12) {
  const time = [];
  const shortwave_radiation = [];
  const wind_speed_100m = [];
  const temperature_2m = [];
  for (let h = 0; h < 48; h += 1) {
    const dt = new Date(Date.UTC(2026, 11, 2, h, 0, 0)).toISOString().slice(0, 16);
    time.push(dt);
    const dist = Math.abs((h % 24) - peakHour);
    const solar = dist <= 6 ? Math.max(0, 820 * Math.cos((dist / 6) * (Math.PI / 2))) : 0;
    const wind = h >= 10 && h <= 16 ? 42 : 14; // strong wind 11.7 m/s during hours 10..16
    shortwave_radiation.push(Math.round(solar));
    wind_speed_100m.push(wind);
    temperature_2m.push(22);
  }
  return { time, shortwave_radiation, wind_speed_100m, temperature_2m };
}

function makeStubFetch() {
  return async () => ({
    ok: true,
    status: 200,
    json: async () => ({ hourly: makeSyntheticHourly(13) }),
  });
}

test("Physics curves: solar thermal derating & cubic wind power curve", () => {
  assert.equal(solarCapacityFactor(0, 20), 0);
  const cfCool = solarCapacityFactor(850, 20);
  const cfHot = solarCapacityFactor(850, 45);
  assert.equal(cfCool, 1);
  assert.ok(cfHot < cfCool && cfHot >= 0.85, "High temp should derate PV output");

  assert.equal(windCapacityFactor(5), 0, "Below 3 m/s cut-in must produce 0");
  assert.equal(windCapacityFactor(100), 0, "Above 25 m/s cut-out must shut down");
  assert.equal(windCapacityFactor(45), 1, "At 12.5 m/s >= rated 12 m/s must equal 1");
  const mid = windCapacityFactor(27); // 7.5 m/s -> ((7.5-3)/9)^3 = 0.125
  assert.ok(Math.abs(mid - 0.125) < 1e-6);
});

test("Sliding-window carbon optimizer finds cleanest contiguous window", () => {
  const iowa = getRegionById("us-central1");
  const series = computeHourlySeries(iowa, makeSyntheticHourly(13));
  assert.equal(series.length, 48);
  const win = findOptimalWindow(series, 4, 24);
  assert.ok(win.bestStartOffsetHours >= 9 && win.bestStartOffsetHours <= 14);
  assert.ok(win.bestAvgGco2 < win.immediateAvgGco2);
  assert.ok(win.reductionVsImmediatePct > 20);
});

test("Multi-region Pareto frontier identifies non-dominated cost/carbon options", () => {
  const hourly = makeSyntheticHourly(13);
  const forecasts = ["us-central1", "europe-north1", "asia-northeast1", "australia-southeast1"].map((id) => {
    const region = getRegionById(id);
    return { region, series: computeHourlySeries(region, hourly) };
  });
  const rows = evaluateWorkloadAcrossRegions(
    { itPowerKw: 10.2, baseHourlyUsd: 32.0, durationHours: 6, deadlineHours: 24 },
    forecasts
  );
  assert.equal(rows.length, 4);
  const pareto = rows.filter((r) => r.isParetoOptimal);
  assert.ok(pareto.length >= 1);
  // Every non-Pareto row must be strictly dominated by at least one Pareto row
  for (const r of rows.filter((x) => !x.isParetoOptimal)) {
    const dom = pareto.some(
      (p) =>
        p.totalCostUsd <= r.totalCostUsd &&
        p.optimalKgCo2e <= r.optimalKgCo2e &&
        (p.totalCostUsd < r.totalCostUsd || p.optimalKgCo2e < r.optimalKgCo2e)
    );
    assert.ok(dom, `Row ${r.regionId} must be dominated by Pareto frontier`);
  }
});

test("Deny-by-default sly_data filter strips all confidential FinOps fields", () => {
  const res = sanitizePeerRequest({
    regionIds: ["us-central1", "europe-north1"],
    durationHours: 6,
    deadlineHours: 24,
    projectCode: "SECRET-LLM-V5",
    costCenter: "CC-9999",
    budgetCapUsd: 250,
    byokKey: "sk-never-send",
  });
  assert.deepEqual(Object.keys(res.outbound).sort(), ["deadlineHours", "durationHours", "regionIds"]);
  assert.deepEqual(res.redactedFields, ["budgetCapUsd", "byokKey", "costCenter", "projectCode"]);
});

test("Web Crypto SHA-256 Scope 2 Carbon Seal verifies and detects 1-byte tampering", async () => {
  const region = getRegionById("europe-north1");
  const series = computeHourlySeries(region, makeSyntheticHourly(12));
  const windowSummary = findOptimalWindow(series, 6, 24);
  const seal = await issueCarbonSeal({
    region,
    windowSummary,
    forecastTimestampUtc: "2026-12-02T12:00:00Z",
  });
  assert.ok(seal.sealId.startsWith("CPSEAL-"));
  const okCheck = await verifyCarbonSeal(seal);
  assert.equal(okCheck.valid, true);

  // Tamper 1 unit in gCO2
  const tampered = structuredClone(seal);
  tampered.payload.bestAvgGco2PerKwh += 1;
  const badCheck = await verifyCarbonSeal(tampered);
  assert.equal(badCheck.valid, false);
});

test("MCP JSON-RPC 2.0 handler serves tools/list and live tools/call", async () => {
  const stubFetch = makeStubFetch();
  const listResp = await handleMcpJsonRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, stubFetch);
  assert.equal(listResp.result.tools.length, 4);

  const cmpResp = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "compare_regions_live", arguments: { regionIds: ["us-central1", "europe-north1"], durationHours: 4 } },
    },
    stubFetch
  );
  assert.equal(cmpResp.result.structuredContent.ok, true);
  assert.equal(cmpResp.result.structuredContent.comparedCount, 2);

  const sealResp = await handleMcpJsonRpc(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "issue_carbon_seal", arguments: { regionId: "europe-north1", durationHours: 4 } },
    },
    stubFetch
  );
  assert.equal(sealResp.result.structuredContent.ok, true);
  assert.equal((await verifyCarbonSeal(sealResp.result.structuredContent.seal)).valid, true);
});

test("2-Origin HTTP Federation: CORS, Action Bridge framing, and Official MVP 0.3 Network Validation", async () => {
  const oracleServer = createOracleServer(makeStubFetch());
  await new Promise((r) => oracleServer.listen(0, "127.0.0.1", r));
  const oracleOrigin = `http://127.0.0.1:${oracleServer.address().port}`;

  const deskServer = createDeskServer({ peerOrigin: oracleOrigin });
  await new Promise((r) => deskServer.listen(0, "127.0.0.1", r));
  const deskOrigin = `http://127.0.0.1:${deskServer.address().port}`;

  try {
    // 1. Health checks on both origins
    const hOracle = await (await fetch(`${oracleOrigin}/api/health`)).json();
    const hDesk = await (await fetch(`${deskOrigin}/api/health`)).json();
    assert.equal(hOracle.status, "ok");
    assert.equal(hDesk.status, "ok");
    assert.equal(hDesk.peerOrigin, oracleOrigin);

    // 2. Validate BOTH published networks through the official runtime parser + validateNetwork()
    for (const [origin, netName] of [
      [oracleOrigin, "carbon_oracle"],
      [deskOrigin, "gridshift_desk"],
    ]) {
      const mRes = await fetch(`${origin}/agent-manifest.json`, { headers: { Origin: "https://caller.example" } });
      assert.equal(mRes.status, 200);
      assert.equal(mRes.headers.get("access-control-allow-origin"), "*");
      const manifest = await mRes.json();
      const entry = manifest.networks.find((n) => n.name === netName);
      assert.ok(entry, `Manifest at ${origin} must list ${netName}`);

      const nRes = await fetch(new URL(entry.hocon, `${origin}/`).href);
      assert.equal(nRes.status, 200);
      assert.equal(nRes.headers.get("access-control-allow-origin"), "*");
      const parsed = parseHocon(await nRes.text());
      const net = new AgentNetwork(parsed, netName);
      const validation = validateNetwork(net);
      assert.deepEqual(validation.errors, [], `Network ${netName} failed official runtime validation`);

      // Check bridge page has no X-Frame-Options and valid bridge manifest
      const bRes = await fetch(`${origin}/bridge/action-bridge.html`);
      assert.equal(bRes.status, 200);
      assert.equal(bRes.headers.get("x-frame-options"), null, "Bridge page must allow cross-origin framing");

      const bmRes = await fetch(`${origin}/bridge/agent-manifest.json`);
      assert.equal(bmRes.status, 200);
      const bm = await bmRes.json();
      assert.equal(bm.networks[0].name, netName);
      assert.equal(bm.actions.version, 1);

      const baRes = await fetch(`${origin}/bridge/bridge-actions.js`);
      assert.equal(baRes.status, 200);
      assert.match(baRes.headers.get("content-type") || "", /javascript/i);
    }

    // 3. Verify cross-origin MCP call works from Desk to Oracle
    const mcpRes = await fetch(`${oracleOrigin}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: deskOrigin },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 42,
        method: "tools/call",
        params: { name: "list_cloud_regions", arguments: {} },
      }),
    });
    assert.equal(mcpRes.status, 200);
    assert.equal(mcpRes.headers.get("access-control-allow-origin"), "*");
    const mcpJson = await mcpRes.json();
    assert.equal(mcpJson.result.structuredContent.regions.length, CLOUD_REGIONS.length);
  } finally {
    oracleServer.close();
    deskServer.close();
  }
});

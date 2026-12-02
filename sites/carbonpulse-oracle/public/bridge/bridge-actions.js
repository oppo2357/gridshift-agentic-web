/**
 * Shared read-only live verification actions exposed by CarbonPulse Oracle
 * to ANY Open Agentic Web caller through its hidden action-bridge frame.
 */

const API_BASE = new URL("../", import.meta.url).href;

async function fetchJson(relPath) {
  const res = await fetch(new URL(relPath, API_BASE).href);
  if (!res.ok) {
    throw new Error(`CarbonPulse Oracle API returned HTTP ${res.status}`);
  }
  return res.json();
}

export function buildOracleActions({ bridgeMode = false } = {}) {
  const sharedMeta = bridgeMode
    ? { availability: "bridge", callerOrigins: ["*"] }
    : {};

  return [
    {
      name: "list_cloud_regions",
      description:
        "List all 12 global cloud datacenter regions supported by CarbonPulse Oracle with coordinates, PUE, grid operators, and compute price indices.",
      effect: "read",
      ...sharedMeta,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => fetchJson("api/regions"),
    },
    {
      name: "get_region_carbon_forecast",
      description:
        "Fetch live 48-hour solar and 100m wind forecasts for a cloud datacenter region and compute the cleanest contiguous execution window.",
      effect: "read",
      ...sharedMeta,
      inputSchema: {
        type: "object",
        required: ["regionId"],
        properties: {
          regionId: { type: "string", description: "Cloud region ID such as us-central1 or europe-north1." },
          durationHours: { type: "integer", minimum: 1, maximum: 24 },
          deadlineHours: { type: "integer", minimum: 1, maximum: 48 },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const q = new URLSearchParams({
          region: String(args.regionId || "us-central1"),
          duration: String(args.durationHours || 4),
          deadline: String(args.deadlineHours || 24),
        });
        const full = await fetchJson(`api/forecast?${q.toString()}`);
        // Trim hourly series to compact summary so LLM context stays crisp
        return {
          ok: full.ok,
          region: full.region,
          fetchedAtUtc: full.fetchedAtUtc,
          methodology: full.methodology,
          windowSummary: full.windowSummary,
          hourlySample: (full.series || []).filter((_, i) => i % 3 === 0).slice(0, 16),
        };
      },
    },
    {
      name: "compare_regions_live",
      description:
        "Compare live 48-hour grid carbon intensity and optimal shift windows across multiple cloud regions in parallel.",
      effect: "read",
      ...sharedMeta,
      inputSchema: {
        type: "object",
        properties: {
          regionIds: {
            type: "array",
            items: { type: "string" },
            description: "List of region IDs to compare. Omit to compare all 12 regions.",
          },
          durationHours: { type: "integer", minimum: 1, maximum: 24 },
          deadlineHours: { type: "integer", minimum: 1, maximum: 48 },
        },
        additionalProperties: false,
      },
      execute: async (args = {}) => {
        const q = new URLSearchParams({
          duration: String(args.durationHours || 4),
          deadline: String(args.deadlineHours || 24),
        });
        if (Array.isArray(args.regionIds) && args.regionIds.length > 0) {
          q.set("regions", args.regionIds.join(","));
        }
        const full = await fetchJson(`api/compare?${q.toString()}`);
        return {
          ok: full.ok,
          methodology: full.methodology,
          cleanestRegionId: full.cleanestRegionId,
          comparedCount: full.comparedCount,
          rankedRegions: (full.results || []).map((r) => ({
            regionId: r.regionId,
            regionName: r.regionName,
            gridOperator: r.gridOperator,
            pue: r.pue,
            bestAvgGco2: r.windowSummary.bestAvgGco2,
            immediateAvgGco2: r.windowSummary.immediateAvgGco2,
            reductionVsImmediatePct: r.windowSummary.reductionVsImmediatePct,
            bestCleanEnergyPct: r.windowSummary.bestCleanEnergyPct,
            bestStartUtc: r.windowSummary.bestStartUtc,
            bestStartOffsetHours: r.windowSummary.bestStartOffsetHours,
          })),
        };
      },
    },
    {
      name: "issue_carbon_seal",
      description:
        "Issue a deterministic SHA-256 verifiable Scope 2 Carbon Verification Seal anchored to live Open-Meteo meteorological data for a cloud region and shift window.",
      effect: "read",
      ...sharedMeta,
      inputSchema: {
        type: "object",
        required: ["regionId"],
        properties: {
          regionId: { type: "string", description: "Cloud region ID." },
          durationHours: { type: "integer", minimum: 1, maximum: 24 },
          deadlineHours: { type: "integer", minimum: 1, maximum: 48 },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const q = new URLSearchParams({
          region: String(args.regionId || "us-central1"),
          duration: String(args.durationHours || 4),
          deadline: String(args.deadlineHours || 24),
        });
        return fetchJson(`api/seal?${q.toString()}`);
      },
    },
  ];
}

export function registerActions(actions) {
  for (const def of buildOracleActions({ bridgeMode: true })) {
    actions.register(def);
  }
}

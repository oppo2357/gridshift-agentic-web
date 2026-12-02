import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLOUD_REGIONS,
  METHODOLOGY_VERSION,
  computeHourlySeries,
  findOptimalWindow,
  getRegionById,
  issueCarbonSeal,
} from "../../shared/carbon-engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const SHARED_DIR = path.resolve(__dirname, "../../shared");
const PORT = Number(process.env.PORT || 8082);

const CACHE_TTL_MS = 10 * 60 * 1000;
const forecastCache = new Map();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
};

/**
 * Fetch live 48h solar irradiance & 100m wind forecast from Open-Meteo (with 10m TTL cache).
 */
export async function fetchLiveForecast(regionId, fetchImpl = fetch) {
  const region = getRegionById(regionId);
  if (!region) {
    throw new Error(`Unknown region "${regionId}". Call list_cloud_regions for supported region IDs.`);
  }
  const now = Date.now();
  const cached = forecastCache.get(region.id);
  if (cached && now - cached.fetchedAtMs < CACHE_TTL_MS) {
    return cached.data;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${region.lat}&longitude=${region.lon}` +
    `&hourly=shortwave_radiation,wind_speed_100m,temperature_2m&forecast_days=2&timezone=UTC`;

  const response = await fetchImpl(url, {
    headers: { Accept: "application/json", "User-Agent": "CarbonPulse-Oracle/1.0" },
  });
  if (!response.ok) {
    throw new Error(`Open-Meteo upstream returned HTTP ${response.status} for ${region.id}`);
  }
  const raw = await response.json();
  const series = computeHourlySeries(region, raw.hourly);
  const data = {
    region,
    fetchedAtUtc: new Date().toISOString().slice(0, 19) + "Z",
    sourceUrl: url,
    methodology: METHODOLOGY_VERSION,
    hours: series.length,
    series,
  };
  forecastCache.set(region.id, { fetchedAtMs: now, data });
  return data;
}

export async function runForecastTool({ regionId = "us-central1", durationHours = 4, deadlineHours = 24 }, fetchImpl = fetch) {
  const data = await fetchLiveForecast(regionId, fetchImpl);
  const windowSummary = findOptimalWindow(data.series, durationHours, deadlineHours);
  return {
    ok: true,
    region: data.region,
    fetchedAtUtc: data.fetchedAtUtc,
    methodology: data.methodology,
    sourceUrl: data.sourceUrl,
    windowSummary,
    series: data.series,
  };
}

export async function runCompareTool({ regionIds, durationHours = 4, deadlineHours = 24 }, fetchImpl = fetch) {
  const ids =
    Array.isArray(regionIds) && regionIds.length > 0
      ? regionIds.filter((id) => Boolean(getRegionById(id)))
      : CLOUD_REGIONS.map((r) => r.id);

  if (ids.length === 0) {
    return { ok: false, reason: "No valid cloud region IDs supplied." };
  }

  const results = await Promise.all(
    ids.map(async (id) => {
      const f = await fetchLiveForecast(id, fetchImpl);
      const win = findOptimalWindow(f.series, durationHours, deadlineHours);
      return {
        regionId: f.region.id,
        regionName: f.region.name,
        country: f.region.country,
        gridOperator: f.region.gridOperator,
        pue: f.region.pue,
        computePriceIndex: f.region.computePriceIndex,
        fetchedAtUtc: f.fetchedAtUtc,
        windowSummary: win,
        series: f.series,
      };
    })
  );

  results.sort((a, b) => a.windowSummary.bestAvgGco2 - b.windowSummary.bestAvgGco2);
  return {
    ok: true,
    methodology: METHODOLOGY_VERSION,
    comparedCount: results.length,
    cleanestRegionId: results[0].regionId,
    results,
  };
}

export async function runIssueSealTool({ regionId = "us-central1", durationHours = 4, deadlineHours = 24 }, fetchImpl = fetch) {
  const f = await fetchLiveForecast(regionId, fetchImpl);
  const windowSummary = findOptimalWindow(f.series, durationHours, deadlineHours);
  const seal = await issueCarbonSeal({
    region: f.region,
    windowSummary,
    forecastTimestampUtc: f.fetchedAtUtc,
    sourceUrl: f.sourceUrl,
  });
  return { ok: true, seal };
}

const MCP_TOOLS = [
  {
    name: "list_cloud_regions",
    description: "List all 12 supported global cloud datacenter regions with coordinates, PUE, grid operators, and compute price indices.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_region_carbon_forecast",
    description: "Fetch live 48-hour Open-Meteo solar and 100m wind forecasts for a cloud region, compute physics-based hourly gCO2eq/kWh, and find the cleanest execution window.",
    inputSchema: {
      type: "object",
      properties: {
        regionId: { type: "string", description: "Cloud region id such as us-central1, europe-north1, asia-northeast1." },
        durationHours: { type: "integer", minimum: 1, maximum: 24, default: 4 },
        deadlineHours: { type: "integer", minimum: 1, maximum: 48, default: 24 },
      },
      required: ["regionId"],
      additionalProperties: false,
    },
  },
  {
    name: "compare_regions_live",
    description: "Compare live 48-hour carbon intensity and cleanest execution windows across multiple cloud regions in parallel.",
    inputSchema: {
      type: "object",
      properties: {
        regionIds: { type: "array", items: { type: "string" }, description: "Candidate region IDs. Omit to compare all 12 regions." },
        durationHours: { type: "integer", minimum: 1, maximum: 24, default: 4 },
        deadlineHours: { type: "integer", minimum: 1, maximum: 48, default: 24 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "issue_carbon_seal",
    description: "Issue a deterministic SHA-256 verifiable Scope 2 Carbon Verification Seal anchored to live Open-Meteo meteorological data for a cloud region and window.",
    inputSchema: {
      type: "object",
      properties: {
        regionId: { type: "string", description: "Cloud region id." },
        durationHours: { type: "integer", minimum: 1, maximum: 24, default: 4 },
        deadlineHours: { type: "integer", minimum: 1, maximum: 48, default: 24 },
      },
      required: ["regionId"],
      additionalProperties: false,
    },
  },
];

export async function handleMcpJsonRpc(body, fetchImpl = fetch) {
  const id = body?.id ?? null;
  const method = body?.method;
  const params = body?.params || {};

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "carbonpulse-oracle", version: "1.0.0" },
      },
    };
  }
  if (method === "notifications/initialized") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }
  if (method === "tools/call") {
    const toolName = params.name;
    const args = params.arguments || {};
    let payload;
    if (toolName === "list_cloud_regions") {
      payload = { ok: true, methodology: METHODOLOGY_VERSION, regions: CLOUD_REGIONS };
    } else if (toolName === "get_region_carbon_forecast") {
      payload = await runForecastTool(args, fetchImpl);
    } else if (toolName === "compare_regions_live") {
      payload = await runCompareTool(args, fetchImpl);
    } else if (toolName === "issue_carbon_seal") {
      payload = await runIssueSealTool(args, fetchImpl);
    } else {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown MCP tool: ${toolName}` },
      };
    }
    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(payload) }],
        structuredContent: payload,
      },
    };
  }
  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Unsupported MCP method: ${method}` },
  };
}

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization, Mcp-Session-Id");
}

function sendJson(res, status, obj) {
  setCorsHeaders(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    setCorsHeaders(res);
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  setCorsHeaders(res);
  // IMPORTANT: Do NOT send X-Frame-Options so Open Agentic Web callers can load /bridge/action-bridge.html in a hidden frame.
  res.writeHead(200, { "Content-Type": contentType });
  fs.createReadStream(filePath).pipe(res);
}

export function createServer(fetchImpl = fetch) {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === "OPTIONS") {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      if (pathname === "/api/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "carbonpulse-oracle",
          protocol: "open-agentic-web-mvp-0.3",
          network: "carbon_oracle",
          regions: CLOUD_REGIONS.length,
          mcpEndpoint: "/mcp",
          methodology: METHODOLOGY_VERSION,
          timestampUtc: new Date().toISOString(),
        });
      }

      if (pathname === "/api/regions") {
        return sendJson(res, 200, {
          ok: true,
          methodology: METHODOLOGY_VERSION,
          regions: CLOUD_REGIONS,
        });
      }

      if (pathname === "/api/forecast") {
        const regionId = reqUrl.searchParams.get("region") || "us-central1";
        const durationHours = Number(reqUrl.searchParams.get("duration") || 4);
        const deadlineHours = Number(reqUrl.searchParams.get("deadline") || 24);
        const result = await runForecastTool({ regionId, durationHours, deadlineHours }, fetchImpl);
        return sendJson(res, 200, result);
      }

      if (pathname === "/api/compare") {
        const regionsParam = reqUrl.searchParams.get("regions");
        const regionIds = regionsParam
          ? regionsParam.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined;
        const durationHours = Number(reqUrl.searchParams.get("duration") || 4);
        const deadlineHours = Number(reqUrl.searchParams.get("deadline") || 24);
        const result = await runCompareTool({ regionIds, durationHours, deadlineHours }, fetchImpl);
        return sendJson(res, 200, result);
      }

      if (pathname === "/api/seal") {
        const regionId = reqUrl.searchParams.get("region") || "us-central1";
        const durationHours = Number(reqUrl.searchParams.get("duration") || 4);
        const deadlineHours = Number(reqUrl.searchParams.get("deadline") || 24);
        const result = await runIssueSealTool({ regionId, durationHours, deadlineHours }, fetchImpl);
        return sendJson(res, 200, result);
      }

      if (pathname === "/mcp" && req.method === "POST") {
        const raw = await readRequestBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const reply = await handleMcpJsonRpc(body, fetchImpl);
        return sendJson(res, 200, reply);
      }

      if (pathname === "/mcp" && req.method === "GET") {
        return sendJson(res, 200, {
          name: "carbonpulse-oracle",
          protocol: "MCP JSON-RPC 2.0 over HTTP POST",
          tools: MCP_TOOLS.map((t) => t.name),
        });
      }

      // Serve shared module cleanly
      if (pathname === "/shared/carbon-engine.js") {
        return serveStaticFile(res, path.join(SHARED_DIR, "carbon-engine.js"));
      }

      // Serve static files from public/
      const safeRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const target = path.resolve(PUBLIC_DIR, safeRel);
      if (!target.startsWith(PUBLIC_DIR)) {
        setCorsHeaders(res);
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      return serveStaticFile(res, target);
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err?.message || String(err) });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`CarbonPulse Oracle listening on http://0.0.0.0:${PORT}`);
  });
}

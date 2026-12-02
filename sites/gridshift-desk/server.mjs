import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLOUD_REGIONS, WORKLOAD_PRESETS, METHODOLOGY_VERSION } from "../../shared/carbon-engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const SHARED_DIR = path.resolve(__dirname, "../../shared");
const PORT = Number(process.env.PORT || 8081);
const DEFAULT_PEER_ORIGIN =
  process.env.CARBON_ORACLE_ORIGIN || "https://carbonpulse-oracle-262249810904.us-central1.run.app";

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

const TEMPLATED_FILES = new Set([
  "agent-manifest.json",
  "links.json",
  "gridshift_desk.network.json",
]);

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization");
}

function sendJson(res, status, obj) {
  setCorsHeaders(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

function serveStaticFile(res, filePath, peerOrigin) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    setCorsHeaders(res);
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const baseName = path.basename(filePath);
  setCorsHeaders(res);
  res.writeHead(200, { "Content-Type": contentType });
  if (TEMPLATED_FILES.has(baseName)) {
    const raw = fs.readFileSync(filePath, "utf-8").replaceAll("__PEER_ORIGIN__", peerOrigin);
    res.end(raw);
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

export function createServer({ peerOrigin = DEFAULT_PEER_ORIGIN } = {}) {
  const cleanPeerOrigin = String(peerOrigin).replace(/\/+$/, "");

  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === "OPTIONS") {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === "/api/health") {
      return sendJson(res, 200, {
        status: "ok",
        service: "gridshift-desk",
        protocol: "open-agentic-web-mvp-0.3",
        network: "gridshift_desk",
        peerOrigin: cleanPeerOrigin,
        peerNetworkUrl: `${cleanPeerOrigin}/carbon_oracle`,
        presets: WORKLOAD_PRESETS.length,
        regions: CLOUD_REGIONS.length,
        methodology: METHODOLOGY_VERSION,
        timestampUtc: new Date().toISOString(),
      });
    }

    if (pathname === "/api/config") {
      return sendJson(res, 200, {
        service: "gridshift-desk",
        peerOrigin: cleanPeerOrigin,
        peerNetworkUrl: `${cleanPeerOrigin}/carbon_oracle`,
        peerMcpUrl: `${cleanPeerOrigin}/mcp`,
        peerManifestUrl: `${cleanPeerOrigin}/agent-manifest.json`,
      });
    }

    if (pathname === "/shared/carbon-engine.js") {
      return serveStaticFile(res, path.join(SHARED_DIR, "carbon-engine.js"), cleanPeerOrigin);
    }

    const safeRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const target = path.resolve(PUBLIC_DIR, safeRel);
    if (!target.startsWith(PUBLIC_DIR)) {
      setCorsHeaders(res);
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    return serveStaticFile(res, target, cleanPeerOrigin);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`GridShift Desk listening on http://0.0.0.0:${PORT} (peer: ${DEFAULT_PEER_ORIGIN})`);
  });
}

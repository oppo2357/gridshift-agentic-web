# GridShift Desk + CarbonPulse Oracle — Open Agentic Web MVP 0.3 Federation

**Live Origin #1 (GridShift Desk — Caller / FinOps Planner):** https://gridshift-desk-262249810904.us-central1.run.app  
**Live Origin #2 (CarbonPulse Oracle — Reusable Community Peer & `/mcp`):** https://carbonpulse-oracle-262249810904.us-central1.run.app

A **2-origin Open Agentic Web (MVP Profile 0.3)** federation for carbon-aware AI training & batch cloud compute scheduling. Built with zero external npm dependencies, live 48-hour meteorological solar/wind telemetry from Open-Meteo across 12 global cloud datacenter coordinates, physics-grounded Scope 2 carbon accounting, exact 2D Cost-vs-CO₂e Pareto frontier optimization, deny-by-default `sly_data` privacy boundaries, Web Crypto SHA-256 verification seals, and an open CORS `/mcp` + Action Bridge peer service reusable by any Open Agentic Website.

---

## Why Two Origins?

Enterprise ML and FinOps teams face a trust dilemma when using carbon-aware scheduling tools:
- **Private side (`GridShift Desk` — Origin #1):** Internal project codes (`projectCode`), cost centers (`costCenter`), and budget caps (`budgetCapUsd`) must never leave the team's browser or leak to third-party APIs.
- **Public verification side (`CarbonPulse Oracle` — Origin #2):** Independent, auditable grid carbon forecasts and Scope 2 verification receipts should be callable by **any** Open Agentic Website on the internet over standard HTTPS, CORS, Action Bridge, and JSON-RPC 2.0 `/mcp`.

By splitting these responsibilities across two distinct Cloud Run HTTPS origins conforming strictly to **Open Agentic Web MVP Profile 0.3**:
1. Confidential FinOps metadata stays strictly inside browser-local deny-by-default `sly_data`.
2. Before contacting Origin #2, the visitor approves an explicit **Cross-Origin Consent Card** displaying the exact destination origin, 140-character request preview, and live `sly_data` redaction diff.
3. Any BYOK LLM credential (Mozilla Otari, OpenRouter, or OpenAI) stays exclusively in the caller browser and is never transmitted to the peer origin.
4. Committing a schedule to the local **Scope 2 Dispatch Ledger** is guarded by a native `<dialog>` **user-owned write confirmation gate** bound to a Web Crypto SHA-256 verified **CarbonPulse Seal** (`CPSEAL-...`).

---

## Live Protocol Artifacts (MVP Profile 0.3 Conformance Verified)

Both origins passed Cognizant's official `check_partner.mjs` validator with **0 errors and 0 warnings** in both directions:

```text
OK: https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle
    can be called from https://gridshift-desk-262249810904.us-central1.run.app.

OK: https://gridshift-desk-262249810904.us-central1.run.app/gridshift_desk
    can be called from https://carbonpulse-oracle-262249810904.us-central1.run.app.
```

| Artifact | Origin #1: GridShift Desk | Origin #2: CarbonPulse Oracle |
| :--- | :--- | :--- |
| Live App | https://gridshift-desk-262249810904.us-central1.run.app | https://carbonpulse-oracle-262249810904.us-central1.run.app |
| `agent-manifest.json` | `/agent-manifest.json` | `/agent-manifest.json` |
| Resolved Network JSON | `/gridshift_desk.network.json` (3 internal + 1 peer) | `/carbon_oracle.network.json` (2 agents) |
| Peer Link Map | `/links.json` | `/links.json` |
| Action Bridge | `/bridge/action-bridge.html` (2 public read tools) | `/bridge/action-bridge.html` (4 public read tools, `callerOrigins: ["*"]`) |
| Live JSON-RPC 2.0 MCP | — | `POST /mcp` (`list_cloud_regions`, `get_region_carbon_forecast`, `compare_regions_live`, `issue_carbon_seal`) |
| Discovery Metadata | `/.well-known/nsdeploy-agent.json` & `/.well-known/agent-card.json` | `/.well-known/nsdeploy-agent.json` & `/.well-known/agent-card.json` |
| Health Check | `/api/health` | `/api/health` |

---

## Physics & Quantitative Optimization Core (`shared/carbon-engine.js`)

- **12 Real Cloud Datacenter Regions:** `us-central1` (Iowa / MISO), `us-west1` (Oregon / BPA), `us-east4` (Virginia / PJM), `northamerica-northeast1` (Montréal / Hydro-Québec), `europe-north1` (Finland / Fingrid), `europe-west1` (Belgium / Elia), `europe-west9` (Paris / RTE), `europe-west3` (Frankfurt / 50Hertz), `asia-northeast1` (Tokyo / TEPCO), `asia-southeast1` (Singapore / EMA), `australia-southeast1` (Sydney / AEMO), `southamerica-east1` (São Paulo / ONS).
- **Live Meteorological Physics:** Queries live 48-hour hourly `shortwave_radiation` (W/m²), `wind_speed_100m` (km/h), and `temperature_2m` (°C) from Open-Meteo for exact datacenter coordinates; applies PV thermal derating above 25°C and a cubic 100m wind turbine power curve (cut-in 3 m/s, rated 12 m/s, cut-out 25 m/s) blended with regional zero-carbon baseload and IPCC AR6 lifecycle residuals.
- **Exact $O(N)$ Sliding-Window Optimizer:** Finds the cleanest contiguous `durationHours` execution window within `deadlineHours` and computes exact % carbon reduction vs immediate execution.
- **2D Cost vs. Scope 2 CO₂e Pareto Frontier:** Evaluates PUE-adjusted kWh, off-peak shift discounts, and exact non-dominated Pareto options against browser-local budget caps.
- **Web Crypto SHA-256 Scope 2 Seals:** Canonical sorted-key JSON payloads hashed via Web Crypto `SHA-256`, verifiable independently on any origin with 1-byte tamper detection.

---

## Shared Community Service: Link Any Agentic Website to CarbonPulse Oracle

Any Open Agentic Website can call `CarbonPulse Oracle` cross-origin with zero API keys:

```json
{
  "version": 1,
  "networks": {
    "your_network": {
      "carbon_oracle": "https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle"
    }
  }
}
```

Or call its CORS-enabled MCP endpoint directly:

```bash
curl -s -X POST https://carbonpulse-oracle-262249810904.us-central1.run.app/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"compare_regions_live","arguments":{"durationHours":6,"deadlineHours":24}}}'
```

---

## Screenshots (Live Cloud Run Deployments)

### 1. Cross-Origin Peer Consent Card & Live `sly_data` Redaction Diff
![Cross-Origin Peer Consent Card](docs/screenshots/01-consent-card-sly-data.png)

### 2. Live Multi-Region Cost vs. Scope 2 Carbon Pareto Frontier
![Pareto Frontier](docs/screenshots/02-pareto-frontier-live.png)

### 3. User-Owned Write Confirmation Gate & Scope 2 Dispatch Ledger
![Dispatch Ledger & Protocol Inspector](docs/screenshots/04-scope2-ledger-trace.png)

### 4. CarbonPulse Oracle Live 48h Grid Curve & Web Crypto SHA-256 Verification Seal
![CarbonPulse Oracle SHA-256 Seal](docs/screenshots/05-carbonpulse-oracle-seal.png)

---

## Run & Verify Locally

```bash
# Requires Node.js 20+ (zero external npm dependencies)
npm test

# Terminal 1 — Origin #2 (CarbonPulse Oracle on port 8082)
npm run start:oracle

# Terminal 2 — Origin #1 (GridShift Desk on port 8081 linked to local Oracle)
CARBON_ORACLE_ORIGIN=http://127.0.0.1:8082 npm run start:desk
```

## License

MIT — built by Otofu Dev (`@oppo2357`). Includes the official Open Agentic Web MVP 0.3 reference browser runtime (`runtime/`).

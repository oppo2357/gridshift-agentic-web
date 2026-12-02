# Devpost Submission Draft — Cognizant Open Agentic Web Challenge

## Project Name
GridShift Desk + CarbonPulse Oracle

## Elevator Pitch / Tagline (<= 200 chars)
2-origin Open Agentic Web federation for carbon-aware AI compute FinOps: keeps budgets in local sly_data, calls a live Open-Meteo CarbonPulse Oracle peer after consent, and issues SHA-256 Scope 2 seals.

## Live URLs
- **Primary Open Agentic Website (Origin #1 — GridShift Desk):** https://gridshift-desk-262249810904.us-central1.run.app
- **Reusable Community Peer & Live `/mcp` Service (Origin #2 — CarbonPulse Oracle):** https://carbonpulse-oracle-262249810904.us-central1.run.app
- **Public GitHub Repository:** https://github.com/oppo2357/gridshift-agentic-web
- **Agent Network JSON (Origin #1):** https://gridshift-desk-262249810904.us-central1.run.app/gridshift_desk.network.json
- **Agent Network JSON (Origin #2):** https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle.network.json

## Built With
`javascript`, `nodejs`, `html5`, `css3`, `open-agentic-web`, `neuro-san`, `mcp`, `web-crypto`, `google-cloud-run`, `open-meteo`, `svg`

## Inspiration
AI training runs and nightly batch analytics jobs consume megawatt-hours of electricity across cloud regions whose marginal grid carbon intensity swings by 20–70% within a single 24-hour window as solar and wind generation rises and falls. Yet engineering teams hesitate to hand internal project names, cost centers, and budget caps to third-party SaaS sustainability dashboards.

The **Open Agentic Web (MVP Profile 0.3)** solves this structurally: keep confidential FinOps state and decision logic in the visitor's own browser origin (`GridShift Desk`), and compose live, auditable meteorological grid verification from an independent, publicly shared peer origin (`CarbonPulse Oracle`) only after explicit user consent.

## What It Does
1. **GridShift Desk (Origin #1)** runs a 4-agent Neuro SAN network (`gridshift_architect`, `workload_finops_analyst`, `privacy_boundary_guard`, plus cross-origin peer `carbon_oracle`) directly in the browser using the official Open Agentic Web MVP 0.3 runtime:
   - Lets engineers configure GPU/compute workloads (`8x H100 SXM`, `4x A100 80GB`, `16x L4`, `64-vCPU ETL`, or custom kW/rate), job duration, SLA deadline, and candidate cloud regions.
   - Keeps confidential FinOps parameters (`projectCode`, `costCenter`, `budgetCapUsd`) inside browser-local deny-by-default **`sly_data`**.
   - Before contacting Origin #2, presents an explicit **Cross-Origin Consent Card** showing the exact peer origin, a 140-character outbound preview, and a live `sly_data` redaction diff proving zero confidential fields or BYOK keys leave the tab.
   - Computes an exact **2D Cost vs. Scope 2 kgCO₂e Pareto Frontier** across global regions (with PUE overhead and off-peak shift discounts) and renders an interactive SVG Pareto scatter plot.
   - Protects irreversible writes (`commit_shift_schedule`) with a native `<dialog>` **user-owned confirmation gate** that records verified schedules and SHA-256 seals into a browser-local **Scope 2 Dispatch Ledger** (exportable as JSON).
   - Works instantaneously in **Zero-Key Live Mode** (so anyone can test the full cross-origin workflow in one click) AND supports pluggable **BYOK inference** (Mozilla Otari, OpenRouter, OpenAI) via the official mounted assistant panel.

2. **CarbonPulse Oracle (Origin #2 — Reusable Community Service)** is an independent Open Agentic Website and CORS-enabled **HTTP JSON-RPC 2.0 `/mcp`** service shared with the entire community:
   - Fetches **live 48-hour hourly solar irradiance (`shortwave_radiation`) and 100m wind speed (`wind_speed_100m`)** from Open-Meteo for 12 real global cloud datacenter coordinates.
   - Computes physics-grounded hourly grid carbon intensity (PV thermal derating above 25°C + cubic 100m wind turbine power curve + IPCC AR6 lifecycle residuals) and runs an exact $O(N)$ sliding-window optimizer for the cleanest contiguous execution window.
   - Issues deterministic **Web Crypto SHA-256 Scope 2 Carbon Seals** (`CPSEAL-...`) verifiable on any origin with 1-byte tamper detection.
   - Shares 4 read-only live verification tools (`list_cloud_regions`, `get_region_carbon_forecast`, `compare_regions_live`, `issue_carbon_seal`) with `callerOrigins: ["*"]` via its official `/bridge/action-bridge.html` AND `/mcp`, complete with a one-click integration snippet kit on its homepage.

## How We Built It & Spec Verification
- **Zero external npm dependencies**: pure Node.js 24 ESM servers + shared isometric physics/optimization library (`shared/carbon-engine.js`) running identically in Node, browser UI, Action Bridge iframes, and tests.
- **Official MVP Profile 0.3 Reference Runtime**: integrated `runtime/` directly with `agent-manifest.json`, resolved `.network.json` graphs, `links.json`, `.well-known/nsdeploy-agent.json`, `.well-known/agent-card.json`, `site-actions.js`, and `bridge/action-bridge.html`.
- **Quantitative Verification**:
  - 7/7 automated unit, MCP JSON-RPC 2.0, `sly_data` redaction, SHA-256 tamper-detection, and official `validateNetwork()` conformance tests passing in CI.
  - Verified live across two independent Google Cloud Run HTTPS origins using Cognizant's official `check_partner.mjs` validator (**0 errors, 0 warnings** in both directions) and live headless browser E2E checks (**0 console errors** on both origins).

## Community Reuse
Any developer building an Open Agentic Website can immediately link `https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle` in `links.json` / `allowed_peers` or invoke `POST https://carbonpulse-oracle-262249810904.us-central1.run.app/mcp` with zero API keys.

import { WORKLOAD_PRESETS, sanitizePeerRequest } from "/shared/carbon-engine.js";
import { DeskApp } from "./app.js";

/**
 * Registers GridShift Desk's 6 site actions (5 read + 1 user-confirmed write)
 * with the official Open Agentic Web browser runtime.
 */
export function registerActions(actions) {
  actions.register({
    name: "get_desk_state",
    description:
      "Read the current workload configuration, committed Scope 2 dispatch ledger count, and the configured CarbonPulse Oracle partner URL.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => DeskApp.getStateSnapshot(),
  });

  actions.register({
    name: "get_workload_presets",
    description: "List hardware workload presets (8x H100, 4x A100, 16x L4, 64-vCPU ETL) with IT power kW and base hourly USD cost.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({ ok: true, presets: WORKLOAD_PRESETS }),
  });

  actions.register({
    name: "inspect_privacy_boundary",
    description:
      "Inspect the active deny-by-default sly_data filter showing which fields are allowed outbound to CarbonPulse Oracle vs stripped locally.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => sanitizePeerRequest(DeskApp.readFormWorkload()),
  });

  actions.register({
    name: "configure_workload",
    description: "Update the workload form fields (presetId, durationHours, deadlineHours, regionIds) on the page.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        presetId: { type: "string" },
        durationHours: { type: "integer", minimum: 1, maximum: 24 },
        deadlineHours: { type: "integer", minimum: 4, maximum: 48 },
        regionIds: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
    execute: (args) => DeskApp.applyFormConfig(args),
  });

  actions.register({
    name: "simulate_pareto_plan",
    description:
      "Return the latest computed Cost vs. kgCO2e Pareto frontier table from the page (or tell the caller to query CarbonPulse Oracle first if not yet fetched).",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => DeskApp.getLatestPlanSummary(),
  });

  actions.register({
    name: "commit_shift_schedule",
    description:
      "Commit a verified carbon-aware compute shift schedule to the browser-local Scope 2 Dispatch Ledger (irreversible write protected by user confirmation).",
    effect: "write",
    inputSchema: {
      type: "object",
      required: ["regionId"],
      properties: {
        regionId: { type: "string", description: "Selected cloud region ID from the Pareto plan." },
        note: { type: "string", description: "Optional short scheduling note." },
      },
      additionalProperties: false,
    },
    execute: async (args) => DeskApp.commitSchedule(args.regionId, args.note || "Agent-assisted commit"),
  });
}

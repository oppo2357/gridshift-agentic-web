import { WORKLOAD_PRESETS, sanitizePeerRequest } from "/shared/carbon-engine.js";

/**
 * Read-only actions GridShift Desk shares with other Open Agentic Websites
 * via its action bridge (never exposes private sly_data fields!).
 */
export function registerActions(actions) {
  actions.register({
    name: "get_workload_presets",
    description: "List standard GPU and compute workload hardware presets (IT power kW, base hourly USD, default duration).",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({ ok: true, presets: WORKLOAD_PRESETS }),
  });

  actions.register({
    name: "inspect_privacy_boundary",
    description: "Show which workload fields are allowed outbound vs stripped locally under GridShift Desk's deny-by-default sly_data policy.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () =>
      sanitizePeerRequest({
        regionIds: ["us-central1", "europe-north1"],
        durationHours: 6,
        deadlineHours: 24,
        projectCode: "[REDACTED_LOCAL_ONLY]",
        costCenter: "[REDACTED_LOCAL_ONLY]",
        budgetCapUsd: "[REDACTED_LOCAL_ONLY]",
      }),
  });
}

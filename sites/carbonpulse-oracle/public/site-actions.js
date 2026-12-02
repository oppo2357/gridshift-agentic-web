import { buildOracleActions } from "./bridge/bridge-actions.js";

export function registerActions(actions) {
  for (const def of buildOracleActions({ bridgeMode: false })) {
    actions.register(def);
  }
}

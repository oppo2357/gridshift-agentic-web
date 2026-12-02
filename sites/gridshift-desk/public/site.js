import { DeskApp } from "./app.js";

export class AssistantMount {
  static GREETING =
    "I am GridShift Desk's 4-agent FinOps architect. Ask me to optimize GPU/compute schedules, inspect sly_data privacy redaction, or consult CarbonPulse Oracle on a second origin after your consent.";

  static DIALOGS = {
    commit_shift_schedule: {
      title: "Commit this carbon-aware compute schedule?",
      sentence:
        "This writes an auditable entry to your browser-local Scope 2 Dispatch Ledger bound to the verified CarbonPulse Oracle SHA-256 seal.",
      confirm: "Commit Schedule",
      decline: "Keep Uncommitted",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;

      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Zero-key cross-origin workbench active above. Add a BYOK key (Mozilla Otari / OpenRouter / OpenAI) below to chat with the 4-agent Neuro SAN network."
          : "GridShift Desk 4-agent network connected (BYOK active; key stays browser-local).";
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent =
          "Assistant runtime could not load; the zero-key cross-origin workbench above remains fully active.";
      }
      console.error("GridShift assistant startup failed", error);
      return null;
    }
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    const own = items.length === 1 && items[0].origin === pageOrigin;
    let confirmed = false;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) throw new Error(content.refusal);
      confirmed = await new Promise((resolve) => AssistantMount.openDialog(content, resolve));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    return confirmed;
  }

  static async consent(info) {
    DeskApp.logTrace("RUNTIME_CONSENT_CARD", `Prompted visitor for ${info?.host || info?.origin || "peer"}`, info);
    const decision = await AssistantMount.defaultConsent(info);
    DeskApp.logTrace("RUNTIME_CONSENT_DECISION", `Visitor chose: ${decision || "allow"}`);
    return decision;
  }

  static dialogContent(item) {
    let details = {};
    if (item.action === "commit_shift_schedule") {
      const check = DeskApp.previewCommit(item.arguments?.regionId);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      details = check.details;
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    const h2 = document.createElement("h2");
    h2.textContent = content.title;
    const p = document.createElement("p");
    p.textContent = content.sentence;
    dialog.append(h2, p);

    const entries = Object.entries(content.details || {});
    if (entries.length) {
      const dl = document.createElement("dl");
      for (const [k, v] of entries) {
        const dt = document.createElement("dt");
        dt.textContent = k;
        const dd = document.createElement("dd");
        dd.textContent = String(v);
        dl.append(dt, dd);
      }
      dialog.append(dl);
    }

    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Technical details";
    const pre = document.createElement("pre");
    pre.textContent = content.exact;
    details.append(summary, pre);

    const btnOk = document.createElement("button");
    btnOk.className = "btn-primary";
    btnOk.textContent = content.confirm;
    btnOk.addEventListener("click", () => dialog.close("confirm"));

    const btnNo = document.createElement("button");
    btnNo.className = "btn-secondary assistant-decline";
    btnNo.textContent = content.decline;
    btnNo.addEventListener("click", () => dialog.close("decline"));

    dialog.addEventListener("close", () => {
      const ok = dialog.returnValue === "confirm";
      dialog.remove();
      resolve(ok);
    });
    dialog.append(details, btnOk, btnNo);
    document.body.append(dialog);
    dialog.showModal();
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}

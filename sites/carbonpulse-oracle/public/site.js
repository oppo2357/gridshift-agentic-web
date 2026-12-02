export class AssistantMount {
  static GREETING =
    "I am CarbonPulse Oracle. Ask me to compare live 48-hour grid carbon intensity across 12 global cloud regions or issue a SHA-256 Scope 2 Carbon Verification Seal.";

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
      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Zero-key live workbench active above. Add a BYOK key (Otari / OpenRouter / OpenAI) below to chat with the 2-agent Neuro SAN oracle."
          : "CarbonPulse Oracle 2-agent network connected.";
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent =
          "Assistant runtime could not load; the live CarbonPulse Oracle workbench and /mcp endpoint remain active.";
      }
      console.error("CarbonPulse assistant boot failed", error);
      return null;
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}

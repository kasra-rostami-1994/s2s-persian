declare const require: (id: string) => any;

const statusElement = document.querySelector<HTMLElement>("#status");

function showStartupMessage(message: string): void {
  if (statusElement) statusElement.textContent = message;
}

// Register the panel before loading the application bundle. Adobe documents
// that delayed entrypoints.setup() calls can fail during initial panel creation.
try {
  const { entrypoints } = require("uxp");
  if (!entrypoints || typeof entrypoints.setup !== "function") {
    throw new Error("UXP entrypoints API is unavailable.");
  }
  entrypoints.setup({
    panels: {
      s2sPersianPanel: {
        create: () => showStartupMessage("S2S Persian panel initialized. Loading application…"),
        show: () => showStartupMessage("S2S Persian 0.4.2 · Initializing…")
      }
    }
  });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  showStartupMessage("Panel registration failed: " + message);
}

function describeError(value: unknown): string {
  if (value instanceof Error) {
    const location = value.stack?.split("\n").slice(0, 3).join(" · ");
    return location ? value.message + " · " + location : value.message;
  }
  return String(value);
}

showStartupMessage("Loading S2S Persian 0.4.2 for Premiere Pro 2026…");

window.addEventListener("error", (event: ErrorEvent) => {
  const target = event.target;
  if (target instanceof HTMLScriptElement) {
    showStartupMessage("Startup error: could not load script " + (target.src || "(unknown script)") + ". Check that the complete plugin package was installed.");
    return;
  }
  const location = event.filename ? " (" + event.filename.split("/").pop() + ":" + (event.lineno ?? 0) + ":" + (event.colno ?? 0) + ")" : "";
  showStartupMessage("Startup error: " + (event.message || "Unknown JavaScript error") + location);
}, true);

window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
  showStartupMessage("Unexpected plugin error: " + describeError(event.reason));
});

document.addEventListener("DOMContentLoaded", () => {
  const requiredIds = ["choose-audio", "transcribe", "transcribe-sequence", "export-srt", "import-srt", "insert-graphics", "update-plugin", "status"];
  const missing = requiredIds.filter((id) => !document.getElementById(id));
  if (missing.length) showStartupMessage("Panel markup is incomplete. Missing elements: " + missing.join(", "));
}, { once: true });

export {};

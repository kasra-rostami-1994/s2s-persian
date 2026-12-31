function s2sGetHostInfo() {
  return JSON.stringify({
    application: "Adobe Premiere Pro",
    version: app.version || "unknown",
    adapter: "CEP"
  });
}

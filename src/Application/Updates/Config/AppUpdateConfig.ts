export const APP_UPDATE_CONFIG = {
  /** On together with `plugins.updater.pubkey` and `bundle.createUpdaterArtifacts` in `tauri.conf.json`. */
  configured: true,
  /** Waits for startup work (fonts, projects, providers) to settle. */
  firstCheckDelayMs: 10_000,
  checkIntervalMs: 6 * 60 * 60 * 1000,
  releasePageUrl: "https://github.com/bigclumsypanda/droppy/releases/latest",
} as const;

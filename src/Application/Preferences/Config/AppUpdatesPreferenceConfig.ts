import type { AppUpdatesPreference } from "../Interfaces/AppUpdatesPreference";

/** Installing always waits for a restart. */
export const DEFAULT_APP_UPDATES_PREFERENCE: AppUpdatesPreference = { automatic: true };

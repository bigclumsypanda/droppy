import type { AppUpdateInstallMode } from "../Types/AppUpdateInstallMode";

export interface AppUpdateRelease
{
  readonly version: string;
  /** Markdown. */
  readonly notes: string | null;
  /** RFC 3339. */
  readonly publishedAt: string | null;
  readonly installMode: AppUpdateInstallMode;
}

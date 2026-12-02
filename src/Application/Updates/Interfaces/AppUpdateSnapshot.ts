import type { AppUpdateState } from "../Types/AppUpdateState";

export interface AppUpdateSnapshot
{
  readonly state: AppUpdateState;
  readonly automatic: boolean;
  /** Epoch ms of the last check that reached the release server. */
  readonly lastCheckedAt: number | null;
}

import type { AppUpdateAction } from "../Types/AppUpdateAction";

export interface AppUpdateActions
{
  readonly run: (action: AppUpdateAction) => void;
  readonly openLink: (url: string) => void;
  /** Shown so the user can copy it. */
  readonly failedUrl: string | null;
}

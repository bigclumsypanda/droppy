import type { ReactNode } from "react";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";

export interface AppUpdatesProviderProps
{
  readonly service: AppUpdateService;
  /** For a release this system installs by hand. */
  readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl">;
  readonly children: ReactNode;
}

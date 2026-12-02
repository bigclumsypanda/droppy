import type { ReactNode } from "react";

import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

export interface InterfaceScaleProviderProps
{
  readonly bridge: WindowControlsPort;
  readonly preferences: PreferencesService;
  /** Already applied by the composition root before the first paint. */
  readonly initialScale: number;
  readonly children: ReactNode;
}

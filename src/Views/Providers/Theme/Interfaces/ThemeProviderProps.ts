import type { ReactNode } from "react";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { ColorSet } from "@/Application/Preferences/Types/ColorSet";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

export interface ThemeProviderProps
{
  readonly preferences: PreferencesService;
  /** Resolved before the first paint, so the first render is already themed (no flash). */
  readonly initialMode: ThemeMode;
  readonly initialColorSet?: ColorSet;
  readonly children: ReactNode;
}

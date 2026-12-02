import type { Language } from "@/Shared/Language/Types/Language";

import type { ColorSet } from "../Types/ColorSet";
import type { ThemeMode } from "../Types/ThemeMode";

export interface InitialPreferences
{
  readonly locale: Language;
  readonly themeMode: ThemeMode;
  readonly colorSet: ColorSet;
  readonly interfaceScale: number;
}

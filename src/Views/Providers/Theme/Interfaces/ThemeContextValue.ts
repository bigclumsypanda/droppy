import type { ColorSet } from "@/Application/Preferences/Types/ColorSet";
import type { ResolvedTheme } from "@/Application/Preferences/Types/ResolvedTheme";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

export interface ThemeContextValue
{
  /** "system" until explicitly overridden. */
  readonly mode: ThemeMode;
  /** Follows the OS in system mode. */
  readonly resolvedTheme: ResolvedTheme;
  setTheme(this: void, mode: ThemeMode): void;
  readonly colorSet: ColorSet;
  setColorSet(this: void, colorSet: ColorSet): void;
}

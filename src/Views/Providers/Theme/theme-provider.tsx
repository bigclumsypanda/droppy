import { useCallback, useEffect, useMemo, useState } from "react";

import { DEFAULT_COLOR_SET } from "@/Application/Preferences/Config/ColorSets";
import type { ColorSet } from "@/Application/Preferences/Types/ColorSet";
import type { ResolvedTheme } from "@/Application/Preferences/Types/ResolvedTheme";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

import { type ThemeContextValue } from "./Interfaces/ThemeContextValue";
import { type ThemeProviderProps } from "./Interfaces/ThemeProviderProps";
import { ThemeController } from "./Models/ThemeController";
import { ThemeContext } from "./theme-context";

/**
 * Listens to OS color-scheme changes only in `system` mode. `setTheme` and `setColorSet` update the session at once and
 * persist in the background; a persistence failure only warns and never reverts the choice.
 */
export function ThemeProvider({ preferences, initialMode, initialColorSet = DEFAULT_COLOR_SET, children }: ThemeProviderProps)
{
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const [colorSet, setWornColorSet] = useState<ColorSet>(initialColorSet);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => ThemeController.resolve(initialMode, ThemeController.systemPrefersDark()));

  useEffect(() => {
    setResolvedTheme(ThemeController.apply(mode));

    if (mode !== "system") {
      return;
    }

    const query = ThemeController.createSystemColorSchemeQuery();
    const onChange = (): void => setResolvedTheme(ThemeController.apply("system"));
    query.addEventListener("change", onChange);

    return () => query.removeEventListener("change", onChange);
  }, [mode]);

  useEffect(() => {
    ThemeController.wear(colorSet);
  }, [colorSet]);

  const setColorSet = useCallback((next: ColorSet): void => {
    setWornColorSet(next);

    void preferences.setColorSet(next).catch((error) => {
      console.warn("[droppy] failed to persist the color set", error);
    });
  }, [preferences]);

  const setTheme = useCallback((next: ThemeMode): void => {
    setMode(next);

    void preferences.setThemeMode(next).catch((error) => {
      console.warn("[droppy] failed to persist theme preference", error);
    });
  }, [preferences]);

  const value = useMemo<ThemeContextValue>(() => ({ mode, resolvedTheme, setTheme, colorSet, setColorSet }), [colorSet, mode, resolvedTheme, setColorSet, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

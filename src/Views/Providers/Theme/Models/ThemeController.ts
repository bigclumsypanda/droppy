import type { ColorSet } from "@/Application/Preferences/Types/ColorSet";
import type { ResolvedTheme } from "@/Application/Preferences/Types/ResolvedTheme";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

import { SYSTEM_COLOR_SCHEME_QUERY } from "../Config/SystemColorSchemeQuery";

/** In `system` mode the OS color scheme is re-read (and listened to by `ThemeProvider`) until the user overrides it. */
export class ThemeController
{
  /** No matchMedia (node, jsdom-less): light. */
  static systemPrefersDark(): boolean
  {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }

    return window.matchMedia(SYSTEM_COLOR_SCHEME_QUERY).matches;
  }

  static createSystemColorSchemeQuery(): MediaQueryList
  {
    return window.matchMedia(SYSTEM_COLOR_SCHEME_QUERY);
  }

  static resolve(mode: ThemeMode, prefersDark: boolean): ResolvedTheme
  {
    if (mode !== "system") {
      return mode;
    }

    if (prefersDark) {
      return "dark";
    }

    return "light";
  }

  /** Toggles `dark` on `document.documentElement`. Idempotent; safe before React mounts. */
  static apply(mode: ThemeMode): ResolvedTheme
  {
    const resolved = ThemeController.resolve(mode, ThemeController.systemPrefersDark());
    document.documentElement.classList.toggle("dark", resolved === "dark");

    return resolved;
  }

  /** `html[data-palette]`, which `index.css` reads its hues from. Idempotent. */
  static wear(colorSet: ColorSet): void
  {
    document.documentElement.dataset["palette"] = colorSet;
  }
}

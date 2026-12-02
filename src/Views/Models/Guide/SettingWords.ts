import type { SettingsPage } from "@/Application/Agents/Types/SettingsPage";
import { ShortcutKeys } from "@/Views/Models/Launcher/ShortcutKeys";
import { i18n } from "@/Views/Translations";

import type { SettingLine } from "./Types/SettingLine";

/** The app's own words for a setting and its value, so Droppy names them as the user sees them. */
export class SettingWords
{
  static t(key: string, options: Record<string, unknown> = {}): string
  {
    return i18n.t(key, options);
  }

  static line(page: SettingsPage, label: string, value: string): SettingLine
  {
    return { page, text: `${label}: ${value}` };
  }

  static onOff(value: boolean): string
  {
    return SettingWords.t(value ? "app:guide.on" : "app:guide.off");
  }

  static percent(fraction: number): string
  {
    return `${Math.round(fraction * 100)}%`;
  }

  static shortcut(shortcut: string): string
  {
    return shortcut.length === 0 ? SettingWords.t("app:guide.shortcutNone") : ShortcutKeys.caps(shortcut).join("+");
  }
}

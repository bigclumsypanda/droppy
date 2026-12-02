import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";
import type { PromptShortcut } from "@/Application/Preferences/Interfaces/PromptShortcut";
import { KnockKeyNames } from "@/Views/Models/Launcher/KnockKeyNames";
import { i18n } from "@/Views/Translations";

import { SettingWords } from "./SettingWords";
import type { SettingLine } from "./Types/SettingLine";

/** The Summon page's launcher and the Shortcuts page. Typed over every field, so a new one needs its line. */
export class LauncherSettingRows
{
  /** Characters of a prompt told; the rest is the user's to read. */
  private static readonly PROMPT_CHARS = 120;

  private static readonly ROWS: { readonly [Field in keyof LauncherPreference]: (launcher: LauncherPreference) => readonly SettingLine[] } = {
    summon: (launcher) => [SettingWords.line("summon", SettingWords.t("voice:summon.mode"), SettingWords.t(`voice:summon.modes.${launcher.summon}`))],
    knockKey: (launcher) =>
      launcher.summon === "knock" ? [SettingWords.line("summon", SettingWords.t("voice:summon.knockKey"), KnockKeyNames.of(launcher.knockKey, i18n.getFixedT(null, "voice")))] : [],
    knockTimes: (launcher) => launcher.summon === "knock" ? [SettingWords.line("summon", SettingWords.t("voice:summon.knockTimes"), String(launcher.knockTimes))] : [],
    shortcut: (launcher) => launcher.summon === "shortcut" ? [SettingWords.line("summon", SettingWords.t("voice:summon.shortcut"), SettingWords.shortcut(launcher.shortcut))] : [],
    listen: (launcher) => [SettingWords.line("summon", SettingWords.t("voice:summon.listen"), SettingWords.onOff(launcher.listen))],
    observerShortcut: (launcher) => [LauncherSettingRows.hotkey("observer", launcher.observerShortcut)],
    recordShortcut: (launcher) => [LauncherSettingRows.hotkey("record", launcher.recordShortcut)],
    screenshotShortcut: (launcher) => [LauncherSettingRows.hotkey("screenshot", launcher.screenshotShortcut)],
    stopShortcut: (launcher) => [LauncherSettingRows.hotkey("stop", launcher.stopShortcut)],
    listenShortcut: (launcher) => [LauncherSettingRows.hotkey("listen", launcher.listenShortcut)],
    prompts: (launcher) => LauncherSettingRows.prompts(launcher.prompts),
  };

  static lines(launcher: LauncherPreference): readonly SettingLine[]
  {
    return Object.values(LauncherSettingRows.ROWS).flatMap((row) => row(launcher));
  }

  private static hotkey(name: string, shortcut: string): SettingLine
  {
    return SettingWords.line("shortcuts", SettingWords.t(`voice:summon.hotkeys.${name}`), SettingWords.shortcut(shortcut));
  }

  private static prompts(prompts: readonly PromptShortcut[]): readonly SettingLine[]
  {
    const title = SettingWords.t("voice:shortcuts.promptsTitle");

    if (prompts.length === 0) {
      return [SettingWords.line("shortcuts", title, SettingWords.t("app:guide.noPrompts"))];
    }

    return prompts.map((prompt, index) => ({
      page: "shortcuts",
      text: SettingWords.t("app:guide.prompt", {
        number: index + 1,
        state: SettingWords.onOff(prompt.enabled),
        trigger: LauncherSettingRows.trigger(prompt),
        screenshot: prompt.screenshot ? SettingWords.t("app:guide.withScreenshot") : "",
        text: prompt.prompt.length > LauncherSettingRows.PROMPT_CHARS ? `${prompt.prompt.slice(0, LauncherSettingRows.PROMPT_CHARS)}…` : prompt.prompt,
      }),
    }));
  }

  private static trigger(trigger: LauncherTrigger): string
  {
    if (trigger.summon === "knock") {
      return SettingWords.t("app:guide.knock", { key: KnockKeyNames.of(trigger.knockKey, i18n.getFixedT(null, "voice")), count: trigger.knockTimes });
    }

    return trigger.summon === "off" ? SettingWords.t("voice:summon.modes.off") : SettingWords.shortcut(trigger.shortcut);
  }
}

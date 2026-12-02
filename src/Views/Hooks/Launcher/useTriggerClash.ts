import { useTranslation } from "react-i18next";

import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";
import { LauncherConflicts } from "@/Views/Models/Launcher/LauncherConflicts";

const PROMPT_NAME_CHARS = 40;

/** For an owner, a change's clash told as the name of whom it would also set off, or null. */
export function useTriggerClash(launcher: LauncherPreference): (owner: string) => (patch: Partial<LauncherTrigger>) => string | null
{
  const { t } = useTranslation("voice");

  const name = (owner: string): string => {
    if (owner === "launcher") {
      return t("summon.launcherTitle");
    }

    if (owner.startsWith("hotkey:")) {
      return t(`summon.hotkeys.${owner.slice("hotkey:".length)}`);
    }

    const text = launcher.prompts.find((prompt) => owner === `prompt:${prompt.id}`)?.prompt.trim() ?? "";

    return text.length === 0 ? t("shortcuts.untitled") : `“${text.length > PROMPT_NAME_CHARS ? `${text.slice(0, PROMPT_NAME_CHARS)}…` : text}”`;
  };

  return (owner) => (patch) => {
    const other = LauncherConflicts.clash(LauncherConflicts.with(launcher, owner, patch), owner);

    return other === null ? null : name(other);
  };
}

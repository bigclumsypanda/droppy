import { HOTKEY_PREFERENCES } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";

import type { TriggerUse } from "./Interfaces/TriggerUse";

/** Two owners on one knock or one shortcut would both go off: such a change is refused. */
export class LauncherConflicts
{
  /** A knock on either key of the pair takes the left or the right one too. */
  private static readonly EITHER: Readonly<Record<string, string>> = { ctrl: "Control", shift: "Shift", alt: "Alt" };

  /** The other owner this one's keys would also set off, or null. */
  static clash(launcher: LauncherPreference, owner: string): string | null
  {
    const uses = LauncherConflicts.uses(launcher);
    const mine = uses.filter((use) => use.owner === owner);

    return uses.find((use) => use.owner !== owner && mine.some((own) => LauncherConflicts.overlap(own, use)))?.owner ?? null;
  }

  /** A built-in hotkey takes only `shortcut`. */
  static with(launcher: LauncherPreference, owner: string, patch: Partial<LauncherTrigger>): LauncherPreference
  {
    if (owner === "launcher") {
      return { ...launcher, ...patch };
    }

    const hotkey = HOTKEY_PREFERENCES.find((known) => owner === `hotkey:${known.hotkey}`);

    if (hotkey !== undefined) {
      return patch.shortcut === undefined ? launcher : { ...launcher, [hotkey.setting]: patch.shortcut };
    }

    return { ...launcher, prompts: launcher.prompts.map((prompt) => (owner === `prompt:${prompt.id}` ? { ...prompt, ...patch } : prompt)) };
  }

  private static uses(launcher: LauncherPreference): readonly TriggerUse[]
  {
    const trigger = (owner: string, of: LauncherTrigger): TriggerUse[] => {
      if (of.summon === "knock") {
        return [{ owner, knock: of.knockKey }];
      }

      return of.summon === "shortcut" && of.shortcut.length > 0 ? [{ owner, shortcut: of.shortcut }] : [];
    };

    return [
      ...trigger("launcher", launcher),
      ...HOTKEY_PREFERENCES.flatMap(({ hotkey, setting }) => (launcher[setting].length > 0 ? [{ owner: `hotkey:${hotkey}`, shortcut: launcher[setting] }] : [])),
      ...launcher.prompts.flatMap((prompt) => (prompt.enabled ? trigger(`prompt:${prompt.id}`, prompt) : [])),
    ];
  }

  private static overlap(one: TriggerUse, other: TriggerUse): boolean
  {
    if (one.shortcut !== undefined && other.shortcut !== undefined) {
      const keys = (shortcut: string): string => shortcut.toLowerCase().split("+").sort().join("+");

      return keys(one.shortcut) === keys(other.shortcut);
    }

    if (one.knock === undefined || other.knock === undefined) {
      return false;
    }

    const either = (key: string, code: string): boolean => code.startsWith(LauncherConflicts.EITHER[key] ?? "\u0000");

    return one.knock === other.knock || either(one.knock, other.knock) || either(other.knock, one.knock);
  }
}

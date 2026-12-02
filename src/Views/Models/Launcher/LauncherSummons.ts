import type { LauncherSummon } from "@/Application/Ports/Interfaces/LauncherSummon";
import type { LauncherTrigger } from "@/Application/Preferences/Interfaces/LauncherTrigger";

export class LauncherSummons
{
  static of(preference: LauncherTrigger): LauncherSummon
  {
    switch (preference.summon) {
      case "knock":
        return { kind: "knock", key: preference.knockKey, times: preference.knockTimes };

      case "shortcut":
        return preference.shortcut.length > 0 ? { kind: "shortcut", keys: preference.shortcut } : { kind: "off" };

      case "off":
        return { kind: "off" };
    }
  }
}

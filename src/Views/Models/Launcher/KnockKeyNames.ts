import type { TFunction } from "i18next";
import type { LucideIcon } from "lucide-react";

import type { KnockKey } from "@/Application/Ports/Types/KnockKey";
import { KNOCK_KEYS } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";

import { KNOCK_KEY_FALLBACK_SIGN, KNOCK_KEY_SIGNS } from "./Config/KnockKeySigns";
import { ShortcutKeys } from "./ShortcutKeys";

export class KnockKeyNames
{
  /** An offered key by its name on this system, any other by its caps. */
  static of(key: KnockKey, t: TFunction<"voice">): string
  {
    return KNOCK_KEYS.includes(key) ? t(`summon.${RuntimePlatform.isMac() ? "macKeys" : "keys"}.${key}`) : ShortcutKeys.caps(key).join(" ");
  }

  static sign(key: KnockKey): LucideIcon
  {
    return KNOCK_KEY_SIGNS[RuntimePlatform.isMac() ? "mac" : "other"][key] ?? KNOCK_KEY_FALLBACK_SIGN;
  }
}

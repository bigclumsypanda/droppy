import type { KnockKey } from "@/Application/Ports/Types/KnockKey";

import type { LauncherSummonMode } from "../Types/LauncherSummonMode";

/** A knock or a shortcut heard from any program. */
export interface LauncherTrigger
{
  readonly summon: LauncherSummonMode;
  readonly knockKey: KnockKey;
  readonly knockTimes: number;
  /** In the system's words (`Ctrl+Alt+Space`). */
  readonly shortcut: string;
}

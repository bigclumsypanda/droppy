import type { LauncherSummon } from "./LauncherSummon";

export interface PromptTrigger
{
  readonly id: string;
  readonly trigger: LauncherSummon;
}

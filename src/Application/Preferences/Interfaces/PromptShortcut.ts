import type { LauncherTrigger } from "./LauncherTrigger";

/** The user's prepared request, sent to the chat on screen by its own knock or shortcut. */
export interface PromptShortcut extends LauncherTrigger
{
  readonly id: string;
  readonly prompt: string;
  /** A picture of the screen under the pointer goes with it. */
  readonly screenshot: boolean;
  /** Off: kept, but its keys are free. */
  readonly enabled: boolean;
}

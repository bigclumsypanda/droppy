import type { LauncherTrigger } from "./LauncherTrigger";
import type { PromptShortcut } from "./PromptShortcut";

export interface LauncherPreference extends LauncherTrigger
{
  /** The microphone opens as the bar comes up. */
  readonly listen: boolean;
  /** Shortcuts below work from any program; empty for none. Observer mode on or off (`Ctrl+Alt+KeyC`). */
  readonly observerShortcut: string;
  /** Observer mode with the screen recorded on and on. */
  readonly recordShortcut: string;
  /** A picture of the screen under the pointer to the chat on screen, without a word. */
  readonly screenshotShortcut: string;
  /** Stops Droppy's speech and turn. */
  readonly stopShortcut: string;
  /** Opens or closes the microphone, as a press on Droppy does. */
  readonly listenShortcut: string;
  readonly prompts: readonly PromptShortcut[];
}

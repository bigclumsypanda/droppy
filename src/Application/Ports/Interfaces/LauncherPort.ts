import type { Hotkey } from "../Types/Hotkey";
import type { LauncherAsk } from "./LauncherAsk";
import type { LauncherAsked } from "./LauncherAsked";
import type { LauncherFeed } from "./LauncherFeed";
import type { LauncherSummon } from "./LauncherSummon";
import type { PromptTrigger } from "./PromptTrigger";

/** Methods are called from the main window unless noted as the bar's window. */
export interface LauncherPort
{
  /** A shortcut another program holds is refused (it throws why). */
  configureLauncher(summon: LauncherSummon): Promise<void>;
  onLauncherShown(listener: (shown: boolean) => void): Promise<() => void>;
  onLauncherSubmit(listener: (asked: LauncherAsked) => void): Promise<() => void>;
  /** Fire and forget. */
  feedLauncher(feed: LauncherFeed): void;
  /** The bar's window. */
  onLauncherFeed(listener: (feed: LauncherFeed) => void): Promise<() => void>;
  /** The bar's window; once per summons: writing, not speaking. */
  tellLauncherTyping(): void;
  onLauncherTyping(listener: () => void): Promise<() => void>;
  /** The bar's window; the bar goes. */
  submitLauncher(ask: LauncherAsk): Promise<void>;
  /** `giveBack`: the window the user was in gets the front again. */
  dismissLauncher(giveBack: boolean): Promise<void>;
  toggleLauncher(): Promise<void>;
  /** None clears it. A press is heard as Droppy's request of the same kind (`listen` as `press`). */
  setHotkey(hotkey: Hotkey, keys: string | null): Promise<void>;
  /** Replaces them all; those another program holds are refused together (it throws why), the rest work. */
  setPromptShortcuts(prompts: readonly PromptTrigger[]): Promise<void>;
  /** Its id. */
  onPromptShortcut(listener: (id: string) => void): Promise<() => void>;
}

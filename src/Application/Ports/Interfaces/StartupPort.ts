import type { StartupSetting } from "./StartupSetting";

/** The system's own list is the truth (the user may change it there). */
export interface StartupPort
{
  readStartup(): Promise<StartupSetting>;
  /** Answers how the system now has it. */
  writeStartup(setting: StartupSetting): Promise<StartupSetting>;
  /** The main window stays hidden until the user opens it. */
  launchedHidden(): Promise<boolean>;
}

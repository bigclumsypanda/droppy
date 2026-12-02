import type { SettingsPage } from "../Types/SettingsPage";
import type { SettingsChat } from "./SettingsChat";

export interface AppSettingsSource
{
  /**
   * Lines for the agent, read at the call, each page under its name as the app shows it; null: every page. Never a key,
   * a token or a header's value.
   */
  report(page: SettingsPage | null, chat: SettingsChat): Promise<string>;
}

import type { SettingsPage } from "@/Application/Agents/Types/SettingsPage";

/** One line of `read_settings`, under the page that shows it. */
export interface SettingLine
{
  readonly page: SettingsPage;
  readonly text: string;
}

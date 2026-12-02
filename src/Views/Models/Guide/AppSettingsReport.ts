import { SETTINGS_PAGES } from "@/Application/Agents/Config/SettingsToolConfig";
import type { AppSettingsSource } from "@/Application/Agents/Interfaces/AppSettingsSource";
import type { SettingsChat } from "@/Application/Agents/Interfaces/SettingsChat";
import type { SettingsPage } from "@/Application/Agents/Types/SettingsPage";

import { AiSettingLines } from "./AiSettingLines";
import { AppPageSettingLines } from "./AppPageSettingLines";
import type { AppSettingsSources } from "./Interfaces/AppSettingsSources";
import type { SettingsFacts } from "./Interfaces/SettingsFacts";
import { ProjectSettingLines } from "./ProjectSettingLines";
import { SettingWords } from "./SettingWords";
import { SpeechSettingRows } from "./SpeechSettingRows";

/**
 * What `read_settings` tells: every page's settings as they are at the call, in the app's own words. A source that
 * cannot be read leaves its lines out or says so; the rest still comes.
 */
export class AppSettingsReport implements AppSettingsSource
{
  private static readonly TITLES: Readonly<Record<SettingsPage, string>> = {
    listening: "app:rail.listening",
    speaking: "app:rail.speaking",
    droppy: "app:rail.droppy",
    interaction: "app:rail.interaction",
    summon: "app:rail.summon",
    shortcuts: "app:rail.shortcuts",
    ai: "app:guide.pages.ai",
    project: "app:guide.pages.project",
    settings: "app:rail.settings",
  };

  private readonly sources: AppSettingsSources;

  constructor(sources: AppSettingsSources)
  {
    this.sources = sources;
  }

  async report(page: SettingsPage | null, chat: SettingsChat): Promise<string>
  {
    const facts = await this.facts(page, chat);
    const lines = [...SpeechSettingRows.lines(facts), ...AiSettingLines.lines(facts), ...ProjectSettingLines.lines(facts), ...AppPageSettingLines.lines(facts)];
    const pages = page === null ? SETTINGS_PAGES : [page];

    return pages.map((shown) =>
      [`# ${SettingWords.t(AppSettingsReport.TITLES[shown])}`, SettingWords.t(`app:guide.where.${shown}`), ...lines.filter((line) => line.page === shown).map((line) => `- ${line.text}`)].join("\n")
    ).join("\n\n");
  }

  private async facts(page: SettingsPage | null, chat: SettingsChat): Promise<SettingsFacts>
  {
    const sources = this.sources;
    const preferences = sources.preferences;
    const project = sources.project();

    const [theme, colorSet, scale, startup, speechModels, runtimes, devices, providers, acpAgents] = await Promise.all([
      preferences === null ? null : preferences.getThemeMode().catch(() => null),
      preferences === null ? null : preferences.getColorSet().catch(() => null),
      preferences === null ? null : preferences.getInterfaceScale().catch(() => null),
      sources.startup.readStartup().catch(() => null),
      sources.speechModels.speechCatalog().catch(() => []),
      sources.speechModels.speechRuntimes().catch(() => null),
      sources.devices().catch(() => []),
      sources.providers.listProviders().catch(() => []),
      page === null || page === "ai" ? sources.acpAgents.list().catch(() => []) : [],
    ]);

    return {
      speech: sources.speech(),
      theme,
      colorSet,
      scale,
      startup,
      speechModels,
      runtimes,
      devices,
      providers,
      acpAgents,
      project,
      home: project === null || sources.isHome(project.id),
      mcp: sources.mcp(),
      skills: sources.skills(),
      chat,
    };
  }
}

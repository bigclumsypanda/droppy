import type { SettingsFacts } from "./Interfaces/SettingsFacts";
import { SettingWords } from "./SettingWords";
import type { SettingLine } from "./Types/SettingLine";

/** The Settings page: theme, colors, scale and startup. */
export class AppPageSettingLines
{
  static lines(facts: SettingsFacts): readonly SettingLine[]
  {
    const unknown = SettingWords.t("app:guide.unreadable");

    return [
      SettingWords.line("settings", SettingWords.t("settings:theme.label"), facts.theme === null ? unknown : SettingWords.t(`settings:theme.options.${facts.theme}`)),
      SettingWords.line("settings", SettingWords.t("settings:colorSet.label"), facts.colorSet === null ? unknown : SettingWords.t(`settings:colorSet.options.${facts.colorSet}`)),
      SettingWords.line("settings", SettingWords.t("settings:scale.label"), facts.scale === null ? unknown : SettingWords.percent(facts.scale)),
      SettingWords.line("settings", SettingWords.t("settings:startup.withSystem"), facts.startup === null ? unknown : SettingWords.onOff(facts.startup.withSystem)),
      SettingWords.line("settings", SettingWords.t("settings:startup.inBackground"), facts.startup === null ? unknown : SettingWords.onOff(facts.startup.inBackground)),
    ];
  }
}

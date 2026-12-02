import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";

import type { SettingsFacts } from "./Interfaces/SettingsFacts";
import { SettingWords } from "./SettingWords";

/** The chosen recognizer or voice, and where it runs. */
export class SpeechModelWords
{
  static recognizer(facts: SettingsFacts): string
  {
    const id = facts.speech.recognizerId;

    if (id.length === 0) {
      return SettingWords.t("app:guide.notChosen");
    }

    const model = facts.speechModels.find((candidate) => candidate.id === id);

    return model === undefined ? id : SpeechModelWords.placed(SpeechModelLabels.name(model.title), model, facts.runtimes?.recognizer === "auto");
  }

  static voice(facts: SettingsFacts): string
  {
    const id = facts.speech.voiceId;
    const model = facts.speechModels.find((candidate) => candidate.voices.some((voice) => voice.id === id));
    const voice = model?.voices.find((candidate) => candidate.id === id);

    if (model === undefined || voice === undefined) {
      return id.length === 0 ? SettingWords.t("app:guide.notChosen") : id;
    }

    return SpeechModelWords.placed(`${voice.name} (${SpeechModelLabels.name(model.title)})`, model, facts.runtimes?.voice === "auto");
  }

  private static placed(name: string, model: SpeechModelInfo, automatic: boolean): string
  {
    if (!model.installed) {
      return SettingWords.t("app:guide.notInstalled", { name });
    }

    return SettingWords.t(automatic ? "app:guide.runsOnAuto" : "app:guide.runsOn", { name, place: SpeechModelWords.place(model) });
  }

  private static place(model: SpeechModelInfo): string
  {
    const runtime = model.runtimes.find((candidate) => candidate.id === model.runtime);

    if (runtime === undefined) {
      return SettingWords.t("app:guide.nowhere");
    }

    return runtime.api === null ? SettingWords.t("app:guide.cpu") : SettingWords.t("app:guide.card", { api: runtime.api, device: runtime.device });
  }
}

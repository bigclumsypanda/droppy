import { DETECT_RUNTIME } from "@/Application/Preferences/Config/SpeechRuntimeConfig";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimeInfo } from "@/Application/Speech/Interfaces/SpeechRuntimeInfo";

export class SpeechRuntimeLabels
{
  static current(model: SpeechModelInfo): SpeechRuntimeInfo | undefined
  {
    return model.runtimes.find((runtime) => runtime.id === model.runtime);
  }

  /**
   * Automatic, the place itself when the model runs there, or the place the choice comes to for this model (a card
   * chosen for one backend is the same card through another).
   */
  static shown(model: SpeechModelInfo, chosen: string): string
  {
    if (chosen === DETECT_RUNTIME || model.runtimes.some((runtime) => runtime.id === chosen)) {
      return chosen;
    }

    return model.runtime ?? DETECT_RUNTIME;
  }

  static of(model: SpeechModelInfo, runtimeId: string): SpeechRuntimeInfo | undefined
  {
    return runtimeId === DETECT_RUNTIME ? SpeechRuntimeLabels.current(model) : model.runtimes.find((runtime) => runtime.id === runtimeId);
  }
}

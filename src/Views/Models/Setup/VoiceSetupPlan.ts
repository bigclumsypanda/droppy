import { DEFAULT_RECOGNIZER_ID, DEFAULT_VOICES } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { DETECT_RUNTIME } from "@/Application/Preferences/Config/SpeechRuntimeConfig";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import { RECOMMENDED_VOICE_MODEL_ID, TITLES_MODEL_ID, VOICE_ACTIVITY_MODEL_ID } from "@/Views/Models/Voice/Config/SpeechModelConfig";
import { SpeechRuntimeLabels } from "@/Views/Models/Voice/SpeechRuntimeLabels";

import type { VoiceSetupNeeds } from "./Interfaces/VoiceSetupNeeds";

export class VoiceSetupPlan
{
  static recognizers(models: readonly SpeechModelInfo[]): { readonly cpu: readonly SpeechModelInfo[]; readonly gpu: readonly SpeechModelInfo[] }
  {
    const recognizers = VoiceSetupPlan.recommendedFirst(models.filter((model) => model.kind === "recognizer"), DEFAULT_RECOGNIZER_ID);

    return { cpu: recognizers.filter((model) => !model.gpu), gpu: recognizers.filter((model) => model.gpu) };
  }

  static voiceModels(models: readonly SpeechModelInfo[]): readonly SpeechModelInfo[]
  {
    return VoiceSetupPlan.recommendedFirst(models.filter((model) => model.kind === "voice"), RECOMMENDED_VOICE_MODEL_ID);
  }

  static isRecommended(model: SpeechModelInfo): boolean
  {
    return model.id === DEFAULT_RECOGNIZER_ID || model.id === RECOMMENDED_VOICE_MODEL_ID;
  }

  /** The user's own while it is installed, else the recommended one. */
  static firstRecognizer(models: readonly SpeechModelInfo[], preferred: string): string
  {
    const recognizers = models.filter((model) => model.kind === "recognizer");

    if (recognizers.some((model) => model.id === preferred && model.installed)) {
      return preferred;
    }

    return recognizers.find((model) => model.id === DEFAULT_RECOGNIZER_ID)?.id ?? recognizers[0]?.id ?? DEFAULT_RECOGNIZER_ID;
  }

  /** The user's own while its model is installed, else the recommended model's first voice. */
  static firstVoice(models: readonly SpeechModelInfo[], preferred: string): string
  {
    if (VoiceSetupPlan.voiceModelOf(models, preferred)?.installed === true) {
      return preferred;
    }

    const recommended = models.find((model) => model.id === RECOMMENDED_VOICE_MODEL_ID);

    return (recommended === undefined ? undefined : VoiceSetupPlan.voiceOf(recommended)) ?? DEFAULT_VOICES.female;
  }

  /** The default voice when it has it, else its first. */
  static voiceOf(model: SpeechModelInfo): string | undefined
  {
    return model.voices.find((voice) => voice.id === DEFAULT_VOICES.female)?.id ?? model.voices[0]?.id;
  }

  static voiceModelOf(models: readonly SpeechModelInfo[], voiceId: string): SpeechModelInfo | undefined
  {
    return models.find((model) => model.kind === "voice" && model.voices.some((voice) => voice.id === voiceId));
  }

  /**
   * What the chosen recognizer, voice or both still need. The recognizer brings the voice activity detector and the
   * title model every install has.
   */
  static needs(
    models: readonly SpeechModelInfo[],
    { recognizerId, voiceId }: { readonly recognizerId?: string; readonly voiceId?: string },
    runtimes: { readonly recognizer: string; readonly voice: string } = { recognizer: DETECT_RUNTIME, voice: DETECT_RUNTIME },
  ): VoiceSetupNeeds
  {
    const wanted = [
      ...(recognizerId === undefined ? [] : [models.find((model) => model.id === recognizerId), models.find((model) => model.id === VOICE_ACTIVITY_MODEL_ID)]),
      ...(voiceId === undefined ? [] : [VoiceSetupPlan.voiceModelOf(models, voiceId)]),
    ];

    const chosen = wanted.filter((model) => model !== undefined);
    const titles = recognizerId === undefined ? undefined : models.find((model) => model.id === TITLES_MODEL_ID);
    const install = [...chosen, ...(titles === undefined ? [] : [titles])].filter((model) => !model.installed);

    // Where a chosen model runs may need files of its own (Whisper's full-precision files for DirectML).
    const runtimeFiles = chosen.flatMap((model) => {
      const picked = { voice: runtimes.voice, recognizer: runtimes.recognizer }[model.kind as string] ?? DETECT_RUNTIME;
      const runtime = SpeechRuntimeLabels.of(model, picked) ?? SpeechRuntimeLabels.current(model);

      return runtime !== undefined && runtime.downloadMb > 0 ? [{ id: model.id, runtime: runtime.id, megabytes: runtime.downloadMb }] : [];
    });

    return {
      install: install.map((model) => model.id),
      runtimeFiles: runtimeFiles.map(({ id, runtime }) => ({ id, runtime })),
      engines: chosen.filter((model) => model.engineMissing && model.engineSetup).map((model) => model.id),
      megabytes: install.reduce((total, model) => total + model.sizeMb, 0) + runtimeFiles.reduce((total, files) => total + files.megabytes, 0),
      blocked: chosen.length < wanted.length || chosen.some((model) => model.engineMissing && !model.engineSetup),
    };
  }

  private static recommendedFirst(models: readonly SpeechModelInfo[], recommended: string): readonly SpeechModelInfo[]
  {
    return [...models.filter((model) => model.id === recommended), ...models.filter((model) => model.id !== recommended)];
  }
}

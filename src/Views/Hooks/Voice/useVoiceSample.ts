import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { VoiceEffectChoice } from "@/Application/Preferences/Interfaces/VoiceEffectChoice";
import { VoiceEffectPitch } from "@/Application/Preferences/Models/VoiceEffectPitch";
import { SpeechPlayback } from "@/Views/Lib/Audio/SpeechPlayback";
import type { VoicePhase } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** English, the interface's own language. */
const VOICE_SAMPLE = { key: "settings.sample", language: "en" } as const;

const PLAIN: VoiceEffectChoice = { id: "none", strength: 0 };

/** Playing again stops the sample before it. */
export function useVoiceSample(speech: SpeechPort): {
  readonly phase: VoicePhase;
  /** A voice on the GPU loads first. */
  readonly trying: boolean;
  /** 0..1, read every frame. */
  readonly level: () => number;
  /** With the voice effect as the chat would hear it; none when not given. */
  readonly play: (voiceId: string, speed: number, effect?: VoiceEffectChoice) => Promise<void>;
  /** Also on the sample playing now; a lowered or raised voice only from the next sample. */
  readonly tune: (effect: VoiceEffectChoice) => void;
}
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();
  const [playback] = useState(() => new SpeechPlayback());
  const [trying, setTrying] = useState(false);
  const [sounding, setSounding] = useState(false);

  useEffect(() => () => playback.dispose(), [playback]);
  useEffect(() => playback.onIdle(() => setSounding(false)), [playback]);

  const level = useCallback(() => playback.level(), [playback]);

  const play = useCallback(async (voiceId: string, speed: number, effect = PLAIN): Promise<void> => {
    playback.stop();
    playback.setEffect(effect.id, effect.strength);
    setTrying(true);

    try {
      await playback.unlock();

      let joined = false;

      await speech.speak({ voiceId, text: t(VOICE_SAMPLE.key), language: VOICE_SAMPLE.language, speed, pitch: VoiceEffectPitch.of(effect.id, effect.strength) }, (part) => {
        if (part.samples.length > 0) {
          setSounding(true);
          playback.enqueue(part.samples, part.sampleRate, joined);
          joined = true;
        }
      });
    } catch (error) {
      notify(t("settings.voiceFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
    } finally {
      setTrying(false);
    }
  }, [notify, playback, speech, t]);

  let phase: VoicePhase = trying ? "thinking" : "idle";

  if (sounding) {
    phase = "speaking";
  }

  const tune = useCallback((effect: VoiceEffectChoice) => playback.setEffect(effect.id, effect.strength), [playback]);

  return { phase, trying, level, play, tune };
}

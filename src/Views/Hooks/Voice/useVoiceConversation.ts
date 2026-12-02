import { useContext, useEffect, useMemo, useSyncExternalStore } from "react";

import type { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";
import type { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";
import type { VoiceSnapshot } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

export interface VoiceControls
{
  readonly voice: VoiceConversation;
  readonly settings: SpeechSettingsStore;
}

/** The audio is unlocked at the user's first gesture, since a webview keeps sound off until then. */
export function useVoiceConversation(speech: SpeechPort, tap: AgentEventTap, relays: { readonly heardAudio: HeardAudioRelay; readonly notes: ConversationNotes }): VoiceControls
{
  const preferences = useContext(PreferencesContext);
  const settings = useMemo(() => new SpeechSettingsStore(preferences), [preferences]);
  const { heardAudio, notes } = relays;
  const voice = useMemo(() => new VoiceConversation(speech, () => settings.current, heardAudio, notes), [heardAudio, notes, settings, speech]);

  useEffect(() => {
    void settings.load();
  }, [settings]);

  // Loaded ahead of the first sentence, and again when another voice is chosen.
  useEffect(() => {
    let voiceId: string | null = null;

    const prepare = (): void => {
      if (settings.loaded && settings.current.speakingOn && settings.current.voiceId !== voiceId) {
        voiceId = settings.current.voiceId;
        voice.agent.prepare();
      }
    };

    prepare();

    return settings.subscribe(prepare);
  }, [settings, voice]);

  // Also mid-sentence.
  useEffect(() => {
    voice.agent.setVolume(settings.current.volume);
    voice.agent.setEffect(settings.current.effect, settings.current.effectStrength);

    return settings.subscribe(() => {
      voice.agent.setVolume(settings.current.volume);
      voice.agent.setEffect(settings.current.effect, settings.current.effectStrength);
    });
  }, [settings, voice]);

  useEffect(() => voice.attach(tap), [tap, voice]);

  useEffect(() => {
    const unlock = (): void => void voice.agent.unlock();

    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      voice.dispose();
    };
  }, [voice]);

  return useMemo(() => ({ voice, settings }), [settings, voice]);
}

export function useVoiceSnapshot(voice: VoiceConversation): VoiceSnapshot
{
  return useSyncExternalStore((listener) => voice.subscribe(listener), () => voice.snapshot());
}

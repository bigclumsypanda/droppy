import { describe, expect, it, vi } from "vitest";

import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import { SpeechPreferenceReader } from "@/Application/Preferences/Models/SpeechPreferenceReader";
import type { VoiceSnapshot } from "@/Views/Models/Voice/Interfaces/VoiceSnapshot";
import { VoiceSwitches } from "@/Views/Models/Voice/VoiceSwitches";

function switches(snapshot: Partial<VoiceSnapshot> = {})
{
  let current: SpeechPreference = { ...DEFAULT_SPEECH_PREFERENCE };
  const listeners = new Set<() => void>();
  let releaseLoad: () => void = () => undefined;

  const speech = {
    loadRecognizer: vi.fn(() =>
      new Promise<void>((resolve) => {
        releaseLoad = resolve;
      })
    ),
    unloadSpeech: vi.fn(() => Promise.resolve()),
    prepareVoice: vi.fn(() => Promise.resolve()),
  };

  const voice = {
    snapshot: () => ({ phase: "idle", listening: false, ...snapshot }) as VoiceSnapshot,
    toggleListening: vi.fn(() => Promise.resolve()),
    interrupt: vi.fn(),
  };

  const settings = {
    current: () => current,
    update: (patch: Partial<SpeechPreference>) => {
      current = { ...current, ...patch };

      for (const listener of listeners) {
        listener();
      }

      return Promise.resolve();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };

  return { model: new VoiceSwitches({ speech, settings, voice }), speech, voice, settings: () => current, releaseLoad: () => releaseLoad() };
}

describe("VoiceSwitches", () => {
  it("closes the microphone and frees the recognizer when voice input goes off", async () => {
    const { model, speech, voice, settings } = switches({ listening: true });

    await model.toggle("listening");

    expect(voice.toggleListening).toHaveBeenCalled();
    expect(speech.unloadSpeech).toHaveBeenCalledWith("recognizer");
    expect(settings().listeningOn).toBe(false);
    expect(model.state("listening")).toBe("off");
  });

  it("says it is starting while the recognizer loads, and on once it has", async () => {
    const { model, speech, releaseLoad, settings } = switches();

    await model.toggle("listening");
    expect(settings().listeningOn).toBe(false);

    const turning = model.toggle("listening");

    await Promise.resolve();
    await Promise.resolve();

    expect(model.state("listening")).toBe("starting");
    expect(speech.loadRecognizer).toHaveBeenCalledWith(DEFAULT_SPEECH_PREFERENCE.recognizerId, DEFAULT_SPEECH_PREFERENCE.recognitionLanguage);

    releaseLoad();
    await turning;

    expect(model.state("listening")).toBe("on");
  });

  it("stops Droppy speaking and frees the voice when voice output goes off, and loads it again when it comes back", async () => {
    const { model, speech, voice, settings } = switches({ phase: "speaking" });

    await model.toggle("speaking");

    expect(voice.interrupt).toHaveBeenCalled();
    expect(speech.unloadSpeech).toHaveBeenCalledWith("voice");
    expect(settings().speakingOn).toBe(false);

    await model.toggle("speaking");

    expect(speech.prepareVoice).toHaveBeenCalledWith(DEFAULT_SPEECH_PREFERENCE.voiceId);
    expect(model.state("speaking")).toBe("on");
  });
});

describe("SpeechPreferenceReader voice switches", () => {
  it("reads both on for settings from before them, and keeps a switch turned off", () => {
    const { listeningOn: _listening, speakingOn: _speaking, ...older } = DEFAULT_SPEECH_PREFERENCE;

    expect(SpeechPreferenceReader.read(older)).toMatchObject({ listeningOn: true, speakingOn: true });
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, listeningOn: false })).toMatchObject({ listeningOn: false, speakingOn: true });
  });
});

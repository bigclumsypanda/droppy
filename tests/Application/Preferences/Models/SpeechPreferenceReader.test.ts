import { describe, expect, it } from "vitest";

import { DEFAULT_COMPANION_LOOK, DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { PreferenceSerializer } from "@/Application/Preferences/Models/PreferenceSerializer";
import { SpeechPreferenceReader } from "@/Application/Preferences/Models/SpeechPreferenceReader";

describe("SpeechPreferenceReader", () => {
  it("reads today's settings as they are", () => {
    const stored = { ...DEFAULT_SPEECH_PREFERENCE, recognizerId: "whisper-small", recognitionLanguage: "uk", voiceId: "supertonic-3:7", speed: 1.2, volume: 0.4, autoListen: true };

    expect(SpeechPreferenceReader.read(stored)).toEqual(stored);
  });

  it("keeps the voice effect and its strength, and reads an effect it does not offer or a strength out of range as the default", () => {
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, effect: "radio", effectStrength: 0.8 })).toMatchObject({ effect: "radio", effectStrength: 0.8 });

    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, effect: "vocoder", effectStrength: 3 })).toMatchObject({
      effect: "none",
      effectStrength: DEFAULT_SPEECH_PREFERENCE.effectStrength,
    });

    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, effect: undefined, effectStrength: undefined })).toMatchObject({ effect: "none" });
  });

  it("keeps the built-in skills switched off, each name once, and reads anything else as none", () => {
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, skillsOff: ["droppy-guide", "droppy-guide", 7, ""] })).toMatchObject({ skillsOff: ["droppy-guide"] });
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, skillsOff: undefined })).toMatchObject({ skillsOff: [] });
  });

  it("keeps the floating Droppy pinned and its size, and reads a size it does not offer as normal", () => {
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, droppyPinned: true, droppySize: 130 })).toMatchObject({ droppyPinned: true, droppySize: 130 });
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, droppyPinned: "yes", droppySize: 999 })).toMatchObject({ droppyPinned: false, droppySize: 100 });
    // Shown to screen recordings unless switched off.
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, droppyRecorded: undefined })).toMatchObject({ droppyRecorded: true });
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, droppyRecorded: false })).toMatchObject({ droppyRecorded: false });
  });

  it("keeps how Droppy was dressed and reads an unknown part as the default", () => {
    const look = {
      tint: "rainbow",
      shape: "shiba",
      coat: "husky",
      eyes: "shiny",
      sparkle: true,
      cheeks: true,
      head: "tophat",
      face: "pixel",
      outfit: "chain",
      energy: 0.8,
    };

    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, look })?.look).toEqual(look);

    expect(
      SpeechPreferenceReader.read({
        ...DEFAULT_SPEECH_PREFERENCE,
        look: { tint: "plaid", head: "helmet", coat: "zebra", face: "mask", outfit: "suit", shape: "pyramid", eyes: 3, energy: "very" },
      })?.look,
    ).toEqual(DEFAULT_COMPANION_LOOK);

    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, look: { ...look, energy: 7 } })?.look.energy).toBe(1);
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, look: { ...look, energy: -2 } })?.look.energy).toBe(0);
  });

  it("reads a look kept while a hat and a hairstyle were worn together as one thing on the head, the hat first", () => {
    const kept = { tint: "rain", shape: "tall", eyes: "dots", sparkle: false, cheeks: false, hat: "flower", hair: "none", face: "shades", moustache: "brush", outfit: "headphones", energy: 0.5 };
    const read = (look: object) => SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, look })?.look;

    expect(read(kept)).toEqual({ ...DEFAULT_COMPANION_LOOK, tint: "rain", shape: "tall", head: "flower", face: "shades", outfit: "headphones" });
    expect(read({ ...kept, hat: "beanie", hair: "ponytail" })?.head).toBe("beanie");
    expect(read({ ...kept, hat: "none", hair: "ponytail" })?.head).toBe("ponytail");
    expect(read({ ...kept, hat: "none", hair: "none" })?.head).toBe("none");
  });

  it("detects the language when none is stored and gives the default voice when none is chosen", () => {
    const stored = { recognizerId: "whisper-turbo", speed: 1, autoListen: false, sendAudioToModel: true };

    expect(SpeechPreferenceReader.read(stored)).toEqual({ ...DEFAULT_SPEECH_PREFERENCE, sendAudioToModel: true });
  });

  it("refuses settings it cannot trust", () => {
    expect(SpeechPreferenceReader.read(null)).toBeNull();
    expect(SpeechPreferenceReader.read([])).toBeNull();
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, speed: 9 })).toBeNull();
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, volume: 2 })).toBeNull();
    expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, autoListen: "yes" })).toBeNull();
  });

  it("is how stored preferences reach the app, keeping the pace, the volume and the language", () => {
    const blob = JSON.stringify({
      version: 1,
      speech: {
        recognizerId: DEFAULT_SPEECH_PREFERENCE.recognizerId,
        recognitionLanguage: "ru",
        voiceId: DEFAULT_SPEECH_PREFERENCE.voiceId,
        speed: 0.9,
        volume: 0.5,
        autoListen: false,
        sendAudioToModel: false,
      },
    });

    expect(PreferenceSerializer.decode(blob)?.speech).toEqual({ ...DEFAULT_SPEECH_PREFERENCE, recognitionLanguage: "ru", speed: 0.9, volume: 0.5 });
  });
});

describe("SpeechPreferenceReader opacity", () => {
  it("reads Droppy's and its bubble's opacity within their range, and the defaults otherwise", () => {
    const read = (patch: Record<string, unknown>) => SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, ...patch });

    expect(read({ opacity: 0.6, bubbleOpacity: 0.5 })).toMatchObject({ opacity: 0.6, bubbleOpacity: 0.5 });
    expect(read({ opacity: 0.01, bubbleOpacity: "x" })).toMatchObject({ opacity: 1, bubbleOpacity: 0.8 });
    expect(read({ opacity: undefined, bubbleOpacity: undefined })).toMatchObject({ opacity: 1, bubbleOpacity: 0.8 });
  });
});

describe("SpeechPreferenceReader listening timeout", () => {
  it("keeps a timeout the page offers and reads anything else as five minutes", () => {
    const read = (listenTimeoutMinutes: unknown) => SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, listenTimeoutMinutes })?.listenTimeoutMinutes;

    expect(read(0)).toBe(0);
    expect(read(15)).toBe(15);
    expect(read(7)).toBe(5);
    expect(read("never")).toBe(5);
    expect(read(undefined)).toBe(5);
  });
});

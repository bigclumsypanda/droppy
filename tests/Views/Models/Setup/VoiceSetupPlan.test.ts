import { describe, expect, it } from "vitest";

import { DEFAULT_RECOGNIZER_ID, DEFAULT_VOICES } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import { VoiceSetupPlan } from "@/Views/Models/Setup/VoiceSetupPlan";

function model(id: string, kind: SpeechModelInfo["kind"], overrides: Partial<SpeechModelInfo> = {}): SpeechModelInfo
{
  return {
    id,
    kind,
    title: `${id} (a note)`,
    languages: ["en"],
    sizeMb: 100,
    installed: false,
    languageChoice: false,
    engineMissing: false,
    engineSetup: false,
    gpu: false,
    runtimes: [],
    runtime: "cpu",
    paced: true,
    voices: [],
    ...overrides,
  };
}

const OTHER_RECOGNIZER = DEFAULT_RECOGNIZER_ID === "whisper-turbo" ? "parakeet-v3" : "whisper-turbo";

const CATALOG: readonly SpeechModelInfo[] = [
  model("whisper-small", "recognizer", { sizeMb: 639 }),
  model(OTHER_RECOGNIZER, "recognizer", { sizeMb: 487 }),
  model(DEFAULT_RECOGNIZER_ID, "recognizer", { sizeMb: 564 }),
  model("whisper-turbo-gpu", "recognizer", { gpu: true, engineMissing: true }),
  model("silero-vad", "voiceActivity", { sizeMb: 2 }),
  model("omnivoice", "voice", { gpu: true, engineMissing: true, engineSetup: true, sizeMb: 3120, voices: [{ id: "omnivoice:0", name: "Grace", gender: "female" }] }),
  model("supertonic-3", "voice", {
    sizeMb: 129,
    voices: [{ id: "supertonic-3:6", name: "James", gender: "male" }, { id: DEFAULT_VOICES.female, name: "Ava", gender: "female" }],
  }),
];

describe("VoiceSetupPlan", () => {
  it("offers the recommended recognizer first and the GPU's apart", () => {
    const { cpu, gpu } = VoiceSetupPlan.recognizers(CATALOG);

    expect(cpu.map((entry) => entry.id)).toEqual([DEFAULT_RECOGNIZER_ID, "whisper-small", OTHER_RECOGNIZER]);
    expect(gpu.map((entry) => entry.id)).toEqual(["whisper-turbo-gpu"]);
    expect(VoiceSetupPlan.voiceModels(CATALOG).map((entry) => entry.id)).toEqual(["supertonic-3", "omnivoice"]);
  });

  it("starts from the recommended pair unless the user's own is installed", () => {
    expect(VoiceSetupPlan.firstRecognizer(CATALOG, "whisper-small")).toBe(DEFAULT_RECOGNIZER_ID);
    expect(VoiceSetupPlan.firstVoice(CATALOG, "omnivoice:0")).toBe(DEFAULT_VOICES.female);

    const installed = CATALOG.map((entry) => (entry.id === "whisper-small" || entry.id === "omnivoice" ? { ...entry, installed: true } : entry));

    expect(VoiceSetupPlan.firstRecognizer(installed, "whisper-small")).toBe("whisper-small");
    expect(VoiceSetupPlan.firstVoice(installed, "omnivoice:0")).toBe("omnivoice:0");
  });

  it("installs the voice activity detector with the recognizer and counts the download", () => {
    expect(VoiceSetupPlan.needs(CATALOG, { recognizerId: DEFAULT_RECOGNIZER_ID, voiceId: DEFAULT_VOICES.female })).toEqual({
      install: [DEFAULT_RECOGNIZER_ID, "silero-vad", "supertonic-3"],
      runtimeFiles: [],
      engines: [],
      megabytes: 564 + 2 + 129,
      blocked: false,
    });
  });

  it("installs the title model with the pair while it is missing", () => {
    const catalog = [...CATALOG.map((entry) => ({ ...entry, installed: true })), model("qwen3-titles", "titles", { sizeMb: 496 })];

    expect(VoiceSetupPlan.needs(catalog, { recognizerId: DEFAULT_RECOGNIZER_ID, voiceId: DEFAULT_VOICES.female })).toEqual({
      install: ["qwen3-titles"],
      runtimeFiles: [],
      engines: [],
      megabytes: 496,
      blocked: false,
    });
  });

  it("downloads what a chosen model still needs where it runs, after the model itself", () => {
    const onCard = {
      id: "directml:1002-744c",
      backend: "directMl",
      device: "AMD Radeon RX 7800 XT",
      vendor: "amd",
      integrated: false,
      api: "DirectML",
      memoryMb: 890,
      videoMemoryMb: 3650,
      downloadMb: 3088,
      ready: true,
    } as const;

    const catalog = CATALOG.map((entry) => (entry.id === DEFAULT_RECOGNIZER_ID ? { ...entry, installed: true, runtimes: [onCard], runtime: onCard.id } : { ...entry, installed: true }));

    expect(VoiceSetupPlan.needs(catalog, { recognizerId: DEFAULT_RECOGNIZER_ID, voiceId: DEFAULT_VOICES.female })).toEqual({
      install: [],
      runtimeFiles: [{ id: DEFAULT_RECOGNIZER_ID, runtime: onCard.id }],
      engines: [],
      megabytes: 3088,
      blocked: false,
    });
  });

  it("sets an engine up first where it can, and is blocked where it cannot", () => {
    expect(VoiceSetupPlan.needs(CATALOG, { recognizerId: DEFAULT_RECOGNIZER_ID, voiceId: "omnivoice:0" }).engines).toEqual(["omnivoice"]);
    expect(VoiceSetupPlan.needs(CATALOG, { recognizerId: "whisper-turbo-gpu", voiceId: DEFAULT_VOICES.female }).blocked).toBe(true);
    expect(VoiceSetupPlan.needs(CATALOG, { recognizerId: "no-such-recognizer", voiceId: DEFAULT_VOICES.female }).blocked).toBe(true);
  });

  it("asks for one part at a time: the recognizer with the detector and the title model, or the voice alone", () => {
    const catalog = [...CATALOG, model("qwen3-titles", "titles", { sizeMb: 496 })];

    expect(VoiceSetupPlan.needs(catalog, { recognizerId: DEFAULT_RECOGNIZER_ID }).install).toEqual([DEFAULT_RECOGNIZER_ID, "silero-vad", "qwen3-titles"]);
    expect(VoiceSetupPlan.needs(catalog, { voiceId: DEFAULT_VOICES.female })).toEqual({ install: ["supertonic-3"], runtimeFiles: [], engines: [], megabytes: 129, blocked: false });
    expect(VoiceSetupPlan.needs(catalog, { voiceId: "no-such-voice" }).blocked).toBe(true);
  });

  it("chooses a voice model by its default voice, else its first", () => {
    const [supertonic, omni] = VoiceSetupPlan.voiceModels(CATALOG);

    expect(omni === undefined ? null : VoiceSetupPlan.voiceOf(omni)).toBe("omnivoice:0");
    expect(supertonic === undefined ? null : VoiceSetupPlan.voiceOf(supertonic)).toBe(DEFAULT_VOICES.female);
  });
});

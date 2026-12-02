import { describe, expect, it } from "vitest";

import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimeInfo } from "@/Application/Speech/Interfaces/SpeechRuntimeInfo";
import { SpeechRuntimeLabels } from "@/Views/Models/Voice/SpeechRuntimeLabels";

function place(id: string, overrides: Partial<SpeechRuntimeInfo> = {}): SpeechRuntimeInfo
{
  return {
    id,
    backend: id === "cpu" ? "cpu" : "directMl",
    device: id,
    vendor: id === "cpu" ? null : "amd",
    integrated: false,
    api: id === "cpu" ? null : "DirectML",
    memoryMb: 400,
    videoMemoryMb: id === "cpu" ? 0 : 900,
    downloadMb: 0,
    ready: true,
    ...overrides,
  };
}

function model(runtimes: readonly SpeechRuntimeInfo[], runtime: string | null): SpeechModelInfo
{
  return {
    id: "runtime-labels-parakeet",
    kind: "recognizer",
    title: "Parakeet",
    languages: ["en"],
    sizeMb: 487,
    installed: true,
    languageChoice: false,
    engineMissing: false,
    engineSetup: false,
    gpu: false,
    runtimes,
    runtime,
    paced: false,
    voices: [],
  };
}

const PARAKEET = model([place("cpu"), place("directml:1002-744c")], "directml:1002-744c");
const EAR = model([place("cuda:10de-2702", { backend: "cuda", api: "CUDA" })], "cuda:10de-2702");

describe("SpeechRuntimeLabels", () => {
  it("shows the user's choice where the model runs there, and where the choice comes to elsewhere", () => {
    expect(SpeechRuntimeLabels.shown(PARAKEET, "auto")).toBe("auto");
    expect(SpeechRuntimeLabels.shown(PARAKEET, "cpu")).toBe("cpu");
    // A card chosen through DirectML is the same card through CUDA for the GPU ear.
    expect(SpeechRuntimeLabels.shown(EAR, "directml:10de-2702")).toBe("cuda:10de-2702");
  });

  it("tells what the automatic choice or a picked place takes", () => {
    expect(SpeechRuntimeLabels.of(PARAKEET, "auto")?.videoMemoryMb).toBe(900);
    expect(SpeechRuntimeLabels.of(PARAKEET, "cpu")?.videoMemoryMb).toBe(0);
    expect(SpeechRuntimeLabels.of(PARAKEET, "metal:apple")).toBeUndefined();
  });
});

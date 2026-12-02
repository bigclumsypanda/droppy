import { describe, expect, it } from "vitest";

import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";

describe("SpeechModelLabels", () => {
  it("splits a title into the model's name and its note", () => {
    expect(SpeechModelLabels.name("Whisper small (lighter, less accurate)")).toBe("Whisper small");
    expect(SpeechModelLabels.note("Whisper small (lighter, less accurate)")).toBe("lighter, less accurate");
    expect(SpeechModelLabels.note("Parakeet TDT 0.6B v3 (not Whisper: 25 European languages, the quickest)")).toBe("not Whisper: 25 European languages, the quickest");
    expect(SpeechModelLabels.note("Silero VAD")).toBeNull();
    expect(SpeechModelLabels.name("Silero VAD")).toBe("Silero VAD");
  });

  it("leaves the recommendation out of a note for a badge to say", () => {
    expect(SpeechModelLabels.unrecommended("recommended: accurate and quick")).toBe("accurate and quick");
    expect(SpeechModelLabels.unrecommended("recommended on a Mac: 25 European languages")).toBe("25 European languages");
    expect(SpeechModelLabels.unrecommended("lighter, less accurate")).toBe("lighter, less accurate");
  });

  it("tells a big model's size in gigabytes", () => {
    expect(SpeechModelLabels.size(564)).toEqual({ unit: "sizeMb", size: "564" });
    expect(SpeechModelLabels.size(3120)).toEqual({ unit: "sizeGb", size: "3.0" });
  });

  it("shows how far an install came", () => {
    expect(SpeechModelLabels.installPercent({ id: "a", received: 50, total: 200, unpacking: false })).toBe(25);
    expect(SpeechModelLabels.installPercent({ id: "a", received: 50, total: null, unpacking: false })).toBe(30);
    expect(SpeechModelLabels.installPercent({ id: "a", received: 0, total: null, unpacking: true })).toBe(100);
  });
});

import { describe, expect, it } from "vitest";

import { VoiceQuiet } from "@/Views/Models/Voice/VoiceQuiet";

describe("VoiceQuiet", () => {
  it("is quiet from the end of the last sentence shown, not before", () => {
    const quiet = new VoiceQuiet();

    expect(quiet.since(1_000, false)).toBe(Number.NEGATIVE_INFINITY);

    quiet.shown("a", 4_000);
    quiet.shown("b", 6_000);

    expect(quiet.since(5_000, false)).toBe(5_000);
    expect(quiet.since(9_000, false)).toBe(6_000);
  });

  it("is never quiet while sound plays or is on its way", () => {
    const quiet = new VoiceQuiet();

    expect(quiet.since(2_000, true)).toBe(2_000);
    expect(quiet.since(7_000, false)).toBe(2_000);
  });

  it("ends what was still to come at a cut", () => {
    const quiet = new VoiceQuiet();

    quiet.shown("long", 20_000);
    quiet.cut(3_000);

    expect(quiet.since(10_000, false)).toBe(3_000);
  });

  it("takes a sentence timed again at its new length", () => {
    const quiet = new VoiceQuiet();

    quiet.shown("a", 9_000);
    quiet.shown("a", 7_000);

    expect(quiet.since(12_000, false)).toBe(7_000);
  });
});

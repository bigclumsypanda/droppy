import { describe, expect, it } from "vitest";

import { SPEECH_PAUSES } from "@/Views/Models/Voice/Config/SpeechPauseConfig";
import { SpeechPauses } from "@/Views/Models/Voice/SpeechPauses";

describe("SpeechPauses", () => {
  it("starts a turn at once, pauses briefly inside a phrase and longer between phrases", () => {
    const pauses = new SpeechPauses(() => 0.5);

    expect(pauses.before("a", "Opening the menu.")).toBe(0);

    const inside = pauses.before("a", "Then the file.");

    expect(inside).toBeCloseTo(SPEECH_PAUSES.sentence.stop);

    const between = pauses.before("b", "Done.");

    expect(between).toBeGreaterThanOrEqual(SPEECH_PAUSES.phraseMin);
    expect(between).toBeLessThanOrEqual(SPEECH_PAUSES.phraseMax);
    expect(between).toBeGreaterThan(inside);
  });

  it("pauses longer after a long phrase or a question, and stays within its range whatever chance says", () => {
    const short = new SpeechPauses(() => 0);
    short.before("a", "Okay.");
    const afterShort = short.before("b", "Next.");

    const long = new SpeechPauses(() => 0);
    long.before("a", "x".repeat(SPEECH_PAUSES.longPhraseChars));
    const afterLong = long.before("b", "Next.");

    const asked = new SpeechPauses(() => 0);
    asked.before("a", "Okay?");
    const afterQuestion = asked.before("b", "Next.");

    expect(afterLong).toBeGreaterThan(afterShort);
    expect(afterQuestion).toBeGreaterThan(afterShort);

    for (const chance of [0, 0.999]) {
      const pauses = new SpeechPauses(() => chance);
      pauses.before("a", `${"y".repeat(400)}...`);

      const pause = pauses.before("b", "Next.");

      expect(pause).toBeGreaterThanOrEqual(SPEECH_PAUSES.phraseMin);
      expect(pause).toBeLessThanOrEqual(SPEECH_PAUSES.phraseMax);
    }
  });

  it("varies from one pause to the next, and a new turn starts at once again", () => {
    const values = [0.1, 0.9];
    let call = 0;
    const pauses = new SpeechPauses(() => values[call++ % values.length]!);

    pauses.before("a", "One.");
    const first = pauses.before("b", "Two.");
    const second = pauses.before("c", "Three.");

    expect(first).not.toBeCloseTo(second);

    pauses.reset();

    expect(pauses.before("d", "Again.")).toBe(0);
  });
});

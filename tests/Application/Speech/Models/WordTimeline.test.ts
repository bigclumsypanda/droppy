import { describe, expect, it } from "vitest";

import { WordTimeline } from "@/Application/Speech/Models/WordTimeline";

describe("WordTimeline", () => {
  it("spreads a sentence's words over its audio, a longer word and a pause taking longer", () => {
    const words = WordTimeline.of("Sure, I'll explain.", 2);

    expect(words.map((word) => word.text)).toEqual(["Sure,", "I'll", "explain."]);
    expect(words[0]?.start).toBeCloseTo(0.08, 5);
    expect(words.every((word, index) => index === 0 || word.start > (words[index - 1]?.start ?? 0))).toBe(true);
    expect(words.at(-1)?.start).toBeLessThan(2);
  });

  it("moves only the words still to come when a sentence turns out longer than guessed", () => {
    const guessed = [{ text: "one", start: 0.1 }, { text: "two", start: 0.8 }, { text: "three", start: 1.4 }, { text: "four", start: 1.8 }];
    const settled = WordTimeline.settle(guessed, { from: 2, to: 5, elapsed: 1 });

    // One second in, the first two words were shown: they stay; the others spread over the four seconds left.
    expect(settled.slice(0, 2)).toEqual(guessed.slice(0, 2));
    expect(settled[2]?.start).toBeCloseTo(1 + 4 * 0.4, 5);
    expect(settled[3]?.start).toBeCloseTo(1 + 4 * 0.8, 5);
  });

  it("brings the words still to come forward when a sentence turns out shorter, and at once when it is over", () => {
    const guessed = [{ text: "one", start: 0.1 }, { text: "two", start: 2 }, { text: "three", start: 3 }];

    expect(WordTimeline.settle(guessed, { from: 4, to: 2, elapsed: 1 }).map((word) => word.start)).toEqual([0.1, 1 + 1 / 3, 1 + 2 / 3]);
    expect(WordTimeline.settle(guessed, { from: 4, to: 2, elapsed: 2.5 }).map((word) => word.start)).toEqual([0.1, 2, 2.5]);
  });
});

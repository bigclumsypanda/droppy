import { describe, expect, it } from "vitest";

import { WordTimeline } from "@/Application/Speech/Models/WordTimeline";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";
import { SaidSections } from "@/Views/Models/Voice/SaidSections";

const lines = [
  { key: "say-1", text: "Hi.", spoken: "Hi.", emotion: "neutral" as const, at: null },
  {
    key: "say-2",
    text: "Here is a much longer line that Droppy said about the drawing on the screen.",
    spoken: "Here is a much longer line that Droppy said about the drawing on the screen.",
    emotion: "neutral" as const,
    at: null,
  },
];

function sentence(source: string, startsAt: number): SpokenSentence
{
  return { id: `${source}-${startsAt}`, source, emotion: "neutral", text: "Words.", startsAt, duration: 1, words: WordTimeline.of("Words.", 1) };
}

describe("SaidSections", () => {
  it("picks the section chosen while it is on the screen, else the latest", () => {
    expect(SaidSections.picked(lines, "say-1")?.key).toBe("say-1");
    expect(SaidSections.picked(lines, "gone")?.key).toBe("say-2");
    expect(SaidSections.picked(lines, null)?.key).toBe("say-2");
    expect(SaidSections.picked([], null)).toBeNull();
  });

  it("makes a section as wide as its words, never a sliver", () => {
    expect(SaidSections.weight(lines[1]!)).toBeGreaterThan(SaidSections.weight(lines[0]!));
    expect(SaidSections.weight(lines[0]!)).toBeGreaterThan(lines[0]!.text.length);
  });

  it("tells the section sounding by its say call, and a replay by the section replayed", () => {
    expect(SaidSections.sounding(lines, { sentences: [sentence("say-1", 0), sentence("say-2", 2)], now: 2.5, replayed: null })).toBe("say-2");
    expect(SaidSections.sounding(lines, { sentences: [sentence("replay", 0)], now: 0.5, replayed: "say-1" })).toBe("say-1");
    expect(SaidSections.sounding(lines, { sentences: [sentence("text", 0)], now: 0.5, replayed: null })).toBeNull();
    expect(SaidSections.sounding(lines, { sentences: [sentence("say-1", 5)], now: 1, replayed: null })).toBeNull();
  });

  it("tells the line of one say sounding, each line being a section of its own", () => {
    const sayLines = [{ key: "say-3#0", text: "A keepsake.", spoken: "A keepsake.", emotion: "neutral" as const, at: null }, {
      key: "say-3#1",
      text: "Shall I save it?",
      spoken: "Shall I save it?",
      emotion: "neutral" as const,
      at: null,
    }];

    const of = (line: string, startsAt: number): SpokenSentence => ({ ...sentence("say-3", startsAt), line });

    expect(SaidSections.sounding(sayLines, { sentences: [of("say-3#0", 0), of("say-3#1", 2)], now: 2.5, replayed: null })).toBe("say-3#1");
    // A sentence that does not name its line counts for its call's first.
    expect(SaidSections.sounding(sayLines, { sentences: [sentence("say-3", 0)], now: 0.5, replayed: null })).toBe("say-3#0");
    expect(SaidSections.callOf("say-3#1")).toBe("say-3");
  });

  it("gives the gaps between sections to the nearest one, so the pointer never points at nothing", () => {
    const spans = [{ key: "a", left: 0, right: 100 }, { key: "b", left: 104, right: 200 }];

    expect(SaidSections.nearest(spans, 50)).toBe("a");
    expect(SaidSections.nearest(spans, 101)).toBe("a");
    expect(SaidSections.nearest(spans, 103)).toBe("b");
    expect(SaidSections.nearest(spans, 260)).toBe("b");
    expect(SaidSections.nearest([], 10)).toBeNull();
  });
});

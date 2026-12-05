import { describe, expect, it } from "vitest";

import { SectionWaveform } from "@/Views/Models/Voice/SectionWaveform";

describe("SectionWaveform", () => {
  const short = { key: "wave-short", text: "Eleven.", spoken: "Eleven.", emotion: "neutral" as const, at: null };

  const long = {
    key: "wave-long",
    text: "A long line Droppy said about the picture on the screen, and then some more words after it.",
    spoken: "A long line Droppy said about the picture on the screen, and then some more words after it.",
    emotion: "neutral" as const,
    at: null,
  };

  it("keeps a section's shape through every redraw, and gives another section another", () => {
    expect(SectionWaveform.of(short)).toEqual(SectionWaveform.of({ ...short }));
    expect(SectionWaveform.of({ ...short, key: "wave-other" })).not.toEqual(SectionWaveform.of(short));
  });

  it("draws as many bars as the section is wide, each between a floor and full height", () => {
    const bars = SectionWaveform.of(long);

    expect(bars.length).toBeGreaterThan(SectionWaveform.of(short).length);
    expect(bars.every((height) => height > 0.1 && height <= 1)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";

import { LOUDNESS } from "@/Views/Lib/Audio/Config/LoudnessConfig";
import { LoudnessLeveler } from "@/Views/Lib/Audio/LoudnessLeveler";

const RATE = 24_000;

function sentence(loudness: number, seconds = 1): Float32Array
{
  // A tone at `loudness` RMS with a pause in its middle, as speech has.
  return Float32Array.from({ length: RATE * seconds }, (_, index) => (Math.abs(index / RATE - seconds / 2) < 0.1 ? 0 : Math.sin(index / 7) * loudness * Math.SQRT2));
}

const rms = (samples: Float32Array): number => Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);

describe("LoudnessLeveler", () => {
  it("brings a quiet and a loud sentence closer to one loudness, pauses aside", () => {
    const leveler = new LoudnessLeveler();
    const quiet = leveler.level(sentence(0.05), RATE);
    const loud = leveler.level(sentence(0.2), RATE);

    expect(rms(loud) / rms(quiet)).toBeLessThan(0.2 / 0.05);
    expect(rms(loud) / rms(quiet)).toBeGreaterThan(1);
    expect(LoudnessLeveler.gainFor(sentence(LOUDNESS.target), RATE)).toBeCloseTo(1, 1);
  });

  it("keeps the gain of a sentence's first part for its later parts, and never clips", () => {
    const leveler = new LoudnessLeveler();
    const first = leveler.level(sentence(0.05), RATE);
    const later = leveler.level(Float32Array.from({ length: 100 }, () => 0.8), RATE, true);

    expect(first.length).toBe(RATE);
    expect(later.every((sample) => sample < 1 && sample > 0.8)).toBe(true);
  });

  it("leaves silence alone", () => {
    const silence = new Float32Array(RATE);

    expect(new LoudnessLeveler().level(silence, RATE)).toBe(silence);
  });
});

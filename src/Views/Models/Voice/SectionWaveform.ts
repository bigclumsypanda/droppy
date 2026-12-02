import { SECTION_WAVE } from "./Config/WhiteboardConfig";
import type { SaidLine } from "./Interfaces/SaidLine";
import { SaidSections } from "./SaidSections";

/**
 * Not the sound, only its look: bars seeded by the section's `say` id, so a section keeps its shape through every
 * redraw.
 */
export class SectionWaveform
{
  /** 0..1, left to right. */
  static of(line: SaidLine): readonly number[]
  {
    const count = Math.min(SECTION_WAVE.maxBars, Math.max(SECTION_WAVE.minBars, Math.round(SaidSections.weight(line) * SECTION_WAVE.barsPerWeight)));
    const random = SectionWaveform.seeded(line.key);
    const noise = Array.from({ length: count }, () => random());

    return noise.map((value, index) => {
      // Each bar leans on its neighbours, so the line rises and falls as a voice does instead of flickering.
      const smooth = (value * 2 + (noise[index - 1] ?? value) + (noise[index + 1] ?? value)) / 4;
      const swell = Math.sin(Math.PI * (index + 0.5) / count);

      return Math.min(1, 0.18 + smooth * (0.45 + 0.55 * swell));
    });
  }

  /** FNV-1a over the id, then mulberry32. */
  private static seeded(seed: string): () => number
  {
    let state = 2166136261;

    for (const char of seed) {
      state = Math.imul(state ^ char.charCodeAt(0), 16777619);
    }

    return () => {
      state = (state + 0x6d2b79f5) | 0;

      let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }
}

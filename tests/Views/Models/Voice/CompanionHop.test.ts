import { describe, expect, it } from "vitest";

import { CompanionHop } from "@/Views/Models/Voice/CompanionHop";
import { COMPANION_HOP } from "@/Views/Models/Voice/Config/CompanionHopConfig";
import type { CompanionHopFrame } from "@/Views/Models/Voice/Interfaces/CompanionHopFrame";

const FRAME = 1 / 60;

function run(hop: CompanionHop, seconds: number, energy: number, random: () => number): CompanionHopFrame[]
{
  const frames: CompanionHopFrame[] = [];

  for (let elapsed = 0; elapsed < seconds; elapsed += FRAME) {
    frames.push(hop.step(FRAME, energy, random));
  }

  return frames;
}

describe("CompanionHop", () => {
  it("never hops, and asks for no chance, with no energy", () => {
    const frames = run(new CompanionHop(), 30, 0, () => {
      throw new Error("chance was asked for");
    });

    expect(frames.every((frame) => frame.lift === 0 && frame.stretch === 0)).toBe(true);
  });

  it("crouches, leaves the floor, lands and comes to rest", () => {
    // Chance 0.99: the longest wait and no second hop.
    const frames = run(new CompanionHop(), COMPANION_HOP.every[1] + COMPANION_HOP.lasts + 0.5, 1, () => 0.99);
    const first = frames.findIndex((frame) => frame.stretch !== 0);
    const highest = Math.max(...frames.map((frame) => frame.lift));

    expect(first * FRAME).toBeGreaterThan(COMPANION_HOP.every[1] - 0.2);
    expect(frames[first]?.stretch).toBeLessThan(0);
    expect(frames[first]?.lift).toBeLessThan(0);
    expect(highest).toBeGreaterThan(COMPANION_HOP.height);
    expect(highest).toBeLessThanOrEqual(COMPANION_HOP.height + COMPANION_HOP.heightGain + COMPANION_HOP.squash);
    expect(frames.at(-1)).toEqual({ lift: 0, stretch: 0 });
  });

  it("hops sooner the livelier it is, and finishes a hop when the rest ends", () => {
    const firstHop = (energy: number): number => run(new CompanionHop(), 40, energy, () => 0.5).findIndex((frame) => frame.stretch !== 0);

    expect(firstHop(1)).toBeLessThan(firstHop(0.25));

    const hop = new CompanionHop();
    const resting = run(hop, 40, 1, () => 0.5);
    const start = resting.findIndex((frame) => frame.stretch !== 0);
    const interrupted = new CompanionHop();

    run(interrupted, (start + 10) * FRAME, 1, () => 0.5);

    const after = run(interrupted, 2, 0, () => 0.5);

    expect(after[0]?.stretch).not.toBe(0);
    expect(after.at(-1)).toEqual({ lift: 0, stretch: 0 });
    expect(after.slice(Math.ceil(COMPANION_HOP.lasts / FRAME)).every((frame) => frame.stretch === 0)).toBe(true);
  });
});

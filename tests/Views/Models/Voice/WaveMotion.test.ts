import { describe, expect, it } from "vitest";

import { WaveMotion } from "@/Views/Models/Voice/WaveMotion";

function run(motion: WaveMotion, seconds: number, input: { readonly active: boolean; readonly level?: number; readonly agent?: boolean; readonly pointer?: number | null })
{
  const frames = [];

  for (let frame = 0; frame < Math.round(seconds * 60); frame += 1) {
    frames.push(motion.step(1 / 60, { active: input.active, level: input.level ?? 0, agent: input.agent ?? false, pointer: input.pointer ?? null }));
  }

  return frames;
}

describe("WaveMotion", () => {
  it("pours the water in with one slosh over its level, then lets it rest there", () => {
    const motion = new WaveMotion({ still: false });
    const rising = run(motion, 1.5, { active: true });
    const peak = Math.max(...rising.map((frame) => frame.presence));

    expect(rising[5]!.presence).toBeGreaterThan(0);
    expect(rising[5]!.presence).toBeLessThan(0.3);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.25);
    expect(rising.at(-1)!.presence).toBeCloseTo(1, 1);
    expect(motion.flowing).toBe(true);
  });

  it("drains from wherever it is, never under the bottom, until the frames may stop", () => {
    const motion = new WaveMotion({ still: false });

    run(motion, 0.2, { active: true });

    const draining = run(motion, 2.5, { active: false });

    expect(Math.min(...draining.map((frame) => frame.presence))).toBeGreaterThanOrEqual(0);
    expect(draining.at(-1)!.presence).toBeLessThan(0.01);
    expect(motion.flowing).toBe(false);
  });

  it("takes up a louder voice at once, lets it go slowly, and flows to the color of whose voice it is", () => {
    const motion = new WaveMotion({ still: false });

    run(motion, 1, { active: true });

    const loud = run(motion, 0.15, { active: true, level: 1, agent: true });
    const quiet = run(motion, 0.15, { active: true, level: 0, agent: true });

    expect(loud.at(-1)!.level).toBeGreaterThan(0.9);
    expect(quiet.at(-1)!.level).toBeGreaterThan(0.3);
    expect(loud.at(-1)!.tone).toBeGreaterThan(0.3);
    expect(run(motion, 1.5, { active: true, agent: true }).at(-1)!.tone).toBeGreaterThan(0.95);
  });

  it("with reduced motion is simply there or not", () => {
    const motion = new WaveMotion({ still: true });

    expect(motion.step(1 / 60, { active: true, level: 1, agent: false, pointer: 0.3 })).toMatchObject({ presence: 1, speed: 0, level: 0, time: 0, reach: 0 });
    expect(motion.step(1 / 60, { active: false, level: 0, agent: false, pointer: null }).presence).toBe(0);
  });

  it("rises to the pointer where it comes in, follows it, and settles when it leaves", () => {
    const motion = new WaveMotion({ still: false });

    run(motion, 1.5, { active: true });

    const coming = run(motion, 0.5, { active: true, pointer: 0.8 });

    expect(coming[0]!.reachAt).toBeCloseTo(0.8, 5);
    expect(coming.at(-1)!.reach).toBeGreaterThan(0.9);

    const moved = run(motion, 0.5, { active: true, pointer: 0.2 });

    expect(moved[2]!.reachAt).toBeLessThan(0.8);
    expect(moved[2]!.reachAt).toBeGreaterThan(0.4);
    expect(moved.at(-1)!.reachAt).toBeCloseTo(0.2, 1);
    expect(run(motion, 1, { active: true, pointer: null }).at(-1)!.reach).toBeLessThan(0.01);
  });
});

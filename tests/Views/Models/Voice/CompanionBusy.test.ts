import { describe, expect, it } from "vitest";

import { CompanionBusy } from "@/Views/Models/Voice/CompanionBusy";
import { CompanionMotion } from "@/Views/Models/Voice/CompanionMotion";

describe("CompanionBusy", () => {
  it("bustles while busy, glances up at the user now and then, and settles when the work ends", () => {
    const busy = new CompanionBusy();
    const frames = Array.from({ length: 300 }, () => busy.step(1 / 30, true, () => 0));

    expect(frames.some((frame) => frame.lift > 0.01)).toBe(true);
    expect(frames.some((frame) => !frame.watching)).toBe(true);
    expect(frames.at(-1)?.pitch).toBeLessThan(0);

    const after = Array.from({ length: 300 }, () => busy.step(1 / 30, false, () => 0)).at(-1);

    expect(after).toEqual({ lift: 0, roll: 0, pitch: 0, watching: false });
  });

  it("watches the pointer while busy even as it speaks, which it does not otherwise", () => {
    const input = { phase: "speaking", emotion: "neutral", level: 0, pointer: { x: 1, y: 0 } } as const;

    const turned = (busy: boolean): number => {
      const motion = new CompanionMotion({ random: () => 0.5 });
      let yaw = 0;

      for (let index = 0; index < 60; index += 1) {
        yaw = motion.step(1 / 30, { ...input, busy }).yaw;
      }

      return yaw;
    };

    expect(turned(true)).toBeGreaterThan(0.2);
    expect(Math.abs(turned(false))).toBeLessThan(0.05);
  });
});

import { describe, expect, it } from "vitest";

import { CompanionPacer } from "@/Views/Models/Voice/CompanionPacer";
import { COMPANION_PACE } from "@/Views/Models/Voice/Config/CompanionPaceConfig";
import type { CompanionPaceKind } from "@/Views/Models/Voice/Types/CompanionPaceKind";

/** How many frames are drawn in `seconds` of a screen offering `hertz` frames a second. */
function drawn(pacer: CompanionPacer, kind: CompanionPaceKind, hertz: number, seconds: number, from = 0): number
{
  let frames = 0;

  for (let frame = 0; frame < hertz * seconds; frame += 1) {
    frames += pacer.due(from + (frame * 1000) / hertz, kind) ? 1 : 0;
  }

  return frames;
}

describe("CompanionPacer", () => {
  it("draws a resting companion at half the rate of an active one, whatever the screen offers", () => {
    for (const hertz of [60, 144, 240]) {
      const active = drawn(new CompanionPacer(() => true), "active", hertz, 2);
      const resting = drawn(new CompanionPacer(() => true), "resting", hertz, 2);

      expect(active).toBeGreaterThan(COMPANION_PACE.rates.active * 2 * 0.8);
      expect(active).toBeLessThanOrEqual(COMPANION_PACE.rates.active * 2 + 1);
      expect(resting).toBeGreaterThan(COMPANION_PACE.rates.resting * 2 * 0.8);
      expect(resting).toBeLessThanOrEqual(COMPANION_PACE.rates.resting * 2 + 1);
    }
  });

  it("draws nothing while the companion cannot be seen, asks only now and then, and goes on when it shows again", () => {
    let visible = false;
    let asked = 0;

    const pacer = new CompanionPacer(() => {
      asked += 1;

      return visible;
    });

    expect(drawn(pacer, "active", 144, 2)).toBe(0);
    expect(asked).toBeLessThanOrEqual(2000 / COMPANION_PACE.lookEvery + 1);

    visible = true;

    expect(drawn(pacer, "active", 144, 1, 2000)).toBeGreaterThan(40);
  });

  it("keeps drawing a companion that is visible in a window without the keyboard", () => {
    const canvas = { wide: 124, rendered: true };

    // Beside the window the user works in, or floating over it: seen, never focused.
    expect(CompanionPacer.shown({ hidden: false, focused: false }, canvas)).toBe(true);
    expect(CompanionPacer.shown({ hidden: false, focused: true }, canvas)).toBe(true);

    const unfocused = new CompanionPacer(() => CompanionPacer.shown({ hidden: false, focused: false }, canvas));

    expect(drawn(unfocused, "active", 60, 2)).toBeGreaterThan(COMPANION_PACE.rates.active * 2 * 0.8);
    expect(drawn(new CompanionPacer(() => CompanionPacer.shown({ hidden: false, focused: false }, canvas)), "resting", 60, 2)).toBeGreaterThan(COMPANION_PACE.rates.resting * 2 * 0.8);
  });

  it("stops only for a hidden page or a canvas that is not laid out", () => {
    expect(CompanionPacer.shown({ hidden: true, focused: true }, { wide: 124, rendered: true })).toBe(false);
    // Under a page that lies over the chat the chat is not displayed: its canvas takes no room.
    expect(CompanionPacer.shown({ hidden: false, focused: true }, { wide: 0, rendered: false })).toBe(false);
    expect(CompanionPacer.shown({ hidden: false, focused: true }, { wide: 124, rendered: false })).toBe(false);
  });

  it("draws a frame that is owed at once, seen or not, and never leaves a new canvas blank", () => {
    const hidden = new CompanionPacer(() => false);

    // The first frame of a canvas, and one after its size or its look changed.
    expect(hidden.due(0, "resting", true)).toBe(true);
    expect(hidden.due(1, "resting", true)).toBe(true);
    // After it, nothing more while it cannot be seen.
    expect(drawn(hidden, "active", 60, 1, 10)).toBe(0);

    const seen = new CompanionPacer(() => true);

    expect(seen.due(0, "resting", true)).toBe(true);
    // An owed frame counts as a drawn one: the next comes a pace later, not at once.
    expect(seen.due(5, "resting")).toBe(false);
    expect(seen.due(40, "resting")).toBe(true);
  });
});

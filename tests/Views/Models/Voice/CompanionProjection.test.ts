import { describe, expect, it } from "vitest";

import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { CompanionFigure } from "@/Views/Models/Voice/CompanionFigure";
import { CompanionMotion } from "@/Views/Models/Voice/CompanionMotion";
import { CompanionProjection } from "@/Views/Models/Voice/CompanionProjection";
import type { CompanionFrame } from "@/Views/Models/Voice/Interfaces/CompanionFrame";

const figure = CompanionFigure.uniforms(DEFAULT_COMPANION_LOOK);
const still: CompanionFrame = new CompanionMotion({ still: true }).step(0, { phase: "idle", emotion: "neutral", level: 0, pointer: null });

describe("CompanionProjection", () => {
  it("puts the body's middle in the middle across and a point beside the head to its right, above the middle", () => {
    const middle = CompanionProjection.spot([0, 0, 0], figure, still, 0);
    const beside = CompanionProjection.spot([0.55, 1, 0.5], figure, still, 0);

    expect(middle.x).toBeCloseTo(0.5, 5);
    expect(beside.x).toBeGreaterThan(0.5);
    expect(beside.y).toBeLessThan(middle.y);
  });

  it("swings a point by the face with the head: turned right it goes right, and the turn is told", () => {
    const ahead = CompanionProjection.spot([0, 0.5, 0.9], figure, still, 0);
    const turned = CompanionProjection.spot([0, 0.5, 0.9], figure, { ...still, yaw: 0.5 }, 0);

    expect(turned.x).toBeGreaterThan(ahead.x);
    expect(turned.yaw).toBe(0.5);
  });

  it("rises with the body when it stands higher", () => {
    expect(CompanionProjection.spot([0, 0, 0], figure, still, 0.3).y).toBeLessThan(CompanionProjection.spot([0, 0, 0], figure, still, 0).y);
  });
});

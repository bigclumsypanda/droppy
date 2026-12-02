import { describe, expect, it } from "vitest";

import { VoiceEffectPitch } from "@/Application/Preferences/Models/VoiceEffectPitch";

describe("VoiceEffectPitch", () => {
  it("lowers and raises the voice only for the pitch effects, more as they get stronger", () => {
    expect(VoiceEffectPitch.of("none", 1)).toBe(1);
    expect(VoiceEffectPitch.of("echo", 1)).toBe(1);
    expect(VoiceEffectPitch.of("deep", 0)).toBe(1);
    expect(VoiceEffectPitch.of("deep", 1)).toBeCloseTo(0.72);
    expect(VoiceEffectPitch.of("deep", 0.5)).toBeCloseTo(0.86);
    expect(VoiceEffectPitch.of("chipmunk", 1)).toBeCloseTo(1.6);
  });

  it("holds a strength out of range to the strongest and the weakest", () => {
    expect(VoiceEffectPitch.of("chipmunk", 4)).toBeCloseTo(1.6);
    expect(VoiceEffectPitch.of("chipmunk", -1)).toBe(1);
  });
});

import { describe, expect, it } from "vitest";

import { DEFAULT_COMPANION_LOOK, DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";
import { SpeechPreferenceReader } from "@/Application/Preferences/Models/SpeechPreferenceReader";
import { CompanionLookDice } from "@/Views/Models/Voice/CompanionLookDice";

function seeded(seed: number): () => number
{
  let state = seed;

  return () => {
    state = (state * 16807) % 2147483647;

    return state / 2147483647;
  };
}

describe("CompanionLookDice", () => {
  it("throws a look the settings keep as it is, in another color, as lively as before", () => {
    const random = seeded(7);
    let look = { ...DEFAULT_COMPANION_LOOK, energy: 0.3 };

    for (let thrown = 0; thrown < 200; thrown += 1) {
      const next = CompanionLookDice.roll(look, random);

      expect(next.tint).not.toBe(look.tint);
      expect(next.energy).toBe(0.3);
      expect(SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, look: next })?.look).toEqual(next);
      look = next;
    }
  });

  it("puts something in every place in some throws and nothing in others, and dresses an animal in one of its own coats", () => {
    const random = seeded(11);
    const throws = Array.from({ length: 400 }, () => CompanionLookDice.roll(DEFAULT_COMPANION_LOOK, random));

    expect(new Set(throws.map((look) => look.head)).size).toBeGreaterThan(8);
    expect(new Set(throws.map((look) => look.outfit)).size).toBeGreaterThan(4);
    expect(throws.some((look) => look.head === "none")).toBe(true);
    expect(throws.some((look) => CompanionCoats.species(look.shape) !== "drop")).toBe(true);

    for (const look of throws.filter((thrown) => CompanionCoats.species(thrown.shape) !== "drop")) {
      expect(CompanionCoats.of(look.shape)).toContain(look.coat);
    }
  });

  it("flashes a look by in other colors of its own: a drop's tints, an animal's coats", () => {
    const random = seeded(5);
    const cat = { ...DEFAULT_COMPANION_LOOK, shape: "kitten" as const, coat: "ginger" as const };
    const flashes = Array.from({ length: 40 }, () => CompanionLookDice.recolor(cat, random));

    expect(flashes.every((look) => look.shape === "kitten" && CompanionCoats.of("kitten").includes(look.coat))).toBe(true);
    expect(new Set(flashes.map((look) => look.coat)).size).toBeGreaterThan(3);
    expect(new Set(Array.from({ length: 40 }, () => CompanionLookDice.recolor(DEFAULT_COMPANION_LOOK, random).tint)).size).toBeGreaterThan(5);
  });

  it("stays inside the choices at the ends of chance", () => {
    expect(CompanionLookDice.roll(DEFAULT_COMPANION_LOOK, () => 0)).toMatchObject({
      tint: "rain",
      shape: "drop",
      eyes: "dots",
      sparkle: true,
      head: "leaf",
      face: "glasses",
      outfit: "scarf",
    });

    expect(CompanionLookDice.roll(DEFAULT_COMPANION_LOOK, () => 1)).toMatchObject({
      tint: "rainbow",
      shape: "owlet",
      coat: "little",
      eyes: "shiny",
      sparkle: false,
      head: "none",
      face: "none",
      outfit: "none",
    });
  });
});

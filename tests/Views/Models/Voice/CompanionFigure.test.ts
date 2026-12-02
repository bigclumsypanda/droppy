import { describe, expect, it } from "vitest";

import { COMPANION_ANIMALS } from "@/Application/Preferences/Config/CompanionAnimalConfig";
import { COMPANION_HEADWEAR, COMPANION_OUTFITS, COMPANION_SHAPES, DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionAnchors } from "@/Views/Models/Voice/CompanionAnchors";
import { CompanionFigure } from "@/Views/Models/Voice/CompanionFigure";
import { COMPANION_COAT_COLORS } from "@/Views/Models/Voice/Config/CompanionCoatConfig";
import { COMPANION_BUILDS, COMPANION_HAIR_FITS, COMPANION_HAT_FITS } from "@/Views/Models/Voice/Config/CompanionWardrobeConfig";

const ROUND: CompanionLook = { ...DEFAULT_COMPANION_LOOK, shape: "round" };

describe("CompanionFigure", () => {
  it("draws a bare round body with the smallest program and a view a little wider than the ball, for its sway and hops", () => {
    const figure = CompanionFigure.uniforms(ROUND);

    expect(figure.parts).toEqual({ body: 0, hat: 0, hair: 0, outfit: 0 });
    expect(figure.look[2]).toBeGreaterThan(1);
    expect(figure.look[2]).toBeLessThan(1.12);
    expect(figure.stretch).toBe(1);
    expect(figure.bottom).toBeCloseTo(-1, 2);
    expect(figure.animal).toBeNull();
  });

  it("wears one thing on its head: a hat or a hairstyle", () => {
    expect(CompanionFigure.head({ shape: "drop", head: "beanie" })).toEqual({ hat: "beanie", hair: "none" });
    expect(CompanionFigure.head({ shape: "drop", head: "ponytail" })).toEqual({ hat: "none", hair: "ponytail" });
    expect(CompanionFigure.head({ shape: "drop", head: "clown" })).toEqual({ hat: "clown", hair: "none" });
    // An animal wears the hairstyles that are tufts of its fur; a ponytail would only be a lump on it.
    expect(CompanionFigure.head({ shape: "kitten", head: "curl" })).toEqual({ hat: "none", hair: "curl" });
    expect(CompanionFigure.head({ shape: "kitten", head: "ponytail" })).toEqual({ hat: "none", hair: "none" });
    expect(CompanionFigure.uniforms({ ...ROUND, head: "tuft" }).parts).toEqual({ body: 0, hat: 0, hair: COMPANION_HAIR_FITS.tuft.code, outfit: 0 });
    expect(CompanionFigure.uniforms({ ...ROUND, head: "tophat" }).parts).toEqual({ body: 0, hat: COMPANION_HAT_FITS.tophat.code, hair: 0, outfit: 0 });
  });

  it("gives an animal its own body, build and coat, and a drop none of them", () => {
    const cat = CompanionFigure.uniforms({ ...ROUND, shape: "kitten", coat: "tuxedo" });

    expect(cat.parts.body).toBe(4);
    expect(cat.animal?.coat).toBe(COMPANION_COAT_COLORS.tuxedo);
    // A coat its animal does not come in is worn as its build's own; an animal never wears a drop's paint or water.
    expect(CompanionFigure.uniforms({ ...ROUND, shape: "kitten", coat: "giant", tint: "rainbow" }).animal?.coat).toBe(COMPANION_COAT_COLORS.ginger);
    expect(CompanionFigure.uniforms({ ...ROUND, shape: "kitten", tint: "glass" }).wear[3]).toBe(0);
    expect(CompanionFigure.uniforms({ ...ROUND, shape: "kitten", tint: "glass" }).look[3]).toBe(0);
  });

  it("knows a body as an animal in every place at once: its entry, its round body, its build and its program", () => {
    for (const shape of COMPANION_SHAPES) {
      const build = COMPANION_BUILDS[shape];
      const animal = COMPANION_ANIMALS[shape] !== undefined;

      expect([build.blob !== null, build.breed !== null, build.body >= 4], shape).toEqual([animal, animal, animal]);
      expect(CompanionFigure.uniforms({ ...ROUND, shape }).animal !== null, shape).toBe(animal);
    }
  });

  it("puts a hat that rests on the head at the head's own height, and leaves what is worn at the temple where it is", () => {
    const lift = (look: Partial<CompanionLook>): number => CompanionFigure.uniforms({ ...ROUND, ...look }).shape[2];

    expect(lift({ head: "crown" })).toBeCloseTo(0, 3);
    // Up onto a tip, where the tip is as wide as the crown; down onto a flat top.
    expect(lift({ shape: "drop", head: "crown" })).toBeGreaterThan(0.1);
    expect(lift({ shape: "drop", head: "leaf" })).toBeGreaterThan(lift({ shape: "drop", head: "crown" }));
    expect(lift({ shape: "cube", head: "crown" })).toBeLessThan(-0.05);
    expect(lift({ shape: "tall", head: "bow" })).toBe(0);
    expect(lift({ shape: "star", head: "beanie" })).toBe(0);
    // A tall hat goes over a drop's tip, resting on its shoulders: not lifted clear of the tip as a cap is.
    expect(lift({ shape: "drop", head: "tophat" })).toBeLessThan(lift({ shape: "drop", head: "cap" }));
  });

  it("keeps every body standing on the floor, stretched, squashed or of another shape", () => {
    for (const shape of COMPANION_SHAPES) {
      const figure = CompanionFigure.uniforms({ ...ROUND, shape });

      // The renderer stands the body on its lowest point: how far under its middle that is, and how much lower it goes rolled.
      expect(figure.bottom, shape).toBe(CompanionAnchors.of(shape).bottom);
      expect(figure.sinks.every((sink) => sink >= 0), shape).toBe(true);
    }

    // A ball rolls without its lowest point going anywhere; a cube tipped sideways stands on a corner, lower than its face.
    expect(Math.max(...CompanionFigure.uniforms(ROUND).sinks)).toBeLessThan(0.01);
    expect(CompanionFigure.uniforms({ ...ROUND, shape: "cube" }).sinks.at(-1)).toBeGreaterThan(0.1);

    expect(CompanionFigure.uniforms({ ...ROUND, shape: "jelly" }).wobble).toBeGreaterThan(0);
  });

  it("widens the view for whatever reaches higher or wider, and never narrows it", () => {
    const room = (look: Partial<CompanionLook>): number => CompanionFigure.uniforms({ ...ROUND, ...look }).look[2];

    expect(room({ head: "bow" })).toBe(room({}));
    // A cube or a trapezoid turned to the pointer shows its diagonal: they get more room than the ball.
    expect(room({ shape: "cube" })).toBeGreaterThan(room({}));
    expect(room({ shape: "trapezoid" })).toBeGreaterThan(room({ shape: "cube" }));
    expect(room({ head: "party" })).toBeGreaterThan(room({ head: "cap" }));
    expect(room({ shape: "drop" })).toBeGreaterThan(1);
    expect(room({ shape: "drop", head: "party" })).toBeGreaterThan(room({ shape: "drop" }));
    expect(room({ shape: "tall" })).toBeGreaterThan(room({ shape: "drop" }));
    expect(room({ outfit: "cape" })).toBeGreaterThan(1);
    expect(room({ head: "ponytail" })).toBeGreaterThan(1);
    // A lynx's tufted ears and a cowboy's brim reach beyond a plain head.
    expect(room({ shape: "lynx" })).toBeGreaterThan(room({ shape: "chonk" }));
    expect(room({ head: "cowboy" })).toBeGreaterThan(room({ head: "derby" }));

    for (const shape of COMPANION_SHAPES) {
      for (const head of COMPANION_HEADWEAR) {
        for (const outfit of COMPANION_OUTFITS) {
          const wide = room({ shape, head, outfit });

          expect(wide).toBeGreaterThanOrEqual(1);
          // Never so wide that Droppy is drawn at under five eighths of its size (only the tallest hats on a body with
          // corners come near); a tall body with a tall hat springs so high that it fits whole only a little smaller
          // (no part of it may leave the frame).
          expect(wide, `${shape} ${head} ${outfit}`).toBeLessThan(shape === "tall" ? 1.72 : 1.6);
        }
      }
    }
  });
});

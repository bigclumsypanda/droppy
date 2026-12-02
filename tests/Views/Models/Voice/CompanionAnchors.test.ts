import { describe, expect, it } from "vitest";

import { COMPANION_HATS, COMPANION_SHAPES, DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { CompanionAnchors } from "@/Views/Models/Voice/CompanionAnchors";
import { CompanionBodyField } from "@/Views/Models/Voice/CompanionBodyField";
import { CompanionFigure } from "@/Views/Models/Voice/CompanionFigure";
import { COMPANION_BUILDS, COMPANION_HAT_FITS } from "@/Views/Models/Voice/Config/CompanionWardrobeConfig";
import type { CompanionAnchor } from "@/Views/Models/Voice/Interfaces/CompanionAnchorSet";

describe("CompanionAnchors", () => {
  it("measures a round body as the ball everything was first fitted to", () => {
    const round = CompanionAnchors.of("round");

    expect(round.top).toBeCloseTo(1, 2);
    expect(round.bottom).toBeCloseTo(-1, 2);
    expect(round.side).toBeCloseTo(1, 2);
    expect(round.neck).toBeCloseTo(-0.5, 2);
    expect(round.face).toBeCloseTo(1, 2);
    expect(round.split).toBeCloseTo(0.3, 2);
    expect(round.broad).toBe(true);
    expect(round.temple.at[0]).toBeCloseTo(0.5, 1);
    expect(round.tie.at[1]).toBeCloseTo(-0.57, 2);

    for (const hat of COMPANION_HATS) {
      const seat = COMPANION_HAT_FITS[hat].seat;

      expect(seat === null ? 0 : CompanionAnchors.seat("round", seat), hat).toBeCloseTo(0, 2);
    }
  });

  it("puts everything on the surface of every body, facing out", () => {
    for (const shape of COMPANION_SHAPES) {
      const build = COMPANION_BUILDS[shape];
      const anchors = CompanionAnchors.of(shape);

      const places: Readonly<Record<string, CompanionAnchor>> = {
        temple: anchors.temple,
        tie: anchors.tie,
        cup: anchors.cup,
        end: anchors.end,
        clasp: anchors.clasp,
        bangs: anchors.bangs,
        bangsSide: anchors.bangsSide,
        tail: anchors.tail,
      };

      for (const [name, place] of Object.entries(places)) {
        const where = `${name} on ${shape}`;
        const beyond = place.at.map((part, axis) => part + (place.out[axis] ?? 0) * 0.05) as [number, number, number];

        expect(place.at.every((part) => Number.isFinite(part)), where).toBe(true);
        // On the surface: neither floating over the body nor sunk into it.
        expect(Math.abs(CompanionBodyField.distance(build, place.at)), where).toBeLessThan(0.01);
        expect(Math.hypot(...place.out), where).toBeCloseTo(1, 3);
        expect(CompanionBodyField.distance(build, beyond), where).toBeGreaterThan(0.01);
      }
    }
  });

  it("keeps every place in its own zone on every body: hats and hair over the split, outfits under it", () => {
    for (const shape of COMPANION_SHAPES) {
      const anchors = CompanionAnchors.of(shape);

      expect(anchors.top, shape).toBeGreaterThan(anchors.split);
      expect(anchors.bottom, shape).toBeLessThan(anchors.neck);
      expect(anchors.neck, shape).toBeLessThan(anchors.split);
      // A bow at the temple, with its loops, is over the split; a bangs is over the eyes and under the top.
      expect(anchors.temple.at[1] - 0.2, shape).toBeGreaterThanOrEqual(anchors.split);
      expect(anchors.bangs.at[1], shape).toBeGreaterThan(anchors.split);
      expect(anchors.bangs.at[1], shape).toBeLessThan(anchors.top);
      expect(anchors.bangs.at[2], shape).toBeGreaterThan(0);
      expect(anchors.tail.at[2], shape).toBeLessThan(0);
      expect(anchors.crown, shape).toBeLessThanOrEqual(anchors.top);

      // What is worn round the neck and on the chest is on the front, under the split and over the floor.
      for (const place of [anchors.tie, anchors.cup, anchors.end, anchors.clasp]) {
        expect(place.at[2], shape).toBeGreaterThan(0);
        expect(place.at[1] + 0.12, shape).toBeLessThan(anchors.split);
        expect(place.at[1], shape).toBeGreaterThan(anchors.bottom);
      }

      // The scarf's end hangs under the neck, the bow tie sits at it.
      expect(anchors.end.at[1], shape).toBeLessThan(anchors.tie.at[1]);
    }
  });

  it("seats a hat on the head it is on: never sunk under the top it rests on, never over the highest point", () => {
    for (const shape of COMPANION_SHAPES) {
      const anchors = CompanionAnchors.of(shape);

      for (const hat of COMPANION_HATS) {
        const fit = COMPANION_HAT_FITS[hat];

        if (fit.seat === null) {
          continue;
        }

        const where = `${hat} on ${shape}`;
        const lift = CompanionFigure.uniforms({ ...DEFAULT_COMPANION_LOOK, shape, head: hat }).shape[2];
        // Where it rests on a round head, lifted to this one.
        const rests = Math.sqrt(1 - fit.seat ** 2) + lift;

        expect(Number.isFinite(lift), where).toBe(true);

        // What a top may poke through rests no higher than the top; what hides a top (a cap over a tip) holds it inside.
        if (fit.hides === null) {
          expect(rests, where).toBeLessThanOrEqual(anchors.top + 0.01);
        } else {
          expect(fit.hides + lift, where).toBeGreaterThanOrEqual(anchors.top - 0.01);
        }

        if (fit.hides !== null) {
          expect(fit.hides + lift, where).toBeGreaterThanOrEqual(anchors.top - 0.001);
        }

        expect(rests, where).toBeGreaterThan(anchors.split);
        // Its top is over the body's.
        expect(fit.top + lift, where).toBeGreaterThan(anchors.top - 0.1);
      }
    }
  });

  it("draws the face as large as the body is near: larger by direction on a flatter body", () => {
    expect(CompanionAnchors.of("cube").face).toBeGreaterThan(1);
    expect(CompanionAnchors.of("star").face).toBeGreaterThan(0.9);

    for (const shape of COMPANION_SHAPES) {
      expect(CompanionAnchors.of(shape).face, shape).toBeGreaterThan(0.8);
      expect(CompanionAnchors.of(shape).face, shape).toBeLessThan(1.5);
    }
  });

  it("stands a star on its two lower points, and gives only a broad top a middle spike", () => {
    expect(CompanionAnchors.of("star").bottom).toBeLessThan(-0.85);
    expect(CompanionAnchors.of("drop").broad).toBe(false);
    expect(CompanionAnchors.of("tall").broad).toBe(false);
    expect(CompanionAnchors.of("cube").broad).toBe(true);
    expect(CompanionAnchors.of("drop").crown).toBeGreaterThan(CompanionAnchors.of("round").crown);
  });
});

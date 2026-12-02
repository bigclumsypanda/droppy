import type { CompanionShape } from "@/Application/Preferences/Types/CompanionShape";

import { CompanionBodyField } from "./CompanionBodyField";
import { COMPANION_ANCHOR_DIRECTIONS, COMPANION_BODY_SHAPES, COMPANION_FRINGE, COMPANION_NECK, COMPANION_SINK, COMPANION_SPLIT, COMPANION_TUFT } from "./Config/CompanionBodyConfig";
import { COMPANION_BUILDS } from "./Config/CompanionWardrobeConfig";
import type { CompanionAnchor, CompanionAnchorSet } from "./Interfaces/CompanionAnchorSet";
import type { CompanionBuild } from "./Interfaces/CompanionWardrobeFit";
import type { CompanionPoint } from "./Types/CompanionPoint";

/**
 * Places are found where rays from outside meet the body's surface (`CompanionBodyField`, the shape the shader draws);
 * a body is measured once and remembered.
 */
export class CompanionAnchors
{
  private static readonly known = new Map<CompanionShape, CompanionAnchorSet>();

  static of(shape: CompanionShape): CompanionAnchorSet
  {
    const known = CompanionAnchors.known.get(shape);

    if (known !== undefined) {
      return known;
    }

    const measured = CompanionAnchors.measure(COMPANION_BUILDS[shape]);

    CompanionAnchors.known.set(shape, measured);

    return measured;
  }

  /** On the highest surface under the ring it rests on, so a crown goes round a tip and stands on a flat top. */
  static seat(shape: CompanionShape, aside: number): number
  {
    const build = COMPANION_BUILDS[shape];
    const turns = aside === 0 ? [0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const heights = turns.map((turn) => CompanionAnchors.height(build, aside * Math.cos((turn * Math.PI) / 4), aside * Math.sin((turn * Math.PI) / 4)));

    return Math.max(...heights) - Math.sqrt(1 - aside * aside);
  }

  private static measure(build: CompanionBuild): CompanionAnchorSet
  {
    const top = CompanionAnchors.height(build, build.tip ? COMPANION_BODY_SHAPES.tip.to[0] : 0, 0);
    const aside = build.tip ? COMPANION_TUFT.asideOfTip : COMPANION_TUFT.aside;
    const shoulder = CompanionAnchors.height(build, aside, 0);
    const place = (direction: CompanionPoint): CompanionAnchor => CompanionAnchors.meet(build, direction);
    const eye = place(COMPANION_ANCHOR_DIRECTIONS.eye);
    const temple = place(COMPANION_ANCHOR_DIRECTIONS.temple);

    // From every side at every height, and from below at every place across: a star stands on two points, not on its
    // middle. The body turns to follow the pointer, so its width on screen is its reach in any direction: a cube or a
    // trapezoid turned shows its diagonal, about a half wider than its front (measured: a trapezoid turned out of the frame).
    const sides = Array.from({ length: 21 * 24 }, (_, index) => {
      const turn = ((index % 24) * Math.PI) / 12;
      const at = CompanionAnchors.walk(build, [3 * Math.cos(turn), -1 + Math.floor(index / 24) * 0.1, 3 * Math.sin(turn)], [-Math.cos(turn), 0, -Math.sin(turn)]);

      return Math.hypot(at[0], at[2]);
    });

    const lows = Array.from({ length: 21 }, (_, step) => CompanionAnchors.walk(build, [-1 + step * 0.1, -3, 0], [0, 1, 0])[1]);
    const bottom = Math.min(...lows.filter((low) => Number.isFinite(low)));
    const neck = bottom + COMPANION_NECK.over;
    const forehead = Math.min(top - COMPANION_FRINGE.underTop, eye.at[1] + COMPANION_FRINGE.overEyes);
    const front = ([x, y]: readonly [number, number]): CompanionAnchor => CompanionAnchors.front(build, x, neck + y);

    return {
      top,
      bottom,
      sinks: Array.from({ length: COMPANION_SINK.steps + 1 }, (_, step) => CompanionAnchors.sink(build, step * COMPANION_SINK.step, bottom)),
      side: Math.max(...sides.filter((reach) => Number.isFinite(reach))),
      crown: build.tip ? COMPANION_BODY_SHAPES.tip.to[1] : top - 0.1,
      tuft: [aside, shoulder - COMPANION_TUFT.sunk, 0],
      broad: !build.tip && top - shoulder < COMPANION_TUFT.broadWithin,
      neck,
      split: Math.min(COMPANION_SPLIT.high, temple.at[1] - COMPANION_SPLIT.underTemple),
      face: build.face / Math.hypot(...eye.at),
      temple,
      tie: front(COMPANION_NECK.tie),
      cup: front(COMPANION_NECK.cup),
      end: front(COMPANION_NECK.end),
      clasp: front(COMPANION_NECK.clasp),
      bangs: CompanionAnchors.front(build, 0, forehead),
      bangsSide: CompanionAnchors.front(build, COMPANION_FRINGE.aside, forehead - COMPANION_FRINGE.lower),
      tail: place(COMPANION_ANCHOR_DIRECTIONS.tail),
    };
  }

  /**
   * How much lower than `bottom` the body's lowest point is when it rolls by `roll` either way: the farthest the surface
   * reaches toward the floor as the body sees it then, found by rays from that side at every place across.
   */
  private static sink(build: CompanionBuild, roll: number, bottom: number): number
  {
    const reaches = [roll, -roll].flatMap((angle) => {
      const down: CompanionPoint = [Math.sin(angle), -Math.cos(angle), 0];
      const across: CompanionPoint = [Math.cos(angle), Math.sin(angle), 0];

      return Array.from({ length: 31 }, (_, step) => {
        const offset = -1.5 + step * 0.1;
        const from: CompanionPoint = [down[0] * 3 + across[0] * offset, down[1] * 3 + across[1] * offset, 0];
        const at = CompanionAnchors.walk(build, from, [-down[0], -down[1], 0]);

        return at[0] * down[0] + at[1] * down[1];
      });
    });

    return Math.max(0, Math.max(...reaches.filter((reach) => Number.isFinite(reach))) + bottom);
  }

  private static front(build: CompanionBuild, x: number, y: number): CompanionAnchor
  {
    for (let across = x; across > 0; across -= 0.04) {
      const at = CompanionAnchors.walk(build, [across, y, 3], [0, 0, -1]);

      if (Number.isFinite(at[2])) {
        return { at, out: CompanionAnchors.facing(build, at) };
      }
    }

    const at = CompanionAnchors.walk(build, [0, y, 3], [0, 0, -1]);

    return { at, out: CompanionAnchors.facing(build, at) };
  }

  /** Far below where there is no body over it. */
  private static height(build: CompanionBuild, x: number, z: number): number
  {
    return CompanionAnchors.walk(build, [x, 3, z], [0, -1, 0])[1];
  }

  private static meet(build: CompanionBuild, direction: CompanionPoint): CompanionAnchor
  {
    const long = Math.hypot(...direction);
    const toward: CompanionPoint = [-direction[0] / long, -direction[1] / long, -direction[2] / long];
    const at = CompanionAnchors.walk(build, [-toward[0] * 3, -toward[1] * 3, -toward[2] * 3], toward);

    return { at, out: CompanionAnchors.facing(build, at) };
  }

  private static facing(build: CompanionBuild, at: CompanionPoint): CompanionPoint
  {
    const slope = (axis: 0 | 1 | 2): number => {
      const step = 0.002;
      const ahead: [number, number, number] = [...at];
      const behind: [number, number, number] = [...at];

      ahead[axis] += step;
      behind[axis] -= step;

      return CompanionBodyField.distance(build, ahead) - CompanionBodyField.distance(build, behind);
    };

    const out: CompanionPoint = [slope(0), slope(1), slope(2)];
    const steep = Math.hypot(...out);

    return [out[0] / steep, out[1] / steep, out[2] / steep];
  }

  /** `toward` is a unit direction; a walk that misses the body ends far away. */
  private static walk(build: CompanionBuild, from: CompanionPoint, toward: CompanionPoint): CompanionPoint
  {
    let gone = 0;

    for (let step = 0; step < 400 && gone < 8; step += 1) {
      const far = CompanionBodyField.distance(build, [from[0] + toward[0] * gone, from[1] + toward[1] * gone, from[2] + toward[2] * gone]);

      if (far < 0.0005) {
        return [from[0] + toward[0] * gone, from[1] + toward[1] * gone, from[2] + toward[2] * gone];
      }

      // The fields of the squarer bodies bend near their corners: short steps never step through.
      gone += far * 0.7;
    }

    return [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  }
}

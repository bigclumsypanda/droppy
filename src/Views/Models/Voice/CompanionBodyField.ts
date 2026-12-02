import { COMPANION_BODY_SHAPES } from "./Config/CompanionBodyConfig";
import type { CompanionBuild } from "./Interfaces/CompanionWardrobeFit";
import type { CompanionPoint } from "./Types/CompanionPoint";

/**
 * Formula for formula the shader's `figure` (and the tip of `crest`): whoever changes one changes the other. The
 * squarer bodies' fields are not exact distances but never exceed the true one, which walking toward a surface needs.
 */
export class CompanionBodyField
{
  static distance(build: CompanionBuild, at: CompanionPoint): number
  {
    const bare = build.blob === null ? CompanionBodyField.figure(build.body, at) : CompanionBodyField.blob(build.blob, at);

    if (!build.tip) {
      return bare;
    }

    const { from, to, thick, thin, melt } = COMPANION_BODY_SHAPES.tip;

    return CompanionBodyField.melt(bare, CompanionBodyField.strand(at, from, to, thick, thin), melt);
  }

  /** A ball (0), a soft cube (1), a trapezoid (2) or a star (3). */
  private static figure(body: number, [x, y, z]: CompanionPoint): number
  {
    if (body === 1) {
      const { half, round } = COMPANION_BODY_SHAPES.cube;

      return CompanionBodyField.box([x, y, z], [half, half, half], round);
    }

    if (body === 2) {
      const { half, high, bottom, top, round, slack } = COMPANION_BODY_SHAPES.trapezoid;
      const wide = bottom + (top - bottom) * Math.min(1, Math.max(0, (y + high) / (2 * high)));

      return CompanionBodyField.box([(x * half) / wide, y, (z * half) / wide], [half, high, half], round) * slack;
    }

    if (body === 3) {
      const { reach, waist, round, deep, domeFrom, domeTo, slack } = COMPANION_BODY_SHAPES.star;
      const flat = CompanionBodyField.star(x, y, reach, waist);
      const away = Math.min(1, Math.max(0, (Math.hypot(x, y) - domeFrom) / (domeTo - domeFrom)));
      const across = Math.abs(z) - deep * (1 - away * away * (3 - 2 * away));

      return (Math.min(Math.max(flat, across), 0) + Math.hypot(Math.max(flat, 0), Math.max(across, 0)) - round) * slack;
    }

    return Math.hypot(x, y, z) - 1;
  }

  private static blob([wide, high, deep]: CompanionPoint, [x, y, z]: CompanionPoint): number
  {
    const scaled = Math.hypot(x / wide, y / high, z / deep);

    return (scaled * (scaled - 1)) / Math.max(Math.hypot(x / wide ** 2, y / high ** 2, z / deep ** 2), 0.0001);
  }

  /** Half sizes measured to the outside of the rounding. */
  private static box([x, y, z]: CompanionPoint, [wide, high, deep]: CompanionPoint, round: number): number
  {
    const over: CompanionPoint = [Math.abs(x) - wide + round, Math.abs(y) - high + round, Math.abs(z) - deep + round];

    return Math.hypot(Math.max(over[0], 0), Math.max(over[1], 0), Math.max(over[2], 0)) + Math.min(Math.max(over[0], over[1], over[2]), 0) - round;
  }

  /** `waist` (0..1): how far in its notches go. */
  private static star(x: number, y: number, reach: number, waist: number): number
  {
    const [kx, ky] = COMPANION_BODY_SHAPES.starFold;
    let px = Math.abs(x);
    let py = y;
    let fold = 2 * Math.max(kx * px + ky * py, 0);

    px -= fold * kx;
    py -= fold * ky;
    fold = 2 * Math.max(-kx * px + ky * py, 0);
    px += fold * kx;
    py -= fold * ky;
    px = Math.abs(px);
    py -= reach;

    const edgeX = -waist * ky;
    const edgeY = waist * kx - 1;
    const along = Math.min(reach, Math.max(0, (px * edgeX + py * edgeY) / (edgeX * edgeX + edgeY * edgeY)));

    return Math.hypot(px - edgeX * along, py - edgeY * along) * Math.sign(py * edgeX - px * edgeY);
  }

  private static strand(at: CompanionPoint, from: CompanionPoint, to: CompanionPoint, thick: number, thin: number): number
  {
    const along: CompanionPoint = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const rel: CompanionPoint = [at[0] - from[0], at[1] - from[1], at[2] - from[2]];
    const part = Math.min(1, Math.max(0, (rel[0] * along[0] + rel[1] * along[1] + rel[2] * along[2]) / (along[0] ** 2 + along[1] ** 2 + along[2] ** 2)));

    return Math.hypot(rel[0] - along[0] * part, rel[1] - along[1] * part, rel[2] - along[2] * part) - (thick + (thin - thick) * part);
  }

  private static melt(one: number, other: number, blend: number): number
  {
    const share = Math.min(1, Math.max(0, 0.5 + (0.5 * (other - one)) / blend));

    return other + (one - other) * share - blend * share * (1 - share);
  }
}

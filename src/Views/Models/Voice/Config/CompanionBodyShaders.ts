import { COMPANION_BODY_SHAPES } from "./CompanionBodyConfig";

function float(value: number): string
{
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

const { cube, trapezoid, star, starFold } = COMPANION_BODY_SHAPES;

/**
 * `BODY`: 0 a ball, 1 a soft cube, 2 a trapezoid, 3 a star, from 4 an animal's ellipsoid of `u_blob`. Its sizes come
 * from `COMPANION_BODY_SHAPES` and its formulas match `CompanionBodyField` line for line, so what is drawn and what
 * things are fitted to cannot drift apart.
 */
export const COMPANION_BODY_GLSL = `
#if FIGURE == 1 || FIGURE == 2
/* A box with rounded edges, its half sizes measured to the outside of the rounding. */
float roundBox(vec3 at, vec3 sizes, float rounding) {
  vec3 over = abs(at) - sizes + rounding;

  return length(max(over, 0.0)) + min(max(over.x, max(over.y, over.z)), 0.0) - rounding;
}
#endif

#if FIGURE == 3
/* A five-pointed star lying in a plane, one point up: how far its points reach, and how far in its notches go (0..1). */
float star5(vec2 at, float reach, float waist) {
  vec2 fold = vec2(${float(starFold[0])}, ${float(starFold[1])});
  vec2 back = vec2(-fold.x, fold.y);

  at.x = abs(at.x);
  at -= 2.0 * max(dot(fold, at), 0.0) * fold;
  at -= 2.0 * max(dot(back, at), 0.0) * back;
  at.x = abs(at.x);
  at.y -= reach;

  vec2 edge = waist * vec2(-fold.y, fold.x) - vec2(0.0, 1.0);
  float along = clamp(dot(at, edge) / dot(edge, edge), 0.0, reach);

  return length(at - edge * along) * sign(at.y * edge.x - at.x * edge.y);
}
#endif

/* The bare body: how far a point of the head's space is from it. A ball's tip is not part of it (it is a strand of its own). */
float figure(vec3 at) {
#if FIGURE == 1
  return roundBox(at, vec3(${float(cube.half)}), ${float(cube.round)});
#elif FIGURE == 2
  // Wide at the bottom, narrow at the top: a box whose width follows the height. The squeeze bends the distance, so it is taken short.
  float wide = mix(${float(trapezoid.bottom)}, ${float(trapezoid.top)}, clamp((at.y + ${float(trapezoid.high)}) / ${float(2 * trapezoid.high)}, 0.0, 1.0));

  return roundBox(vec3(at.x * ${float(trapezoid.half)} / wide, at.y, at.z * ${float(trapezoid.half)} / wide), vec3(${float(trapezoid.half)}, ${float(trapezoid.high)}, ${float(trapezoid.half)}), ${
  float(trapezoid.round)
}) * ${float(trapezoid.slack)};
#elif FIGURE == 3
  // A cushion: thick in its middle and thinning toward its points.
  float outline = star5(at.xy, ${float(star.reach)}, ${float(star.waist)});
  float across = abs(at.z) - ${float(star.deep)} * (1.0 - smoothstep(${float(star.domeFrom)}, ${float(star.domeTo)}, length(at.xy)));

  return (min(max(outline, across), 0.0) + length(max(vec2(outline, across), 0.0)) - ${float(star.round)}) * ${float(star.slack)};
#elif FIGURE >= 4
  // An animal's round body: an ellipsoid, its distance near it and far from it alike.
  float scaled = length(at / u_blob);

  return scaled * (scaled - 1.0) / max(length(at / (u_blob * u_blob)), 0.0001);
#else
  return length(at) - 1.0;
#endif
}
`;

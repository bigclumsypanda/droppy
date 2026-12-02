/**
 * Distance fields in the head's own space (the body is the unit sphere), each answering distance and color; compiled
 * only into the program of a look that wears it (`HAT`, `OUTFIT`).
 */
export const COMPANION_HAT_GLSL = `
#if HAT == 1
/* A sprout on the crown of the head: a short stem, a leaf turned to the viewer and a smaller one behind it. */
float leaf(vec3 at, out vec3 tone) {
  vec3 from = at - vec3(0.0, 0.95, 0.0);
  vec3 tip = vec3(0.03, 0.2, 0.0);
  float stem = length(from - tip * clamp(dot(from, tip) / dot(tip, tip), 0.0, 1.0)) - 0.024;

  vec3 big = from - vec3(0.19, 0.27, 0.0);
  big.xy = turn(big.xy, -0.45);
  big.yz = turn(big.yz, 0.5);
  float blade = ellipsoid(big, vec3(0.2, 0.105 * (1.0 - 0.45 * smoothstep(-0.05, 0.2, big.x)), 0.032));

  vec3 small = vec3(-from.x - 0.08, from.y - 0.2, from.z);
  small.xy = turn(small.xy, -0.75);
  small.yz = turn(small.yz, -0.4);
  float bud = ellipsoid(small, vec3(0.12, 0.065, 0.028));

  float vein = 1.0 - smoothstep(0.004, 0.012, abs(blade < bud ? big.y : small.y));
  tone = mix(linear(vec3(0.33, 0.72, 0.25)), linear(vec3(0.62, 0.88, 0.4)), vein * 0.7);

  if (stem < min(blade, bud)) {
    tone = linear(vec3(0.3, 0.58, 0.22));
  }

  return min(stem, min(blade, bud));
}
#endif

#if HAT == 2 || OUTFIT == 2 || OUTFIT == 6
/*
 * A ribbon bow lying flat on the body at a place of its surface, where the surface faces out3: two loops pinched
 * into a knot, lying along lie as far as the surface lets it. At the temple it is a hair bow, under the mouth a bow tie.
 */
float ribbon(vec3 at, vec3 place, vec3 out3, vec3 lie, vec3 bright, out vec3 tone) {
  vec3 along = normalize(lie - out3 * dot(lie, out3));
  vec3 from = at - place - out3 * 0.03;
  vec3 local = vec3(dot(from, along), dot(from, cross(out3, along)), dot(from, out3));
  float side = abs(local.x);
  float pinch = mix(0.35, 1.0, smoothstep(0.03, 0.19, side));
  float loops = ellipsoid(vec3(side - 0.15, local.y / pinch, local.z), vec3(0.135, 0.1, 0.05));
  float knot = length(local) - 0.058;

  // A crease runs into each loop from the knot.
  float crease = (1.0 - smoothstep(0.004, 0.014, abs(local.y))) * (1.0 - smoothstep(0.1, 0.2, side));
  tone = mix(linear(bright), linear(bright * 0.62), max(crease * 0.7, step(knot, loops) * 0.45));

  return min(loops, knot);
}
#endif

#if HAT == 3
/* A tiny cap perched on the crown of the head, worn a little to one side so its peak shows, with a button on top. */
float cap(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.14);
  at.xz = turn(at.xz, 0.55);

  float dome = length(at - vec3(0.0, 0.68, 0.0)) - 0.54;
  vec3 front = at - vec3(0.0, 0.82, 0.56);
  front.yz = turn(front.yz, 0.42);
  float peak = ellipsoid(front, vec3(0.37, 0.035, 0.33));
  float button = length(at - vec3(0.0, 1.22, 0.0)) - 0.05;

  tone = linear(vec3(0.9, 0.27, 0.22));

  if (peak < dome) {
    tone = linear(vec3(0.7, 0.16, 0.16));
  }

  if (button < min(dome, peak)) {
    tone = linear(vec3(0.96, 0.94, 0.88));
  }

  return min(dome, min(peak, button));
}
#endif

#if HAT == 5
/* A small gold crown, a little askew: a flaring band cut into five points, a ruby under each. */
float crown(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.16);

  float ring = length(at.xz);
  // 0 at a point and 1 in the dip between two; one point faces the viewer.
  float tooth = abs(fract(atan(at.z, at.x) * 0.7958 + 0.25) - 0.5) * 2.0;
  float top = 1.04 + 0.17 * (1.0 - tooth);
  float band = max(abs(ring - 0.33 - 0.3 * (at.y - 0.94)) - 0.022, max(0.86 - at.y, at.y - top));
  float ruby = 1.0 - smoothstep(0.022, 0.034, length(vec2(tooth * 0.22, at.y - 1.02)));

  tone = mix(linear(vec3(1.0, 0.76, 0.2)), linear(vec3(0.86, 0.12, 0.22)), ruby);

  return band;
}
#endif
`;

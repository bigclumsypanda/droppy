/**
 * Distance fields in the head's own space (a round head, radius 1; `worn` fits them onto the head they are on), each
 * compiled only into the program of a look that wears it (`HAT` 8-16).
 */
export const COMPANION_MEME_HAT_GLSL = `
#if HAT >= 8
/* An upright cylinder about the y axis, rounded at its edges: its radius, its lowest and highest heights. */
float drum(vec3 at, float radius, float low, float high, float rounding) {
  vec2 off = vec2(length(at.xz) - radius + rounding, abs(at.y - 0.5 * (low + high)) - 0.5 * (high - low) + rounding);

  return min(max(off.x, off.y), 0.0) + length(max(off, 0.0)) - rounding;
}
#endif

#if HAT == 8
/* A tall black silk top hat, a little askew, with a wine band and a flat brim curling up at its sides. */
float tophat(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.09);
  float ring = length(at.xz);
  float brim = drum(at - vec3(0.0, 0.04 * ring * ring, 0.0), 0.64, 0.84, 0.88, 0.016);
  float crown = drum(at, 0.4 + 0.04 * smoothstep(0.9, 1.6, at.y), 0.86, 1.62, 0.04);
  float band = step(at.y, 1.0) * step(0.88, at.y);

  tone = mix(linear(vec3(0.07, 0.07, 0.08)), linear(vec3(0.5, 0.08, 0.14)), band * step(crown, brim));

  return min(brim, crown);
}
#endif

#if HAT == 9
/* A felt fedora: a crown pinched at the front and creased along the top, a dark band, and a brim snapped down in front. */
float fedora(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, -0.08);
  vec3 c = at - vec3(0.0, 0.86, 0.0);
  float pinch = 0.06 * smoothstep(0.1, 0.4, c.z) * smoothstep(0.15, 0.4, c.y);
  float crease = 0.07 * (1.0 - smoothstep(0.0, 0.12, abs(c.x))) * smoothstep(0.25, 0.48, c.y);
  float crown = ellipsoid(vec3(c.x * (1.0 + pinch * 6.0), c.y + crease, c.z) - vec3(0.0, 0.08, 0.0), vec3(0.44, 0.44, 0.46)) ;
  crown = max(crown, -c.y + 0.0);
  float droop = 0.1 * smoothstep(0.0, 0.7, c.z) - 0.05 * smoothstep(0.0, 0.7, -c.z);
  float brim = drum(vec3(at.x, at.y + droop, at.z), 0.72, 0.84, 0.875, 0.014);
  float band = step(c.y, 0.13) * step(crown, brim);

  tone = mix(linear(vec3(0.44, 0.39, 0.34)), linear(vec3(0.09, 0.08, 0.08)), band);

  return min(crown, brim);
}
#endif

#if HAT == 10
/* A small brown derby, perched: a round dome and a narrow brim rolled up at its sides. */
float derby(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.14);
  vec3 c = at - vec3(0.0, 0.86, 0.0);
  float dome = max(ellipsoid(c, vec3(0.42, 0.46, 0.42)), -c.y);
  float roll = 0.08 * pow(abs(c.x) / 0.56, 2.0);
  float brim = drum(vec3(at.x, at.y - roll, at.z), 0.56, 0.84, 0.88, 0.018);
  float band = step(c.y, 0.09) * step(dome, brim);

  tone = mix(linear(vec3(0.42, 0.27, 0.17)), linear(vec3(0.18, 0.11, 0.08)), max(band, step(brim, dome) * 0.4));

  return min(dome, brim);
}
#endif

#if HAT == 11
/* A cowboy's hat: a tall creased crown with a braided band, and a wide brim curled up at its sides. */
float cowboy(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, -0.06);
  vec3 c = at - vec3(0.0, 0.84, 0.0);
  float crease = 0.08 * (1.0 - smoothstep(0.0, 0.14, abs(c.x))) * smoothstep(0.3, 0.52, c.y);
  float dents = 0.05 * smoothstep(0.1, 0.4, abs(c.z)) * smoothstep(0.25, 0.5, c.y);
  float crown = max(ellipsoid(vec3(c.x * (1.0 + dents * 3.0), c.y + crease, c.z) - vec3(0.0, 0.1, 0.0), vec3(0.42, 0.5, 0.48)), -c.y);
  float curl = 0.28 * pow(clamp(abs(at.x) / 0.88, 0.0, 1.0), 2.4) - 0.05 * smoothstep(0.0, 0.8, abs(at.z));
  float brim = drum(vec3(at.x, at.y - curl, at.z), 0.88, 0.82, 0.86, 0.016);
  float band = step(c.y, 0.11) * step(0.03, c.y) * step(crown, brim);

  tone = mix(linear(vec3(0.84, 0.74, 0.58)), linear(vec3(0.3, 0.2, 0.13)), band * (0.7 + 0.3 * step(0.5, fract(atan(at.x, at.z) * 6.0))));

  return min(crown, brim);
}
#endif

#if HAT == 12
/* A chef's white toque: a pleated band and a puffed top of soft folds. */
float chef(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.06);
  float pleat = 0.012 * sin(atan(at.x, at.z) * 18.0);
  float band = drum(at, 0.47 + pleat, 0.8, 1.16, 0.05);
  vec3 top = at - vec3(0.0, 1.32, 0.0);
  float puff = ellipsoid(top, vec3(0.58, 0.32, 0.54)) - 0.03 * sin(atan(top.x, top.z) * 7.0) * smoothstep(-0.1, 0.2, top.y);
  float toque = melt(band, puff, 0.12);
  float shade = smoothstep(1.08, 1.22, at.y) * (0.5 + 0.5 * sin(atan(at.x, at.z) * 7.0));

  tone = mix(linear(vec3(0.97, 0.97, 0.96)), linear(vec3(0.84, 0.85, 0.88)), shade * 0.6 + step(at.y, 1.14) * (0.5 + 0.5 * sin(atan(at.x, at.z) * 18.0)) * 0.25);

  return toque;
}
#endif

#if HAT == 13
/* A propeller beanie: a cap of four colored panels, a little peak, and a propeller on top that spins. */
float propeller(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, -0.1);
  vec3 c = at - vec3(0.0, 0.6, 0.0);
  float cap = max(abs(length(c) - 0.66) - 0.035, 0.12 - c.y);
  vec3 front = at - vec3(0.0, 0.76, 0.6);
  front.yz = turn(front.yz, 0.35);
  float peak = ellipsoid(front, vec3(0.3, 0.03, 0.22));
  float stem = strand(at, vec3(0.0, 1.24, 0.0), vec3(0.0, 1.42, 0.0), 0.04, 0.035);
  vec3 spin = at - vec3(0.0, 1.43, 0.0);
  spin.xz = turn(spin.xz, u_time * 9.0);
  float blades = ellipsoid(vec3(abs(spin.x) - 0.24, spin.y, spin.z), vec3(0.24, 0.025, 0.08));
  float hub = length(at - vec3(0.0, 1.45, 0.0)) - 0.055;
  float panel = floor(fract(atan(at.x, at.z) / 6.2832 + 0.125) * 4.0);

  tone = panel < 0.5 ? linear(vec3(0.92, 0.2, 0.2)) : panel < 1.5 ? linear(vec3(0.98, 0.8, 0.18)) : panel < 2.5 ? linear(vec3(0.2, 0.5, 0.92)) : linear(vec3(0.2, 0.7, 0.35));

  if (peak < cap) {
    tone = linear(vec3(0.92, 0.2, 0.2));
  }

  float propeller = min(min(stem, blades), hub);

  if (propeller < min(cap, peak)) {
    tone = hub < blades ? linear(vec3(0.98, 0.8, 0.18)) : linear(vec3(0.95, 0.95, 0.96));
  }

  return min(min(cap, peak), propeller);
}
#endif

#if HAT == 14
/* A traffic cone worn as a hat: orange, two white reflective bands, on its square black base. */
float cone(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.12);
  float body = max(strand(at, vec3(0.0, 0.84, 0.0), vec3(0.0, 1.72, 0.0), 0.48, 0.06), 0.84 - at.y);
  vec3 plate = abs(at - vec3(0.0, 0.84, 0.0)) - vec3(0.6, 0.03, 0.6);
  float base = length(max(plate, 0.0)) + min(max(plate.x, max(plate.y, plate.z)), 0.0) - 0.03;
  float bands = max(step(1.12, at.y) * step(at.y, 1.24), step(1.4, at.y) * step(at.y, 1.49));

  tone = mix(linear(vec3(1.0, 0.4, 0.07)), linear(vec3(0.96, 0.96, 0.94)), bands);

  if (base < body) {
    tone = linear(vec3(0.1, 0.1, 0.11));
  }

  return min(body, base);
}
#endif

#if HAT == 15
/* A tinfoil hat: a crumpled cone of foil, its creases catching the light. */
float tinfoil(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, -0.12);
  float crumple = 0.035 * sin(at.x * 23.0 + 1.3) * sin(at.y * 19.0 + at.z * 7.0) * sin(at.z * 21.0 + 0.7);
  float hat = max(strand(at, vec3(0.0, 0.78, 0.0), vec3(0.03, 1.52, 0.0), 0.6, 0.05) + crumple, 0.8 - at.y + 0.02 * sin(atan(at.x, at.z) * 9.0));
  float facet = 0.5 + 0.5 * sin(at.x * 31.0 + at.y * 17.0) * sin(at.z * 27.0 - at.y * 13.0);

  tone = linear(mix(vec3(0.58, 0.6, 0.64), vec3(0.95, 0.96, 0.98), facet));

  return hat;
}
#endif

#if HAT == 16
/* A clown's wig: a fluffy puff of rainbow curls over each ear and one at the back of the head. */
float clown(vec3 at, out vec3 tone) {
  vec3 side = vec3(abs(at.x), at.yz);
  float curls = 0.045 * sin(at.x * 26.0) * sin(at.y * 24.0 + 1.0) * sin(at.z * 25.0 + 2.0);
  float puffs = min(length(side - vec3(0.8, 0.7, -0.1)) - 0.4, length(at - vec3(0.0, 0.82, -0.6)) - 0.44) + curls;
  float hue = atan(at.y - 0.6, at.x) * 0.32 + at.z * 0.4;

  tone = linear(clamp(0.6 + 0.6 * cos(6.2832 * (hue + vec3(0.0, 0.33, 0.67))), 0.0, 1.0));

  return puffs;
}
#endif
`;

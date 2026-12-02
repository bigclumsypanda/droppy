/**
 * Fitted like the rest of the wardrobe (`figure`, the neck's height `u_neck.x`, the bow tie's place `u_tie`); each is
 * compiled only into the program of a look that wears it (`OUTFIT` 5-10).
 */
export const COMPANION_MEME_OUTFIT_GLSL = `
#if OUTFIT >= 5
/* Round the neck: how far a point is from a ring lying on the body at the neck's height, drop lower in front. */
vec2 necklace(vec3 at, float out3, float drop) {
  float front = max(normalize(vec3(at.x, 0.0, at.z) + 0.0001).z, 0.0);

  return vec2(figure(at) - out3, at.y - u_neck.x + drop * front * front);
}
#endif

#if OUTFIT == 5
/* A heavy gold chain hanging low in front, its links catching the light, and a round medallion on it. */
float chain(vec3 at, out vec3 tone) {
  vec2 ring = necklace(at, 0.035, 0.16);
  float around = atan(at.x, at.z);
  float link = 0.5 + 0.5 * cos(around * 46.0);
  float links = length(ring) - 0.036 - 0.012 * link;
  vec3 hang = at - u_tie - u_tieOut * 0.05 + vec3(0.0, 0.2, 0.0);
  float medal = max(length(hang - u_tieOut * dot(hang, u_tieOut)) - 0.12, abs(dot(hang, u_tieOut)) - 0.025);

  tone = linear(vec3(1.0, 0.78, 0.26)) * (0.75 + 0.35 * link);

  if (medal < links) {
    float rim = smoothstep(0.08, 0.1, length(hang - u_tieOut * dot(hang, u_tieOut)));

    tone = mix(linear(vec3(0.98, 0.82, 0.3)), linear(vec3(0.82, 0.58, 0.14)), rim);
  }

  return min(links, medal);
}
#endif

#if OUTFIT == 6
/* A tuxedo: a black jacket over the lower body, open in front on a white shirt with two studs, and a black bow tie. */
float tuxedo(vec3 at, out vec3 tone) {
  float snug = figure(at);
  float jacket = max(snug - 0.03, at.y - u_neck.x - 0.06);
  float bow = ribbon(at, u_tie, u_tieOut, vec3(1.0, 0.0, 0.0), vec3(0.08, 0.08, 0.09), tone);
  // The shirt shows in a V that opens upward from the jacket's buttons.
  float vee = abs(at.x) - 0.1 - 0.3 * clamp((at.y - u_neck.y) / (u_neck.x - u_neck.y), 0.0, 1.0);
  float shirt = step(vee, 0.0) * step(0.0, at.z);
  float lapel = (1.0 - smoothstep(0.0, 0.05, abs(vee + 0.02))) * step(0.0, at.z) * 0.6;
  float stud = 1.0 - smoothstep(0.02, 0.03, length(vec2(at.x, fract((at.y - u_neck.x) * 6.0 + 0.5) / 6.0 - 0.083)));

  if (bow < jacket) {
    return bow;
  }

  tone = mix(linear(vec3(0.06, 0.06, 0.07)), linear(vec3(0.96, 0.96, 0.95)), shirt * (1.0 - stud * step(at.y, u_neck.x - 0.12)));
  tone = mix(tone, linear(vec3(0.14, 0.14, 0.16)), lapel * (1.0 - shirt));

  return jacket;
}
#endif

#if OUTFIT == 7
/* A dark hoodie: it covers the lower body, its hood lies folded behind the neck, and two drawstrings hang in front. */
float hoodie(vec3 at, out vec3 tone) {
  float snug = figure(at);
  float body = max(snug - 0.045, at.y - u_neck.x - 0.04);
  vec3 back = at - vec3(0.0, u_neck.x + 0.16, 0.0);
  float hood = max(ellipsoid(back + vec3(0.0, 0.0, 0.5 * u_fit.x), vec3(0.9, 0.36, 0.62)), -snug - 0.02);
  hood = max(hood, at.z + 0.05);
  vec3 side = vec3(abs(at.x), at.yz);
  vec3 string = u_tie + u_tieOut * 0.06 + vec3(0.1, 0.02, 0.0);
  float strings = strand(side, string, string + vec3(0.02, -0.2, 0.03), 0.018, 0.014);
  float pocket = step(abs(at.x), 0.36) * step(at.y, u_neck.y + 0.42) * step(u_neck.y + 0.16, at.y) * step(0.0, at.z);

  tone = linear(vec3(0.16, 0.16, 0.18)) * (1.0 - 0.18 * pocket);

  if (strings < min(body, hood)) {
    tone = linear(vec3(0.9, 0.9, 0.9));
  }

  return min(min(body, hood), strings);
}
#endif

#if OUTFIT == 8
/* A red bandana knotted round the neck, its point hanging down the front, printed with pale paisley dots. */
float bandana(vec3 at, out vec3 tone) {
  float band = length(necklace(at, 0.02, 0.04) / vec2(0.06, 0.09)) * 0.06 - 0.06;
  vec3 from = at - u_tie - u_tieOut * 0.02;
  vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), u_tieOut));
  vec3 down = cross(u_tieOut, across);
  vec2 flat2 = vec2(dot(from, across), -dot(from, down));
  float edge = max(abs(flat2.x) - 0.36 + flat2.y * 1.0, -flat2.y);
  float flap = max(max(edge, abs(dot(from, u_tieOut)) - 0.03), flat2.y - 0.36);
  float print = 1.0 - smoothstep(0.012, 0.02, length(fract(vec2(at.x * 9.0 + at.y * 3.0, at.y * 9.0 - at.z * 4.0)) - 0.5) / 9.0);

  tone = mix(linear(vec3(0.78, 0.1, 0.12)), linear(vec3(0.97, 0.92, 0.88)), print * 0.85);

  return min(band, flap * 0.8);
}
#endif

#if OUTFIT == 9
/* A Hawaiian lei: a ring of flowers round the neck, white and pink with yellow hearts, a leaf now and then. */
float lei(vec3 at, out vec3 tone) {
  vec2 ring = necklace(at, 0.05, 0.14);
  float around = atan(at.x, at.z) * 15.9;
  float bloom = 0.5 + 0.5 * cos(around);
  float flowers = length(ring) - 0.05 - 0.035 * bloom;
  float which = mod(floor(around / 6.2832 + 0.5), 3.0);
  float heart = smoothstep(0.75, 0.95, bloom) * smoothstep(0.0, 0.04, -ring.x + 0.07);

  tone = which < 0.5 ? linear(vec3(0.99, 0.97, 0.92)) : which < 1.5 ? linear(vec3(0.98, 0.5, 0.66)) : linear(vec3(0.99, 0.72, 0.4));
  tone = mix(tone, linear(vec3(0.3, 0.62, 0.24)), (1.0 - smoothstep(0.08, 0.2, bloom)) * 0.8);
  tone = mix(tone, linear(vec3(1.0, 0.82, 0.2)), heart);

  return flowers;
}
#endif

#if OUTFIT == 10
/* A clown's ruff: a wide pleated collar round the neck, its pleats white and colored by turns. */
float ruff(vec3 at, out vec3 tone) {
  float around = atan(at.x, at.z);
  float pleat = 0.5 + 0.5 * cos(around * 26.0);
  vec2 ring = necklace(at, -0.02, 0.0);
  float collar = max(abs(ring.y + 0.035 * pleat * smoothstep(0.0, 0.3, ring.x)) - 0.05, ring.x - 0.25);
  float stripe = step(0.5, fract(around * 26.0 / 6.2832 * 0.5));

  tone = mix(linear(vec3(0.98, 0.97, 0.95)), linear(vec3(0.95, 0.3, 0.42)), stripe) * (0.78 + 0.22 * pleat);

  return collar * 0.8;
}
#endif
`;

/**
 * Pieces that make a character preset read at a glance, each a generic object: hats in the head's own space (`HAT`
 * 17-19, as `CompanionMemeHatShaders`) and outfits fitted to the body like the tuxedo (`OUTFIT` 11-14). Each is
 * compiled only into the program of a look that wears it.
 */
export const COMPANION_CHARACTER_GLSL = `
#if HAT == 17
/* A pirate's tricorne of worn brown leather: its brim cocked up into three walls with a corner pointing forward, a red bandana under it. */
float tricorn(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.07);
  // Wider than the head it sits on: squeezing space sideways only shortens distances, so the field stays safe.
  at.xz /= 1.22;
  float around = atan(at.x, at.z);
  float ring = length(at.xz);
  float corner = 0.5 + 0.5 * cos(3.0 * around);
  float reach = 0.6 + 0.26 * corner * corner;
  float rise = 0.26 * smoothstep(0.38, 0.8, ring) * (1.0 - 0.85 * corner);
  float brim = max((abs(at.y - 0.82 - rise) - 0.024) * 0.7, ring - reach);
  vec3 c = at - vec3(0.0, 0.82, 0.0);
  float crown = max(ellipsoid(c, vec3(0.42, 0.52, 0.42)), -c.y);
  float rim = smoothstep(reach - 0.06, reach - 0.015, ring) * step(brim, crown);
  float bandana = step(c.y, 0.08) * step(crown, brim);

  tone = mix(linear(vec3(0.25, 0.16, 0.1)), linear(vec3(0.5, 0.36, 0.22)), rim * 0.7);
  tone = mix(tone, linear(vec3(0.74, 0.1, 0.1)), bandana);

  return min(brim, crown);
}
#endif

#if HAT == 18 || HAT == 19
/* An ear growing from the side of the head, from base to tip: a blade flattened front to back, widest near its base. */
float earBlade(vec3 side, vec3 base, vec3 tip, float wide, float thick) {
  vec3 along = tip - base;
  float span = length(along);
  vec3 axis = along / span;
  vec3 off = side - base;
  float part = clamp(dot(off, axis), 0.0, span);
  vec3 across = off - axis * part;
  float width = max(wide * (1.0 - part / span) * (0.55 + 0.45 * smoothstep(0.0, 0.25 * span, part)), 0.012);

  return (length(vec2(length(across.xy) / width, across.z / thick)) - 1.0) * min(width, thick) * 0.8;
}
#endif

#if HAT == 18
/* Long pointed goblin ears of olive-green skin, reaching out and a little up from the sides of the head, pink inside. */
float elfears(vec3 at, out vec3 tone) {
  vec3 side = vec3(abs(at.x), at.y, at.z);
  float ear = earBlade(side, vec3(0.78, 0.5, -0.04), vec3(1.36, 0.8, -0.18), 0.31, 0.07);
  float inner = smoothstep(0.02, 0.06, side.z + 0.1 + 0.2 * (side.x - 0.8)) * smoothstep(1.4, 1.0, side.x);
  float wrinkle = 0.5 + 0.5 * sin(side.x * 34.0 + side.y * 9.0);

  tone = mix(linear(vec3(0.52, 0.64, 0.32)), linear(vec3(0.78, 0.6, 0.5)), inner * 0.55) * (0.92 + 0.08 * wrinkle);

  return ear;
}
#endif

#if HAT == 19
/* An ogre's ears: two short green stalks on the sides of the head, each opening into a little trumpet bell. */
float ogreears(vec3 at, out vec3 tone) {
  vec3 side = vec3(abs(at.x), at.y, at.z);
  vec3 base = vec3(0.7, 0.62, 0.0);
  vec3 end = vec3(1.08, 0.86, 0.0);
  vec3 axis = normalize(end - base);
  float stalk = strand(side, base, end, 0.075, 0.07);
  float bell = strand(side, end - axis * 0.1, end + axis * 0.05, 0.08, 0.17);
  float hollow = strand(side, end - axis * 0.04, end + axis * 0.12, 0.05, 0.14);
  float ears = max(min(stalk, bell), -hollow);

  tone = linear(vec3(0.53, 0.68, 0.3)) * (1.0 - 0.35 * smoothstep(0.0, -0.03, hollow - 0.02));

  return ears;
}
#endif

#if OUTFIT >= 11
/* How far from a coat worn over the lower body; open is how far inside the V it opens on in front (below 0 inside). */
float coatOver(vec3 at, float out3, float spread, out float open) {
  float rise = clamp((at.y - u_neck.y) / (u_neck.x - u_neck.y), 0.0, 1.0);

  open = mix(9.0, abs(at.x) - 0.06 - spread * rise, step(0.0, at.z));

  return max(figure(at) - out3, at.y - u_neck.x - 0.06);
}
#endif

#if OUTFIT == 11
/* A hermit's rough robe of sand-colored cloth, wrapped across the front over a brown tunic, a cord round the waist. */
float robe(vec3 at, out vec3 tone) {
  float open;
  float cloth = coatOver(at, 0.045, 0.12, open);
  float wrap = at.x + 0.25 * (at.y - u_neck.x) + 0.04;
  float under = (1.0 - smoothstep(-0.01, 0.01, open)) * step(0.0, -wrap);
  float fold = 1.0 - smoothstep(0.0, 0.03, abs(wrap)) * step(0.0, at.z);
  float cord = 1.0 - smoothstep(0.012, 0.022, abs(at.y - mix(u_neck.y, u_neck.x, 0.3)));
  float weave = 0.5 + 0.5 * sin(at.y * 90.0) * sin(at.x * 70.0 + at.z * 40.0);

  tone = linear(vec3(0.76, 0.66, 0.48)) * (0.9 + 0.1 * weave) * (0.75 + 0.25 * fold);
  tone = mix(tone, linear(vec3(0.38, 0.27, 0.17)), max(under, cord * 0.9));

  return cloth;
}
#endif

#if OUTFIT == 12
/* A scientist's white lab coat, open in a V on a pale blue shirt, with grey lapels and a blue pen in the breast pocket. */
float labcoat(vec3 at, out vec3 tone) {
  float open;
  float coat = coatOver(at, 0.04, 0.34, open);
  float shirt = 1.0 - smoothstep(-0.005, 0.005, open);
  float lapel = (1.0 - smoothstep(0.0, 0.07, abs(open - 0.035))) * (1.0 - shirt) * step(0.0, at.z);
  vec2 pocket = vec2(at.x + 0.3, at.y - mix(u_neck.y, u_neck.x, 0.4));
  float front = step(0.0, at.z) * (1.0 - shirt);
  float pen = step(abs(pocket.x - 0.05), 0.016) * step(-0.02, pocket.y) * step(pocket.y, 0.12) * front;
  float seam = (1.0 - smoothstep(0.0, 0.012, abs(pocket.y + 0.02))) * step(abs(pocket.x), 0.11) * front;

  tone = mix(linear(vec3(0.95, 0.96, 0.97)), linear(vec3(0.6, 0.8, 0.93)), shirt);
  tone = mix(tone, linear(vec3(0.78, 0.8, 0.83)), max(lapel, seam));
  tone = mix(tone, linear(vec3(0.15, 0.35, 0.85)), pen);

  return coat;
}
#endif

#if OUTFIT == 13
/* A black leather biker jacket with wide lapels and a silver zip, open on a dark grey shirt; the leather shines in streaks. */
float jacket(vec3 at, out vec3 tone) {
  float open;
  float leather = coatOver(at, 0.05, 0.22, open);
  float shirt = 1.0 - smoothstep(-0.005, 0.005, open);
  float lapel = (1.0 - smoothstep(0.0, 0.09, abs(open - 0.045))) * (1.0 - shirt) * step(0.0, at.z);
  float zip = (1.0 - smoothstep(0.008, 0.016, abs(open - 0.012))) * (1.0 - shirt) * step(0.0, at.z) * step(at.y, mix(u_neck.y, u_neck.x, 0.5));
  float sheen = smoothstep(0.55, 0.95, sin(at.x * 7.0 + at.y * 5.0 + 1.2));

  tone = mix(linear(vec3(0.07, 0.065, 0.07)), linear(vec3(0.3, 0.29, 0.31)), sheen * 0.6);
  tone = mix(tone, linear(vec3(0.12, 0.115, 0.12)), lapel);
  tone = mix(tone, linear(vec3(0.24, 0.25, 0.27)), shirt);
  tone = mix(tone, linear(vec3(0.82, 0.83, 0.86)), zip);

  return leather;
}
#endif

#if OUTFIT == 14
/* A space ranger's suit: white plates over the body, green on the sides, a purple collar round the neck, and a chest panel of three buttons. */
float spacesuit(vec3 at, out vec3 tone) {
  float suit = max(figure(at) - 0.05, at.y - u_neck.x - 0.02);
  float collar = length(necklace(at, 0.05, 0.02) / vec2(0.07, 0.06)) * 0.06 - 0.06;
  float sides = smoothstep(0.42, 0.46, abs(at.x)) + step(at.z, -0.1);
  vec2 panel = vec2(at.x, at.y - mix(u_neck.y, u_neck.x, 0.55));
  float plate = step(abs(panel.x), 0.22) * step(abs(panel.y), 0.12) * step(0.0, at.z);
  float buttons = 1.0 - smoothstep(0.03, 0.04, length(vec2(mod(panel.x + 0.21, 0.14) - 0.07, panel.y)));
  float which = floor((panel.x + 0.21) / 0.14);

  tone = mix(linear(vec3(0.94, 0.95, 0.96)), linear(vec3(0.42, 0.78, 0.26)), clamp(sides, 0.0, 1.0));
  tone = mix(tone, linear(vec3(0.72, 0.74, 0.78)), plate);
  tone = mix(tone, which < 0.5 ? linear(vec3(0.9, 0.15, 0.15)) : which < 1.5 ? linear(vec3(0.2, 0.75, 0.3)) : linear(vec3(0.2, 0.45, 0.95)), buttons * plate);

  if (collar < suit) {
    tone = linear(vec3(0.48, 0.3, 0.7));

    return collar * 0.8;
  }

  return suit;
}
#endif
`;

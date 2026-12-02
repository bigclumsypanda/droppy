/**
 * `h` is the point in the head's own space, `f` where it is on the face (by direction), `front` how far it faces
 * forward (0 at the sides and behind), `part` the part it is on (`CompanionAnimalShaders`) and `on` how much it is on
 * that part rather than the round body. Colors are sRGB uniforms (`u_fur`, `u_mark`, `u_pale`, `u_patch`, `u_skin`
 * the nose, inner ears and paws, `u_iris`); `u_pattern` says how much of each marking the coat has.
 */
export const COMPANION_COAT_GLSL = `
#if FIGURE >= 4
/* A soft-edged ellipse on the face, 0..1. */
float spot(vec2 f, vec2 center, vec2 radii, float soft) {
  return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, length((f - center) / radii));
}

/* Blotches that look scattered by chance: positive and negative lumps over the body. */
float blotches(vec3 h, float scale) {
  return sin(h.x * 3.3 * scale + 0.7) * sin(h.y * 2.9 * scale + 1.9) * sin(h.z * 3.1 * scale + 0.4) + 0.35 * sin(h.x * 7.1 * scale + h.y * 5.3 * scale + h.z * 2.0);
}

/* Small round spots all over (a Dalmatian's, a snowy owl's), 0..1. */
float dots(vec3 h, float size, float radius) {
  vec3 cell = h * size;
  vec3 near = fract(cell) - 0.5;
  vec3 jitter = 0.22 * vec3(sin(dot(floor(cell), vec3(12.9, 78.2, 37.7))), sin(dot(floor(cell), vec3(39.3, 11.1, 83.4))), sin(dot(floor(cell), vec3(73.1, 52.2, 9.7))));

  return 1.0 - smoothstep(radius - 0.03, radius + 0.03, length(near - jitter));
}

vec3 coat(vec3 h, vec2 f, float front, float part, float on) {
  vec3 fur = linear(u_fur);
  vec3 mark = linear(u_mark);
  vec3 pale = linear(u_pale);
  vec3 skin = linear(u_skin);
  float onEar = on * step(0.5, part) * step(part, 1.5);
  float onTail = on * step(2.5, part) * step(part, 3.5);
  float face = smoothstep(0.35, 0.75, front);
  float belly = smoothstep(-0.12, -0.5, h.y) * (1.0 - smoothstep(0.35, 0.7, abs(h.x))) * smoothstep(0.1, 0.5, h.z);
  vec3 color = fur;
  vec3 side = vec3(abs(h.x), h.yz);

#if FIGURE == 4
  // A cat. x: tabby stripes round its back and an M on its brow; y: a white bib and muzzle; z: dark points (ears,
  // a mask round the nose, the tail); w: calico patches.
  float around = atan(h.x, -h.z);
  float bands = smoothstep(0.25, 0.55, sin(h.y * 9.0 + 2.4 * cos(around * 1.7) + 1.0)) * (1.0 - face);
  float lane = abs(f.x) > 0.055 ? abs(abs(f.x) - 0.11) : abs(f.x);
  float brow = (1.0 - smoothstep(0.016, 0.03, lane)) * smoothstep(0.3, 0.34, f.y - 0.25 * abs(f.x)) * (1.0 - smoothstep(0.52, 0.6, f.y)) * (1.0 - step(0.16, abs(f.x))) * face;
  float cheekLines = (1.0 - smoothstep(0.015, 0.03, abs(f.y + 0.02 - (abs(f.x) - 0.45) * 0.35))) * smoothstep(0.42, 0.5, abs(f.x)) * (1.0 - smoothstep(0.62, 0.7, abs(f.x)));
  color = mix(color, mark, u_pattern.x * max(max(bands, brow), max(cheekLines * face, onTail * step(0.5, fract(h.y * 4.0 + h.x * 2.0)))));
  float blot = blotches(h, 1.0);
  color = mix(color, linear(u_patch), u_pattern.w * smoothstep(0.16, 0.24, blot));
  color = mix(color, mark, u_pattern.w * smoothstep(0.16, 0.24, -blot - 0.12));
  float mask = spot(f, vec2(0.0, -0.1), vec2(0.42, 0.36), 0.35) * face;
  color = mix(color, mark, u_pattern.z * max(max(mask, onTail), onEar * 0.9));
  float muzzle = max(spot(vec2(abs(f.x), f.y), vec2(0.11, -0.19), vec2(0.17, 0.12), 0.25), spot(f, vec2(0.0, -0.25), vec2(0.12, 0.12), 0.3)) * face;
  color = mix(color, linear(u_pale), u_pattern.y * max(muzzle, belly));
  vec3 base = vec3(0.46 * u_blob.x, 0.66 * u_blob.y, 0.02);
  color = mix(color, skin, onEar * coneFront(side, base, base + vec3(0.2, 0.62, -0.06) * u_breed.x, 0.35, 0.045, normalize(vec3(0.25, 0.0, 1.0))) * 0.85);
  color = mix(color, mark, on * step(6.5, part) * step(part, 7.5));
#elif FIGURE == 5
  // A rat. x: a dark hood over the head and shoulders, running down its back; y: a light belly. Its ears, paws and
  // tail are bare pink skin.
  float hood = max(smoothstep(-0.05, 0.08, h.y + 0.25 * h.z), (1.0 - smoothstep(0.1, 0.18, abs(h.x))) * smoothstep(0.1, -0.2, h.z));
  color = mix(color, mark, u_pattern.x * hood);
  color = mix(color, pale, u_pattern.y * belly);
  color = mix(color, mix(skin, fur, 0.25), onEar);
  color = mix(color, skin, on * step(4.5, part) * step(part, 5.5));
  color = mix(color, mix(skin, vec3(0.6, 0.45, 0.45), 0.2), onTail);
#elif FIGURE == 6
  // A dog. x: a dark saddle over its back; y: light fur on its muzzle, cheeks, brows and chest (more of it for a husky's
  // mask, from 1.5); z: a dark mask on the muzzle and ears; w: spots all over.
  float onMuzzle = on * step(1.5, part) * step(part, 2.5);
  float saddle = smoothstep(0.06, -0.06, h.z) * smoothstep(-0.55, -0.4, h.y) * (1.0 - smoothstep(0.6, 0.72, h.y));
  color = mix(color, mark, u_pattern.x * saddle);
  float cheeks = max(onMuzzle, spot(vec2(abs(f.x), f.y), vec2(0.36, -0.16), vec2(0.24, 0.17), 0.4) * face);
  float browDots = spot(vec2(abs(f.x), f.y), vec2(0.24, 0.33), vec2(0.07, 0.045), 0.3) * face * step(u_pattern.y, 1.4);
  float husky = smoothstep(1.4, 1.6, u_pattern.y) * face * (1.0 - smoothstep(0.18, 0.26, f.y - 0.5 * abs(abs(f.x) - 0.3)));
  float blaze = (1.0 - smoothstep(0.035 + 0.05 * smoothstep(0.4, 0.05, f.y), 0.06 + 0.05 * smoothstep(0.4, 0.05, f.y), abs(f.x))) * smoothstep(0.55, 0.4, f.y) * face * step(1.1, u_pattern.y) * step(u_pattern.y, 1.4);
  color = mix(color, pale, min(u_pattern.y, 1.0) * max(max(cheeks, belly), max(max(browDots, husky), blaze)));
  // A pug's black mask: its muzzle, round its eyes and its ears; and the wrinkles of its brow (u_breed.w).
  float mask = max(max(onMuzzle * 0.95, onEar), spot(f, vec2(0.0, -0.08), vec2(0.5, 0.34), 0.35) * face);
  color = mix(color, mark, u_pattern.z * mask);
  float wrinkles = (1.0 - smoothstep(0.008, 0.016, abs(fract((f.y + 0.06 * cos(f.x * 4.0)) * 22.0) - 0.5) / 22.0)) * smoothstep(0.26, 0.3, f.y) * (1.0 - smoothstep(0.38, 0.42, f.y)) * (1.0 - smoothstep(0.16, 0.24, abs(f.x))) * face;
  color = mix(color, color * 0.55, u_breed.w * wrinkles);
  color = mix(color, mark, u_pattern.w * dots(h, 4.2, 0.27) * (1.0 - onMuzzle * 0.8));
  // Ears a little darker than the head; pricked ones lighter inside.
  color = mix(color, color * 0.72, onEar * (1.0 - u_pattern.z));
  vec3 earBase = vec3(0.48 * u_blob.x, 0.64 * u_blob.y, 0.0);
  color = mix(color, pale, onEar * step(0.5, u_breed.x) * step(u_breed.x, 1.5) * coneFront(side, earBase, earBase + vec3(0.22, 0.56, -0.05), 0.36, 0.07, normalize(vec3(0.2, 0.0, 1.0))) * 0.9);
#elif FIGURE == 7
  // A hamster. x: a dark stripe down its back; y: a light belly, muzzle and cheeks; z: white brows over its eyes;
  // w: black patches on white. Its ears, paws and feet are pink.
  float stripe = (1.0 - smoothstep(0.08, 0.16, abs(h.x))) * smoothstep(0.2, -0.2, h.z) * smoothstep(-0.4, 0.2, h.y);
  color = mix(color, mark, u_pattern.x * stripe);
  float blot = blotches(h, 0.85);
  color = mix(color, mark, u_pattern.w * smoothstep(0.1, 0.18, blot) * (1.0 - face * 0.6));
  float onCheek = on * step(3.5, part) * step(part, 4.5);
  float muzzle = spot(f, vec2(0.0, -0.16), vec2(0.24, 0.16), 0.4) * face;
  color = mix(color, pale, u_pattern.y * max(max(belly, muzzle), onCheek * smoothstep(-0.2, -0.38, h.y)));
  color = mix(color, pale, u_pattern.z * spot(vec2(abs(f.x), f.y), vec2(0.3, 0.3), vec2(0.1, 0.06), 0.4) * face);
  color = mix(color, mix(skin, fur, 0.35), onEar);
  color = mix(color, skin, on * step(4.5, part));
#elif FIGURE == 8
  // A panda: white with black ears, arms and feet, a band over its shoulders and patches round its eyes that droop
  // outward. (Its coat only chooses the dark color.)
  float band = smoothstep(-0.12, -0.28, h.y) * (1.0 - smoothstep(-0.62, -0.5, h.y)) * (1.0 - face * 0.85);
  vec2 patchAt = vec2(abs(f.x), f.y) - vec2(0.3, 0.03);
  patchAt = vec2(patchAt.x * cos(0.6) - patchAt.y * sin(0.6), patchAt.x * sin(0.6) + patchAt.y * cos(0.6));
  float patches = spot(patchAt, vec2(0.0), vec2(0.18, 0.27) * mix(1.0, 1.1, u_breed.x), 0.1) * face;
  float dark = max(max(onEar, on * step(4.5, part)), max(band, patches));
  color = mix(color, mark, dark);
#elif FIGURE == 9
  // An owl. x: spots or bars; y: its facial disc, in the light color (z: shaped like a heart), with a darker rim; w:
  // a light throat. Its beak and feet are u_skin.
  vec2 discAt = vec2(abs(f.x), f.y);
  // A heart: two lobes round the eyes meeting in a point at the beak.
  vec2 heartAt = discAt - vec2(0.0, -0.1 - 0.0);
  float heart = spot(vec2(heartAt.x, heartAt.y + 0.55 * heartAt.x), vec2(0.0, 0.02), vec2(0.42, 0.42), 0.05) * step(-0.36, heartAt.y - 0.6 * heartAt.x);
  float disc = max(spot(discAt, vec2(0.25, 0.07), vec2(0.3, 0.32), 0.06), u_pattern.z * heart);
  float rim = max(spot(discAt, vec2(0.25, 0.07), vec2(0.36, 0.38), 0.05), u_pattern.z * spot(vec2(heartAt.x, heartAt.y + 0.55 * heartAt.x), vec2(0.0, 0.02), vec2(0.48, 0.48), 0.05)) * face;
  float onWing = on * step(7.5, part) * step(part, 8.5);
  float scallops = smoothstep(0.55, 0.8, sin(h.y * 16.0 + abs(sin(h.x * 7.0)) * 3.0)) * onWing;
  float marks = mix(dots(h, 7.0, 0.2), smoothstep(0.6, 0.85, sin(h.y * 22.0 + sin(h.x * 9.0))), step(0.5, u_pattern.w)) * (1.0 - face * 0.7);
  color = mix(color, mark, max(scallops * 0.7, u_pattern.x * marks));
  color = mix(color, mix(fur, mark, 0.5), rim * (1.0 - disc) * 0.8);
  color = mix(color, pale, min(u_pattern.y, 1.0) * disc * face);
  color = mix(color, linear(u_patch), u_pattern.w * spot(f, vec2(0.0, -0.4), vec2(0.28, 0.12), 0.4) * face);
  color = mix(color, mix(fur, pale, 0.55), belly * (1.0 - onWing));
  color = mix(color, mark, on * step(6.5, part) * step(part, 7.5) * 0.5);
  color = mix(color, skin, on * max(step(5.5, part) * step(part, 6.5), step(8.5, part)));
#endif

  return color;
}
#endif
`;

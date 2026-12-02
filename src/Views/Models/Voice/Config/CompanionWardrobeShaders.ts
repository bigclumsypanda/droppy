/**
 * Hats live above `u_fit.y` and outfits below it, so one of each is worn together and a ray asks only about its zone.
 * `worn` answers how far a point is from all of it and the color of the nearest thing.
 *
 * What goes round the body is the body's own shape a little larger (`figure`); what sits at one place lies flat on
 * the surface there, at the places `CompanionAnchors` measures: `u_temple`/`u_templeOut` (a bow, mirrored a flower),
 * `u_tie`/`u_tieOut`, `u_cup`/`u_cupOut`, `u_end`/`u_endOut` (a scarf's hanging end), `u_clasp`, and `u_neck` (the
 * height things are worn round the neck at, and the body's lowest point). `u_shape.z` is how far a resting hat is
 * lifted or lowered to this head's height, `u_fit.x` how high the head reaches.
 *
 * A program is compiled for one hat (`HAT`: 1 leaf, 2 bow, 3 cap, 4 flower, 5 crown, 6 beanie, 7 party hat, 8-16
 * `CompanionMemeHatShaders`) and one outfit (`OUTFIT`: 1 scarf, 2 bow tie, 3 cape, 4 headphones, 5-10
 * `CompanionMemeOutfitShaders`): all of it in one program, inlined into every ray-march step, is more than a video
 * card's shader compiler takes.
 */
export const COMPANION_WARDROBE_GLSL = `
#if HAT == 4
/* A flower at the other temple: five white petals round a yellow heart, lying flat on the head. */
float flower(vec3 at, out vec3 tone) {
  // The other temple is the mirror of the bow's.
  vec3 from = vec3(-at.x, at.yz) - u_temple - u_templeOut * 0.03;
  vec3 lie = vec3(0.78, -0.63, 0.0);
  vec3 along = normalize(lie - u_templeOut * dot(lie, u_templeOut));
  vec3 local = vec3(dot(from, along), dot(from, cross(u_templeOut, along)), dot(from, u_templeOut));
  float spread = length(local.xy);
  float petal = 0.5 + 0.5 * cos(atan(local.y, local.x) * 5.0);
  float petals = max(spread - 0.115 - 0.075 * petal, abs(local.z) - 0.028);
  float heart = length(local - vec3(0.0, 0.0, 0.03)) - 0.062;

  tone = mix(linear(vec3(1.0, 0.8, 0.86)), linear(vec3(1.0, 0.97, 0.95)), smoothstep(0.06, 0.16, spread));

  if (heart < petals) {
    tone = linear(vec3(1.0, 0.78, 0.18));
  }

  return min(petals, heart);
}
#endif

#if HAT == 6
/*
 * A knitted beanie pulled over the top of the head: a ribbed dome, a turned-up cuff and a pompom. On a ball it is
 * a dome of its own (pulled over the tip, on a drop); on any other body it is the body's own top, a little larger.
 */
float beanie(vec3 at, out vec3 tone) {
#if FIGURE == 0
  float tip = u_shape.x;
  vec3 middle = vec3(0.0, 0.55 * tip, 0.0);
  float wide = mix(1.065, 0.8, tip);
  float brim = mix(0.5, 0.62, tip);
  float away = length(at - middle);
  float dome = max(away - wide, brim - at.y);
  float cuff = max(away - wide - 0.035, max(brim - at.y, at.y - brim - 0.17));
  float pompom = length(at - middle - vec3(0.0, wide + 0.06, 0.0)) - 0.13;
#else
  float brim = u_fit.x - 0.32;
  float snug = figure(at);
  float dome = max(snug - 0.065, brim - at.y);
  float cuff = max(snug - 0.1, max(brim - at.y, at.y - brim - 0.17));
  float pompom = length(at - vec3(0.0, u_fit.x + 0.12, 0.0)) - 0.13;
#endif
  float rib = 0.5 + 0.5 * sin(atan(at.x, at.z) * 16.0);

  tone = mix(linear(vec3(0.2, 0.52, 0.72)), linear(vec3(0.27, 0.62, 0.82)), rib);

  if (cuff < dome) {
    tone = linear(vec3(0.95, 0.93, 0.86));
  }

  if (pompom < min(dome, cuff)) {
    tone = linear(vec3(0.98, 0.8, 0.3));
  }

  return min(dome, min(cuff, pompom));
}
#endif

#if HAT == 7
/* A paper party hat, a little askew: a striped cone with a pompom on its point. */
float party(vec3 at, out vec3 tone) {
  at.xy = turn(at.xy, 0.12);

  vec3 point = vec3(0.0, 1.5, 0.0);
  float cone = max(strand(at, vec3(0.0, 0.84, 0.0), point, 0.33, 0.012), 0.86 - at.y);
  float pompom = length(at - point) - 0.065;
  float stripe = step(0.5, fract(at.y * 4.5 + atan(at.x, at.z) * 0.32));

  tone = mix(linear(vec3(0.98, 0.36, 0.5)), linear(vec3(1.0, 0.82, 0.3)), stripe);

  if (pompom < cone) {
    tone = linear(vec3(0.97, 0.96, 0.92));
  }

  return min(cone, pompom);
}
#endif

#if OUTFIT == 1
/* A woolly scarf round the neck, striped, with one end hanging down in front, lying on the body. */
float scarf(vec3 at, out vec3 tone) {
  float wrap = (length(vec2(figure(at) + 0.014, at.y - u_neck.x) / vec2(0.085, 0.125)) - 1.0) * 0.085;
  vec3 from = at - u_end - u_endOut * 0.02;
  vec3 lie = vec3(0.2, -1.0, 0.0);
  vec3 down = normalize(lie - u_endOut * dot(lie, u_endOut));
  vec3 local = vec3(dot(from, cross(u_endOut, down)), dot(from, down), dot(from, u_endOut));
  float tail = ellipsoid(local, vec3(0.105, 0.2, 0.045));
  float stripe = step(0.5, fract(wrap < tail ? atan(at.x, at.z) * 2.2 : local.y * 5.0 + 0.25));

  tone = mix(linear(vec3(0.9, 0.24, 0.26)), linear(vec3(0.97, 0.93, 0.84)), stripe);

  return min(wrap, tail);
}
#endif

#if OUTFIT == 3
/* A cape over the back, flaring toward its wavy hem, held by a band round the neck and a gold clasp. */
float cape(vec3 at, out vec3 tone) {
  float snug = figure(at);
  float hem = 1.0 - smoothstep(u_neck.y + 0.05, u_neck.x + 0.75, at.y);
  float wave = 0.02 * sin(atan(at.x, at.z) * 9.0) * hem;
  float cloth = max(abs(snug - 0.06 - 0.17 * hem - wave) - 0.022, max(at.z + 0.12, max(at.y - u_neck.x - 0.75, u_neck.y - 0.02 - at.y)));
  float band = length(vec2(snug, at.y - u_neck.x - 0.04)) - 0.04;
  float clasp = length(at - u_clasp) - 0.075;

  tone = mix(linear(vec3(0.74, 0.14, 0.24)), linear(vec3(0.5, 0.07, 0.17)), hem);

  if (clasp < min(cloth, band)) {
    tone = linear(vec3(1.0, 0.78, 0.22));
  }

  return min(cloth, min(band, clasp));
}
#endif

#if OUTFIT == 4
/* Headphones resting round the neck: a band behind and a cup on each side in front, each lying flat on the body. */
float headphones(vec3 at, out vec3 tone) {
  float band = max(length(vec2(figure(at) - 0.034, at.y - u_neck.x)) - 0.036, at.z - u_cup.z + 0.1);
  vec3 from = vec3(abs(at.x), at.yz) - u_cup - u_cupOut * 0.03;
  float deep = dot(from, u_cupOut);
  float across = length(from - u_cupOut * deep);
  float shell = ellipsoid(vec3(across, 0.0, deep), vec3(0.19, 0.19, 0.085));

  tone = linear(vec3(0.16, 0.17, 0.22));

  if (shell < band) {
    tone = mix(linear(vec3(0.95, 0.42, 0.3)), linear(vec3(0.2, 0.21, 0.27)), smoothstep(0.085, 0.1, across));
  }

  return min(band, shell);
}
#endif

#if HAT > 0
float hat(vec3 at, out vec3 tone) {
#if HAT == 1
  return leaf(at, tone);
#elif HAT == 2
  return ribbon(at, u_temple, u_templeOut, vec3(0.78, -0.63, 0.0), vec3(0.94, 0.25, 0.36), tone);
#elif HAT == 3
  return cap(at, tone);
#elif HAT == 4
  return flower(at, tone);
#elif HAT == 5
  return crown(at, tone);
#elif HAT == 6
  return beanie(at, tone);
#elif HAT == 7
  return party(at, tone);
#elif HAT == 8
  return tophat(at, tone);
#elif HAT == 9
  return fedora(at, tone);
#elif HAT == 10
  return derby(at, tone);
#elif HAT == 11
  return cowboy(at, tone);
#elif HAT == 12
  return chef(at, tone);
#elif HAT == 13
  return propeller(at, tone);
#elif HAT == 14
  return cone(at, tone);
#elif HAT == 15
  return tinfoil(at, tone);
#elif HAT == 16
  return clown(at, tone);
#elif HAT == 17
  return tricorn(at, tone);
#elif HAT == 18
  return elfears(at, tone);
#else
  return ogreears(at, tone);
#endif
}
#endif

#if OUTFIT > 0
float outfit(vec3 at, out vec3 tone) {
#if OUTFIT == 1
  return scarf(at, tone);
#elif OUTFIT == 2
  return ribbon(at, u_tie, u_tieOut, vec3(1.0, 0.0, 0.0), vec3(0.22, 0.3, 0.72), tone);
#elif OUTFIT == 3
  return cape(at, tone);
#elif OUTFIT == 4
  return headphones(at, tone);
#elif OUTFIT == 5
  return chain(at, tone);
#elif OUTFIT == 6
  return tuxedo(at, tone);
#elif OUTFIT == 7
  return hoodie(at, tone);
#elif OUTFIT == 8
  return bandana(at, tone);
#elif OUTFIT == 9
  return lei(at, tone);
#elif OUTFIT == 10
  return ruff(at, tone);
#elif OUTFIT == 11
  return robe(at, tone);
#elif OUTFIT == 12
  return labcoat(at, tone);
#elif OUTFIT == 13
  return jacket(at, tone);
#else
  return spacesuit(at, tone);
#endif
}
#endif

#if HAT > 0 || OUTFIT > 0
/* How far a point of the head's space is from what it wears, and that thing's color there. What goes over the eyes and under them is painted on the face. */
float worn(vec3 at, out vec3 tone) {
  tone = vec3(0.0);

  // Hats stay above the face and outfits below it: a point is in one zone or the other. A hat that rests on the head is at this head's height.
#if HAT > 0
  if (at.y > u_fit.y) {
    return hat(at - vec3(0.0, u_shape.z, 0.0), tone) * WORN;
  }
#endif
#if OUTFIT > 0
  if (at.y <= u_fit.y) {
    return outfit(at, tone) * WORN;
  }
#endif

  return 9.0;
}
#endif
`;

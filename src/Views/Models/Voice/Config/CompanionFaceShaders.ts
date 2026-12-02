/**
 * What is painted on the companion's face besides its eyes and mouth, in the face's own plane (`at`: by direction
 * from the body's middle, a round body's eyes at about (±0.27, 0.1)): where each animal has its eyes, nose and mouth
 * (`EYE_AT`, `EYE_SIZE`, `NOSE_Y`, `MOUTH_Y`), its nose, the "ω" its closed mouth makes, a cat's or a rat's whiskers,
 * and what is worn on the face (`facewear`, by `u_wear.y`: 1 glasses, 2 sunglasses, 3 pixel sunglasses as the
 * internet deals with it, 4 a monocle on a chain, 5 red and cyan 3D glasses, 6 a nose-and-moustache disguise, 7 a
 * clown's red nose, 8 a cyborg's steel plate and red eye, 9 a pirate's braided goatee). Part of the companion's fragment shader (`CompanionShaders`).
 */
export const COMPANION_FACE_GLSL = `
#if FIGURE == 4
const vec2 EYE_AT = vec2(0.28, 0.08);
const float EYE_SIZE = 1.0;
const float NOSE_Y = -0.075;
const float MOUTH_Y = -0.17;
#elif FIGURE == 5
const vec2 EYE_AT = vec2(0.29, 0.17);
const float EYE_SIZE = 0.9;
const float NOSE_Y = -0.13;
const float MOUTH_Y = -0.205;
#elif FIGURE == 6
const vec2 EYE_AT = vec2(0.29, 0.14);
const float EYE_SIZE = 1.0;
const float NOSE_Y = -0.1;
const float MOUTH_Y = -0.26;
#elif FIGURE == 7
const vec2 EYE_AT = vec2(0.3, 0.1);
const float EYE_SIZE = 1.0;
const float NOSE_Y = -0.06;
const float MOUTH_Y = -0.13;
#elif FIGURE == 8
const vec2 EYE_AT = vec2(0.29, 0.07);
const float EYE_SIZE = 0.9;
const float NOSE_Y = -0.13;
const float MOUTH_Y = -0.25;
#elif FIGURE == 9
const vec2 EYE_AT = vec2(0.25, 0.09);
const float EYE_SIZE = 1.3;
const float NOSE_Y = 9.0;
const float MOUTH_Y = -0.14;
#else
const vec2 EYE_AT = vec2(0.27, 0.1);
const float EYE_SIZE = 1.0;
const float NOSE_Y = 9.0;
const float MOUTH_Y = -0.2;
#endif

/* How much larger an open mouth is drawn, and how far down it opens from where it closes (an animal's from under its nose). */
#if FIGURE >= 4
const float MOUTH_SCALE = 1.3;
const float MOUTH_DROP = 0.7;
#else
const float MOUTH_SCALE = 1.0;
const float MOUTH_DROP = 0.0;
#endif

/* How far a point is from a segment. */
float segment(vec2 at, vec2 from, vec2 to) {
  vec2 along = to - from;

  return length(at - from - along * clamp(dot(at - from, along) / dot(along, along), 0.0, 1.0));
}

/* A line width thick at distance from it, its edge one pixel soft. */
float stroke(float distance, float width, float pixel) {
  return 1.0 - smoothstep(width - pixel, width + pixel, distance);
}

/*
 * The eyebrows, which show only while a feeling needs them (u_brow.x their tilt, inner ends up when positive; u_brow.y
 * how far they are raised): a short thick stroke over each eye, above the lenses of what is worn over the eyes.
 */
float eyebrows(vec2 at, vec2 eye, float eyeHigh, float pixel) {
  float shown = smoothstep(0.1, 0.35, abs(u_brow.x) + abs(u_brow.y));
  float over = step(0.5, u_wear.y) * step(u_wear.y, 6.5) * (0.215 * EYE_SIZE - eyeHigh + 0.02);
  vec2 side = vec2(abs(at.x), at.y);
  float high = eye.y + max(eyeHigh, 0.12 * EYE_SIZE) + 0.075 + over + 0.07 * u_brow.y;
  vec2 inner = vec2(eye.x - 0.1 * EYE_SIZE, high + 0.055 * u_brow.x);
  vec2 outer = vec2(eye.x + 0.1 * EYE_SIZE, high - 0.035 * u_brow.x);

  return shown * stroke(segment(side, inner, outer), 0.024 * EYE_SIZE, pixel);
}

/* A heart (an eye in love) in a unit box round its middle, its edge soft wide. */
float heartShape(vec2 at, float soft) {
  at.x = abs(at.x);
  at.y += 0.25;
  float lobes = length(at - vec2(0.27, 0.5)) - 0.33;
  float point = (at.y + at.x * 1.15 - 0.62) * 0.66;
  float shape = at.y < 0.5 ? max(point, -at.y - 0.4) : lobes;

  return 1.0 - smoothstep(-soft, soft, min(shape, lobes));
}

/* Tears: a drop welling at the outer corner of each eye and running down the cheek, over and over. */
float tears(vec2 at, vec2 eye, vec2 eyeRadii, float pixel) {
  float wet = u_brow.z;
  vec2 side = vec2(abs(at.x), at.y);
  // Under the lenses of what is worn over the eyes, where they would be hidden.
  float lens = step(0.5, u_wear.y) * step(u_wear.y, 6.5) * 0.215 * EYE_SIZE;
  vec2 corner = eye + vec2(eyeRadii.x * 0.55, -max(eyeRadii.y, lens) - 0.03);
  float run = fract(u_time * 0.55 + step(at.x, 0.0) * 0.5);
  vec2 drop = corner + vec2(0.02 * run, -0.3 * run * run);
  vec2 from = (side - drop) / (vec2(0.042, 0.058) * (0.75 + 0.25 * wet));
  float bead = 1.0 - smoothstep(1.0 - pixel * 30.0, 1.0, length(vec2(from.x, from.y + 0.45 * max(from.y, 0.0) * max(from.y, 0.0))));
  float stream = stroke(segment(side, corner, vec2(corner.x + 0.02, corner.y - 0.3 * run * run)), 0.016 * wet, pixel) * step(0.6, wet);

  return smoothstep(0.05, 0.3, wet) * max(bead * (1.0 - smoothstep(0.85, 1.0, run)), stream * 0.7);
}

#if FIGURE >= 4 && FIGURE != 9
/* An animal's nose, 0..1: a cat's small rounded triangle, a rat's or a hamster's pink button, a dog's or a panda's broad dark one. */
float nose(vec2 at, float pixel) {
#if FIGURE == 6
  vec2 size = vec2(0.11, 0.07);
#elif FIGURE == 8
  vec2 size = vec2(0.08, 0.05);
#elif FIGURE == 4
  vec2 size = vec2(0.05, 0.034);
#else
  vec2 size = vec2(0.04, 0.03);
#endif
  // Wider at the top than at its point below.
  float taper = mix(0.45, 1.0, smoothstep(-size.y, size.y, at.y - NOSE_Y));

  return ellipse(vec2(at.x / taper, at.y), vec2(0.0, NOSE_Y), size, pixel);
}

/*
 * The mouth closed in an "ω" under the nose: a short line down from it and two arcs, which smile (curve > 0) or
 * turn down; a hamster shows its two front teeth under it (teeth).
 */
float omega(vec2 at, float curve, float pixel, out float teeth) {
  float wide = 0.056;
  vec2 side = vec2(abs(at.x), at.y - MOUTH_Y);
  float dip = 0.02 * curve;
  float arc = abs(side.y + dip * (1.0 - pow((side.x - wide) / wide, 2.0)));
  float shape = stroke(arc, 0.011, pixel) * (1.0 - smoothstep(2.0 * wide - 0.004, 2.0 * wide + 0.004, side.x));
  float line = stroke(segment(at, vec2(0.0, NOSE_Y - 0.02), vec2(0.0, MOUTH_Y)), 0.009, pixel);

#if FIGURE == 7
  teeth = ellipse(vec2(abs(at.x) - 0.019, at.y), vec2(0.0, MOUTH_Y - 0.045), vec2(0.016, 0.036), pixel) * step(at.y, MOUTH_Y - 0.012);
#else
  teeth = 0.0;
#endif

  return max(shape, line);
}
#endif

#if FIGURE == 4 || FIGURE == 5 || FIGURE == 7
/* Three whiskers a side, fanning out from the muzzle. */
float whiskers(vec2 at, float pixel) {
  vec2 side = vec2(abs(at.x), at.y);
  float lines = 0.0;

  for (int index = 0; index < 3; index += 1) {
    float tilt = 0.26 - 0.26 * float(index);
    vec2 from = vec2(0.16, NOSE_Y - 0.035 - 0.022 * float(index));

    lines = max(lines, stroke(segment(side, from, from + vec2(cos(tilt), sin(tilt)) * 0.34), 0.0055, pixel) * smoothstep(0.17, 0.22, side.x));
  }

  return lines;
}
#endif

/*
 * What is worn on the face, laid over its color: at is the face's point, eye where the eye of its side is,
 * lit how much light falls there, ink the face's ink. It covers what it is over (solid), and tells how far it
 * hides the eyes (hides), so the face behind dark glasses is not drawn over them.
 */
vec3 facewear(vec3 color, vec2 at, vec2 eye, float lit, vec3 ink, float pixel, float turned, inout float solid) {
  float wear = u_wear.y;
  vec2 side = vec2(abs(at.x), at.y);
  vec2 lensAt = side - vec2(eye.x + 0.015, eye.y);
  float rimRadius = 0.215 * EYE_SIZE;

  if (wear > 0.5 && wear < 2.5) {
    // Round glasses (dark ones from 2): a faint lens over each eye, a rim, a bridge over the nose and a streak of light across each lens.
    float shades = step(1.5, wear);
    float lens = (1.0 - smoothstep(rimRadius - pixel, rimRadius + pixel, length(lensAt))) * turned;
    float rimLine = stroke(abs(length(lensAt) - rimRadius), 0.017, pixel);
    float bridge = stroke(abs(at.y - eye.y - 0.05 + at.x * at.x * 5.0), 0.013, pixel) * (1.0 - smoothstep(eye.x - rimRadius - 0.01, eye.x - rimRadius + 0.01, abs(at.x)));
    float frame = max(rimLine, bridge) * turned;
    float across = lensAt.y - (at.x - sign(at.x) * (eye.x + 0.015));
    float streak = lens * smoothstep(0.13, 0.16, across) * (1.0 - smoothstep(0.2, 0.23, across));

    color = mix(color, vec3(1.0), lens * 0.1);
    color = mix(color, vec3(0.012, 0.012, 0.022), lens * shades * 0.95);
    color = mix(color, vec3(1.0), streak * (0.2 + 0.2 * shades));
    color = mix(color, ink * 1.6 + vec3(0.012), frame);
    solid = max(solid, max(lens * (0.5 + 0.5 * shades), frame));
  } else if (wear < 3.5 && wear > 2.5) {
    // Pixel sunglasses: black blocks, a bar across the top and each lens stepping in toward its bottom, two white pixels of light in each.
    float block = 0.044;
    float column = floor(abs(at.x) / block);
    float row = floor((eye.y + 0.12 - at.y) / block);
    float inRow = row < 0.5 ? step(column, 11.0) : (row < 1.5 ? step(2.0, column) * step(column, 11.0) : (row < 2.5 ? step(3.0, column) * step(column, 10.0) : step(4.0, column) * step(column, 8.0)));
    float black = step(0.0, row) * step(row, 3.0) * inRow;
    float glint = black * (step(abs(column - 4.0), 0.5) * step(abs(row - 1.0), 0.5) + step(abs(column - 5.0), 0.5) * step(abs(row - 2.0), 0.5));

    black *= turned;
    color = mix(color, vec3(0.008), black);
    color = mix(color, vec3(0.95), glint * turned);
    solid = max(solid, black);
  } else if (wear < 4.5 && wear > 3.5) {
    // A gold monocle over one eye, on a chain hanging down the side.
    vec2 ring = at - vec2(-eye.x - 0.01, eye.y);
    float rim = stroke(abs(length(ring) - 0.2 * EYE_SIZE), 0.02, pixel) * turned;
    float lens = (1.0 - smoothstep(0.2 * EYE_SIZE - pixel, 0.2 * EYE_SIZE + pixel, length(ring))) * turned;
    vec2 hang = at - vec2(-eye.x - 0.34, eye.y - 0.02);
    float onArc = step(hang.y, 0.0) * step(-0.3, hang.x);
    float arc = mix(9.0, abs(length(hang) - 0.3), onArc);
    float chain = stroke(arc, 0.009, pixel) * (0.55 + 0.45 * step(0.5, fract(atan(hang.y, hang.x) * 14.0))) * turned;
    vec3 gold = linear(vec3(1.0, 0.8, 0.35)) * (0.6 + 0.6 * lit);

    color = mix(color, vec3(1.0), lens * 0.14);
    color = mix(color, gold, max(rim, chain));
    solid = max(solid, max(rim, chain));
  } else if (wear < 5.5 && wear > 4.5) {
    // Paper 3D glasses: a white frame round a red lens and a cyan one.
    vec2 box = abs(lensAt) - vec2(0.16, 0.11) * EYE_SIZE;
    float inside = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.04;
    float lens = (1.0 - smoothstep(-pixel, pixel, inside)) * turned;
    float frame = max(stroke(abs(inside), 0.028, pixel), stroke(abs(at.y - eye.y - 0.06), 0.03, pixel) * (1.0 - smoothstep(eye.x - 0.12, eye.x - 0.1, abs(at.x)))) * turned;
    vec3 tint = at.x < 0.0 ? linear(vec3(0.92, 0.16, 0.18)) : linear(vec3(0.1, 0.78, 0.86));

    color = mix(color, tint * (0.65 + 0.45 * lit), lens * 0.82);
    color = mix(color, vec3(0.95) * (0.7 + 0.35 * lit), frame);
    solid = max(solid, max(lens * 0.9, frame));
  } else if (wear < 6.5 && wear > 5.5) {
    // The disguise: thick black glasses, bushy brows, a big pink nose and a bushy moustache under it.
    float rim = stroke(abs(length(lensAt) - rimRadius * 0.9), 0.03, pixel);
    float bridge = stroke(abs(at.y - eye.y - 0.04), 0.022, pixel) * (1.0 - smoothstep(eye.x - rimRadius, eye.x - rimRadius + 0.02, abs(at.x)));
    vec2 browAt = side - vec2(eye.x, eye.y + rimRadius + 0.06);
    float brow = ellipse(browAt + vec2(0.0, browAt.x * browAt.x * 1.4), vec2(0.0), vec2(0.2, 0.05), pixel);
    vec2 noseAt = at - vec2(0.0, eye.y - 0.17);
    float bulb = ellipse(noseAt, vec2(0.0), vec2(0.1, 0.12), pixel);
    vec2 lipAt = vec2(side.x, at.y - eye.y + 0.32 + 0.03 * sin(side.x * 60.0) * step(0.0, eye.y - 0.37 - at.y + 0.04));
    float moustache = ellipse(lipAt + vec2(0.0, side.x * side.x * 0.9), vec2(0.0), vec2(0.23, 0.065), pixel);
    vec3 pink = linear(vec3(0.95, 0.68, 0.6)) * (0.55 + 0.4 * lit + 0.35 * (1.0 - smoothstep(0.0, 0.1, length(noseAt - vec2(-0.03, 0.05)))));
    float black = max(max(rim, bridge), max(brow, moustache)) * turned;

    color = mix(color, vec3(0.02), black);
    color = mix(color, pink, bulb * turned);
    solid = max(solid, max(black, bulb * turned));
  } else if (wear < 7.5 && wear > 6.5) {
    // A clown's red nose: a glossy ball.
    vec2 noseAt = at - vec2(0.0, min(NOSE_Y, eye.y - 0.17));
    float ball = ellipse(noseAt, vec2(0.0), vec2(0.105), pixel) * turned;
    float shine = 1.0 - smoothstep(0.0, 0.05, length(noseAt - vec2(-0.035, 0.04)));
    vec3 red = linear(vec3(0.92, 0.1, 0.12)) * (0.45 + 0.55 * smoothstep(0.11, 0.0, length(noseAt - vec2(-0.02, 0.03))) + 0.2 * lit);

    color = mix(color, red + vec3(1.0) * shine * 0.7, ball);
    solid = max(solid, ball);
  } else if (wear < 8.5 && wear > 7.5) {
    // A cyborg's eye: a steel plate over one side of the face with a seam and two rivets, its eye a glowing red lens.
    vec2 plateAt = at - vec2(eye.x + 0.03, eye.y + 0.01);
    vec2 box = abs(plateAt) - vec2(0.15, 0.11);
    float edge = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.06;
    float plate = (1.0 - smoothstep(-pixel, pixel, edge)) * turned;
    float seam = stroke(abs(edge + 0.028), 0.006, pixel) * plate;
    float rivet = (1.0 - smoothstep(0.012, 0.02, length(vec2(abs(plateAt.x) - 0.15, plateAt.y + 0.11)))) * plate;
    float fromLens = length(at - vec2(eye.x + 0.015, eye.y));
    float lens = (1.0 - smoothstep(0.08 - pixel, 0.08 + pixel, fromLens)) * turned;
    float glow = (1.0 - smoothstep(0.0, 0.22, fromLens)) * turned;
    vec3 steel = linear(vec3(0.6, 0.62, 0.66)) * (0.55 + 0.55 * lit) * (0.88 + 0.12 * sin(plateAt.y * 60.0 + plateAt.x * 20.0));

    color = mix(color, steel, plate);
    color = mix(color, linear(vec3(0.28, 0.29, 0.32)), max(seam, rivet));
    color = mix(color, linear(vec3(1.0, 0.1, 0.06)) * 1.5, lens);
    color += linear(vec3(1.0, 0.16, 0.08)) * glow * 0.3 * (1.0 - lens);
    solid = max(solid, max(plate, lens));
  } else if (wear > 8.5) {
    // A pirate's goatee: a thin moustache over the mouth drooping at its ends, a tuft under it and two short braids with a bead each.
    vec2 lipAt = vec2(side.x, at.y - MOUTH_Y - 0.07);
    float moustache = ellipse(lipAt + vec2(0.0, side.x * side.x * 2.4), vec2(0.0), vec2(0.18, 0.034), pixel);
    float tuft = ellipse(vec2(side.x, at.y), vec2(0.0, MOUTH_Y - 0.085), vec2(0.075, 0.045), pixel);
    vec2 chin = vec2(side.x, at.y - MOUTH_Y + 0.1);
    float braid = stroke(segment(chin, vec2(0.035, 0.0), vec2(0.05, -0.18)), 0.022 + 0.007 * sin(chin.y * 80.0), pixel);
    float bead = ellipse(chin, vec2(0.052, -0.2), vec2(0.03), pixel);
    float hair = max(max(moustache, braid), tuft) * turned;

    color = mix(color, linear(vec3(0.1, 0.07, 0.05)) * (0.8 + 0.4 * lit), hair);
    color = mix(color, linear(vec3(0.85, 0.68, 0.3)) * (0.6 + 0.6 * lit), bead * turned);
    solid = max(solid, max(hair, bead * turned));
  }

  return color;
}
`;

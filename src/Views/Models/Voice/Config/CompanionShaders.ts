import { COMPANION_ANIMAL_GLSL } from "./CompanionAnimalShaders";
import { COMPANION_BODY_GLSL } from "./CompanionBodyShaders";
import { COMPANION_CAMERA } from "./CompanionCameraConfig";
import { COMPANION_CHARACTER_GLSL } from "./CompanionCharacterShaders";
import { COMPANION_COAT_GLSL } from "./CompanionCoatShaders";
import { COMPANION_FACE_GLSL } from "./CompanionFaceShaders";
import { COMPANION_HAT_GLSL } from "./CompanionHatShaders";
import { COMPANION_MEME_HAT_GLSL } from "./CompanionMemeHatShaders";
import { COMPANION_MEME_OUTFIT_GLSL } from "./CompanionMemeOutfitShaders";
import { COMPANION_WARDROBE_GLSL } from "./CompanionWardrobeShaders";

export const COMPANION_VERTEX_SHADER = `
attribute vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

/**
 * Colors arrive as sRGB and are lit in linear light; the output is premultiplied.
 *
 * Uniforms: `u_pose` = yaw, pitch, roll, lift; `u_face` = eye opening, mouth opening, vertical stretch, ripple;
 * `u_mood` = voice level, listening tint, thinking swirl, bared teeth; `u_feel` = the mouth's curve, smiling eyes, the
 * eyes' slant, the cheeks' color; `u_quirk` = a rounded mouth, a wink, heavy lids, a glare; `u_dark` = a red rush, a
 * queasy green, drained color, a one-sided grimace; `u_brow` = the eyebrows' tilt and lift, tears, heart eyes (and
 * `u_wear.z` a mouth open of itself, laughing); `u_look` = (its hat), sparkling eyes, how much wider the view is, and a
 * body of water instead of the theme's lit one; `u_shape` = a pointed tip, (its hair), how far a hat is lifted to sit
 * on the tip, and its eyes (0 dots, 1 big with pupils, 2 shiny with a colored iris); `u_wear` = (its outfit), its
 * facewear (`COMPANION_FACEWEAR_CODES`), its eyebrows' lift and its paint (1 every color at once, 2 clear glass);
 * `u_fit` = how high the bare body reaches, the height hats are above and outfits below, a top broad enough for a
 * middle spike, and how much larger the face is drawn. The `vec3` uniforms are places on the body
 * (`CompanionAnchors`). An animal's body is an ellipsoid of `u_blob` with its parts built by `u_breed`, its coat
 * `u_fur`, `u_mark`, `u_pale`, `u_patch`, `u_skin`, `u_iris` and `u_pattern`.
 *
 * What has a shape of its own is compiled in, not chosen by a uniform: one body (`BODY`), one hat, one hairstyle
 * (`HAIR`: 1 a curl, 2 a tuft, 3 a bangs, 4 a ponytail) and one outfit, defined above this by
 * `CompanionShaderSource`.
 */
export const COMPANION_FRAGMENT_BODY = `

uniform vec2 u_resolution;
uniform float u_time;
uniform vec4 u_pose;
uniform vec4 u_face;
uniform vec4 u_mood;
uniform vec4 u_feel;
uniform vec4 u_quirk;
uniform vec4 u_dark;
uniform vec4 u_brow;
uniform vec4 u_look;
uniform vec4 u_shape;
uniform vec4 u_wear;
uniform vec4 u_fit;
uniform vec3 u_crown;
uniform vec3 u_tuft;
uniform vec3 u_bangs;
uniform vec3 u_bangsSide;
uniform vec3 u_tail;
uniform vec3 u_temple;
uniform vec3 u_templeOut;
uniform vec3 u_tie;
uniform vec3 u_tieOut;
uniform vec3 u_cup;
uniform vec3 u_cupOut;
uniform vec3 u_end;
uniform vec3 u_endOut;
uniform vec3 u_clasp;
uniform vec3 u_neck;
uniform vec3 u_core;
uniform vec3 u_flow;
uniform vec3 u_glow;
uniform vec3 u_blob;
uniform vec4 u_breed;
uniform vec3 u_fur;
uniform vec3 u_mark;
uniform vec3 u_pale;
uniform vec3 u_patch;
uniform vec3 u_skin;
uniform vec3 u_iris;
uniform vec4 u_pattern;

const float CAMERA = ${COMPANION_CAMERA.distance.toFixed(4)};
const float LENS = ${COMPANION_CAMERA.lens.toFixed(4)};
const float BODY = ${COMPANION_CAMERA.body.toFixed(4)};
/* What it wears is not an exact distance field (squeezed ellipsoids, a zigzag crown): rays step short of it. */
const float WORN = 0.6;

vec3 linear(vec3 color) {
  return pow(color, vec3(2.2));
}

vec2 turn(vec2 at, float angle) {
  return vec2(at.x * cos(angle) - at.y * sin(angle), at.x * sin(angle) + at.y * cos(angle));
}

/* A direction in the head's own axes, so the face and what it wears turn with it. */
vec3 headTurn(vec3 direction) {
  direction.xz = vec2(direction.x * cos(u_pose.x) - direction.z * sin(u_pose.x), direction.x * sin(u_pose.x) + direction.z * cos(u_pose.x));
  direction.yz = turn(direction.yz, u_pose.y);

  return vec3(turn(direction.xy, -u_pose.z), direction.z);
}

/* Two shapes melted into one over a blend distance. */
float melt(float one, float other, float blend) {
  float share = clamp(0.5 + 0.5 * (other - one) / blend, 0.0, 1.0);

  return mix(other, one, share) - blend * share * (1.0 - share);
}

/* A strand of water from one point to another, thinning from one radius to the other. */
float strand(vec3 at, vec3 from, vec3 to, float thick, float thin) {
  vec3 along = to - from;
  float part = clamp(dot(at - from, along) / dot(along, along), 0.0, 1.0);

  return length(at - from - along * part) - mix(thick, thin, part);
}

${COMPANION_BODY_GLSL}
${COMPANION_ANIMAL_GLSL}
/*
 * What rises from the top of the head, in the head's own space: a drop's tip, which leans and sways a little, and
 * the hair, all of water. Hair grows where this body's top is (u_crown, u_tuft, u_fringe, u_tail: measured on the
 * body); on a drop the curl grows from the tip.
 */
float crest(vec3 at) {
  float sway = 0.035 * sin(u_time * 1.4);
  vec3 root = vec3((0.1 + sway) * u_shape.x, u_crown.y, 0.0);
  float reach = 9.0;

  if (u_shape.x > 0.5) {
    reach = strand(at, vec3(0.0, 0.66, 0.0), root, 0.72, 0.035);
  }

#if HAIR == 1 && FIGURE >= 4
  // On an animal a curl is a fluffy forelock: a short, thick lock rising from the forehead that curls forward over it.
  vec3 base = vec3(0.0, u_fit.x - 0.14, 0.3);
  vec3 bend = base + vec3(0.03 + sway * 0.5, 0.2, 0.05);
  vec3 tip = bend + vec3(0.09, -0.01, 0.12);
  float lock = melt(strand(at, base, bend, 0.13, 0.085), strand(at, bend, tip, 0.085, 0.05), 0.05);

  reach = melt(reach, melt(lock, length(at - tip - vec3(0.02, -0.04, 0.02)) - 0.06, 0.04), 0.06);
#elif HAIR == 1
  vec3 knee = root + vec3(0.07 + sway, 0.3, 0.0) * (1.0 - u_shape.x);
  vec3 end = knee + vec3(0.2 + 0.06 * u_shape.x, -0.03 - 0.07 * u_shape.x, 0.0);
  float lock = melt(strand(at, root, knee, 0.1, 0.05), strand(at, knee, end, 0.05, 0.034), 0.04);

  reach = melt(reach, melt(lock, length(at - end - vec3(0.03, -0.04, 0.0)) - 0.062, 0.05), 0.05);
#elif HAIR == 2
  // A tuft: a spike on each side of the top, and one in the middle where the top is broad enough for it.
  vec3 mirrored = vec3(abs(at.x), at.yz);
  float spikes = strand(mirrored, u_tuft, u_tuft + vec3(0.16, 0.36, 0.0), 0.14, 0.015);

  if (u_fit.z > 0.5) {
    spikes = min(spikes, strand(at, vec3(0.0, u_fit.x - 0.16, 0.0), vec3(0.03 + sway, u_fit.x + 0.34, 0.0), 0.17, 0.015));
  }

  reach = melt(reach, spikes, 0.05);
#elif HAIR == 3
  // A bangs: three locks of water lying over the forehead, above the eyes.
  vec3 mirrored = vec3(abs(at.x), at.yz);

  reach = melt(reach, min(length(at - u_bangs) - 0.2, length(mirrored - u_bangsSide) - 0.19), 0.07);
#elif HAIR == 4
  // A ponytail: it leaves the back of the head to one side, rises and falls to a bead.
  vec3 knee = u_tail + vec3(0.36 + sway, 0.15, 0.08);
  vec3 end = u_tail + vec3(0.53 + sway * 2.0, -0.23, 0.08);
  float tail = melt(strand(at, u_tail * 0.86, knee, 0.2, 0.11), strand(at, knee, end, 0.11, 0.06), 0.07);

  reach = melt(reach, melt(tail, length(at - end) - 0.085, 0.05), 0.06);
#endif

  return reach;
}

float body(vec3 point) {
  point.y -= u_pose.w;

  float stretch = u_face.z;
  float girth = inversesqrt(stretch);
  vec3 local = point / vec3(girth, stretch, girth);
  float ripple = sin(local.x * 2.6 + u_time * 1.7) * sin(local.y * 2.9 - u_time * 1.3) + 0.6 * sin(local.z * 3.1 + local.x * 1.7 + u_time * 0.9);

#if FIGURE == 0
  float ball = length(local) - 1.0 - u_face.w * ripple;

  // A ball is the same whichever way the head turns; only a tip or hair has to turn with it, and neither reaches below the eyes.
#if HAIR == 0
  if (u_shape.x < 0.5) {
    return ball * 0.8;
  }
#endif

  if (local.y < -0.15) {
    return ball * 0.8;
  }

  // The tip's distance is not exact where it thins: rays step shorter.
  return melt(ball, crest(headTurn(local)), 0.09) * 0.68;
#elif FIGURE >= 4
  // An animal turns with the head as a whole; its ears, snout and the rest are melted onto its round body.
  vec3 head = headTurn(local);
  float rounded = figure(head);

  // Every part lies within a body radius of the round body: far from it, a ray need not ask about them.
  if (rounded > 1.1) {
    return (rounded - 1.0) * 0.8;
  }

  float part;
  float bare = melt(rounded, animal(head, part), 0.06) - u_face.w * ripple;

  // The round body's field is close to exact and each part's is already taken short where it is not: a ray steps nearly all of it.
#if HAIR == 0
  return bare * 0.9;
#else
  return melt(bare, crest(head), 0.07) * 0.85;
#endif
#else
  // Any other body turns with the head as a whole. Its field is already taken short where it is not exact
  // (figure), so a ray steps nearly the whole of it: only the ripple and the hair bend it a little more.
  vec3 head = headTurn(local);
  float bare = figure(head) - u_face.w * ripple;

#if HAIR == 0
  return bare * 0.92;
#else
  return melt(bare, crest(head), 0.07) * 0.85;
#endif
#endif
}

/* Where a point of the body sits on the face. */
vec3 faceSpace(vec3 point) {
  return headTurn(normalize(point - vec3(0.0, u_pose.w, 0.0)));
}

/* A point in the head's own space, where the body is its bare shape (a ball is the unit sphere) whatever its lift, stretch and turn. */
vec3 headSpace(vec3 point) {
  point.y -= u_pose.w;

  float girth = inversesqrt(u_face.z);

  return headTurn(point / vec3(girth, u_face.z, girth));
}

/* Close to an ellipsoid's distance near it and far from it alike, so a ray neither creeps up to a flat one nor steps through it. */
float ellipsoid(vec3 at, vec3 radii) {
  float scaled = length(at / radii);

  return scaled * (scaled - 1.0) / max(length(at / (radii * radii)), 0.0001);
}

${COMPANION_HAT_GLSL}
${COMPANION_MEME_HAT_GLSL}
${COMPANION_MEME_OUTFIT_GLSL}
${COMPANION_CHARACTER_GLSL}
${COMPANION_WARDROBE_GLSL}
${COMPANION_COAT_GLSL}
float scene(vec3 point) {
#if HAT > 0 || OUTFIT > 0
  vec3 tone;

  return min(body(point), worn(headSpace(point), tone));
#else
  return body(point);
#endif
}

/* The surface's slope by four samples round the point; in a loop, so the compiler writes the scene out once and not four times. */
vec3 surfaceNormal(vec3 point) {
  vec3 sum = vec3(0.0);

  for (int corner = 0; corner < 4; corner += 1) {
    vec3 toward = corner == 0 ? vec3(1.0, -1.0, -1.0) : corner == 1 ? vec3(-1.0, -1.0, 1.0) : corner == 2 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0);

    sum += toward * scene(point + toward * 0.003);
  }

  return normalize(sum);
}

/* An ellipse's coverage at a face point, its edge one pixel soft. */
float ellipse(vec2 at, vec2 center, vec2 radii, float pixel) {
  float distance = length((at - center) / radii);
  float soft = pixel / min(radii.x, radii.y);

  return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, distance);
}

${COMPANION_FACE_GLSL}
/* The color of a lit point, and how solid it is there: a body of water lets a little of what is behind it through. */
vec4 shade(vec3 point, vec3 normal, vec3 view, float pixel) {
  vec3 core = linear(u_core);
  vec3 flow = linear(u_flow);
  vec3 glow = linear(u_glow);
  float water = u_look.w;
  vec3 face = faceSpace(point);
  vec2 at = face.xy / u_fit.w;

  // The body's color: the listening color drifts through Droppy's own, and takes over while it listens.
  float drift = 0.5 + 0.5 * sin(normal.x * 1.8 + normal.y * 2.3 + u_time * 0.8 + sin(normal.z * 2.1 - u_time * 0.5));
  float band = pow(0.5 + 0.5 * sin(atan(normal.x, normal.z) * 2.0 + normal.y * 3.0 - u_time * 2.4), 3.0);
#if FIGURE >= 4
  // An animal wears its coat; listening and thinking only glow over it a little.
  vec3 head = headSpace(point);
  float part;
  float onPart = smoothstep(-0.015, 0.015, figure(head) - animal(head, part));
  vec3 base = coat(head, at, face.z, part, onPart);
  base = mix(base, glow, band * u_mood.z * 0.18);
#else
  vec3 base = mix(core, flow, clamp(smoothstep(0.2, 0.95, drift) * 0.5 + u_mood.y * 0.55, 0.0, 1.0));

  // Thinking: a band of warm light winds round the body.
  base = mix(base, glow, band * u_mood.z * 0.45);

  // Painted in every color at once: the colors lie in bands across the body and drift slowly round it.
  if (abs(u_wear.w - 1.0) < 0.5) {
    float hueAt = normal.y * 0.34 + normal.x * 0.2 + u_time * 0.04;

    base = mix(base, pow(0.5 + 0.5 * cos(6.2832 * (hueAt + vec3(0.0, 0.33, 0.67))), vec3(1.5)), 0.85);
  }
#endif

  // Darker feelings color the body: anger rushes red into it, nausea turns it green, fear drains it.
  // (A bright body of water needs more red than the theme's darker one to look as angry.)
  base = mix(base, linear(vec3(0.86, 0.16, 0.12)), u_dark.x * (0.62 + 0.2 * water));
  base = mix(base, linear(vec3(0.5, 0.72, 0.28)), u_dark.y * 0.52);
  base = mix(base, vec3(dot(base, vec3(0.3, 0.55, 0.15))) * 1.3 + 0.05, u_dark.z * 0.6);

  vec3 key = normalize(vec3(-0.45, 0.75, 0.55));
  vec3 halfway = normalize(key + view);
  float facing = max(dot(normal, view), 0.0);
  float diffuse = pow(0.5 + 0.5 * dot(normal, key), 1.6);
  float bounce = pow(max(dot(normal, normalize(vec3(0.6, -0.6, 0.4))), 0.0), 2.0);
  float rim = pow(1.0 - facing, 3.0);
  float highlight = pow(max(dot(normal, halfway), 0.0), 70.0);
  float sheen = pow(max(dot(normal, halfway), 0.0), 9.0);

#if FIGURE >= 4
  // Fur: soft light wrapping round it, a fuzz of light along its edge (in the listening color while it listens), and
  // only a faint shine. Light fur darkens toward its edge instead, so a white coat keeps its outline over a white window.
  float under = dot(base, vec3(0.3, 0.55, 0.15));
  float pale = smoothstep(0.35, 0.8, under);
  float fuzz = pow(1.0 - facing, 2.2);
  vec3 color = base * (0.46 + 0.78 * diffuse) + glow * bounce * 0.1;
  color += mix(mix(base, vec3(1.0), 0.5), flow * 1.4, u_mood.y) * fuzz * (0.32 * (1.0 - 0.75 * pale) + 0.4 * u_mood.y);
  color *= 1.0 - 0.3 * pale * rim;
  color *= 1.0 + u_mood.x * 0.2;
  color += vec3(1.0) * (highlight * 0.12 + sheen * 0.05);
  float solid = 1.0;
  // The face is drawn in ink that stands out from the fur under it: dark on light fur, light on dark.
  vec3 darkInk = base * 0.08 + vec3(0.006, 0.005, 0.01);
  vec3 ink = mix(darkInk, vec3(0.82, 0.84, 0.88), 1.0 - smoothstep(0.03, 0.07, under));
  vec3 blushColor = linear(vec3(1.0, 0.5, 0.56));
#else
  vec3 lit = base * (0.42 + 0.9 * diffuse);
  lit += glow * bounce * 0.22;
  lit += mix(flow, vec3(1.0), 0.55) * rim * 0.6;

  // Water: the light that falls in gathers on the far side, the color deepens toward the edge, and the edge itself catches a thin line of light.
  vec3 wet = base * (0.56 + 0.62 * diffuse);
  wet = mix(wet, mix(base, vec3(1.0), 0.42) * 1.1, bounce * 0.62);
  wet *= mix(0.66, 1.0, pow(facing, 0.7));
  wet += mix(base, vec3(1.0), 0.6) * pow(1.0 - facing, 6.0) * 0.5;

  vec3 color = mix(lit, wet, water);
  color *= 1.0 + u_mood.x * 0.3;
  color += vec3(1.0) * (highlight * (0.75 + 0.2 * water) + sheen * (0.1 + 0.08 * water));

  // Clear glass lets most of what is behind it through, all but its edge and the light on it.
  float solid = 1.0 - water * (0.16 + 0.5 * step(1.5, u_wear.w)) * pow(facing, 1.5) * (1.0 - highlight);

  // The face is drawn in dark ink; on a body as dark as the ink itself it is drawn in light instead (a pupil stays dark on its white).
  vec3 darkInk = core * 0.07 + vec3(0.004, 0.003, 0.012);
  vec3 ink = mix(darkInk, vec3(0.8, 0.87, 1.0), 1.0 - smoothstep(0.03, 0.09, dot(core, vec3(0.3, 0.55, 0.15))));
  vec3 blushColor = glow;
#endif

  // The face, on the side the head turns to.
  if (face.z > 0.0) {
    // The face is drawn by direction from the body's middle; on a body that is nearer there than a ball's surface it is drawn larger, to be as large.
#if FIGURE == 9
    // An owl's eyes are always large and round, colored, with a dark pupil.
    float big = 1.0;
    float shiny = 0.0;
#elif FIGURE == 8
    // A panda's eyes sit in its dark patches: plain dots would be lost there, so they are big eyes at least.
    float big = 1.0;
    float shiny = step(1.5, u_shape.w);
#else
    float big = min(u_shape.w, 1.0);
    float shiny = step(1.5, u_shape.w);
#endif
    vec2 eye = EYE_AT + vec2(0.012, 0.02) * big;
    float glasses = step(0.5, u_wear.y) * step(u_wear.y, 2.5);
    // A wink shuts one eye; both are mirrored about the nose, so each slants about its own centre. Behind glasses the widest eyes stay inside the lenses.
    float opening = u_face.x * (1.0 - u_quirk.y * step(0.0, at.x));
    vec2 eyeRadii = vec2(0.088 + 0.042 * big, clamp((0.155 + 0.05 * big) * opening, 0.012, 0.24 - 0.06 * glasses)) * EYE_SIZE;
    vec2 fromEye = vec2(abs(at.x), at.y) - eye;
    float slantCos = cos(u_feel.z);
    float slantSin = sin(u_feel.z);
    vec2 inEye = vec2(fromEye.x * slantCos - fromEye.y * slantSin, fromEye.x * slantSin + fromEye.y * slantCos);

    // Smiling eyes: a cheek rises into each from below and leaves an arc.
    float cheekLid = ellipse(inEye, vec2(0.0, -eyeRadii.y * (2.15 - 1.55 * u_feel.y * (1.0 - 0.6 * big))), vec2(eyeRadii.x * 1.3, eyeRadii.y * 1.05), pixel);

    // Heavy lids come down flat from above; a glare brings them lower at the nose (inner corners are at negative x).
    float lidLine = eyeRadii.y * (1.0 - 2.0 * u_quirk.z) - u_quirk.w * eyeRadii.y * (0.55 - 0.45 * inEye.x / eyeRadii.x);
    float lids = (1.0 - cheekLid) * (1.0 - smoothstep(lidLine - pixel, lidLine + pixel, inEye.y));
    // In love the eyes are hearts instead.
    float love = smoothstep(0.3, 0.7, u_brow.w);
    float eyes = ellipse(inEye, vec2(0.0), eyeRadii, pixel) * lids * (1.0 - love);

    // Big eyes: the eye is white inside a dark line, and its pupil sits a little toward the nose and goes where the head
    // turns, a step ahead of it. Nearly shut, the eye is one dark line again.
    vec2 pupilAt = vec2(at.x - sign(at.x) * (eye.x - 0.014), at.y - eye.y + 0.012) - vec2(-u_pose.x, u_pose.y) * 0.07;
    vec2 pupilRadii = vec2(0.074, min(0.105, eyeRadii.y * 0.66)) * (1.0 + 0.24 * shiny) * EYE_SIZE;
    float pupil = ellipse(pupilAt, vec2(0.0), pupilRadii, pixel);
    float shut = 1.0 - smoothstep(0.035, 0.075, eyeRadii.y);
    float dark = eyes * mix(1.0, max(pupil, shut), big);
    float white = (eyes - dark) * big;
    float eyeLine = big * max(ellipse(inEye, vec2(0.0), eyeRadii + 0.013, pixel) * lids - eyes, 0.0);
    // Shiny eyes: the pupil is a colored iris, lighter toward its lower edge, round a small dark middle.
    float iris = eyes * pupil * (1.0 - shut) * shiny * (1.0 - ellipse(pupilAt, vec2(0.0), pupilRadii * 0.48, pixel));

    // The light in each eye, and with sparkling eyes a smaller second one across from it.
    float spark = ellipse(vec2(abs(at.x + 0.03), at.y), eye + vec2(0.0, eyeRadii.y * 0.4), vec2(0.026, min(0.03, eyeRadii.y * 0.45)) * (1.0 + 0.3 * big + 0.25 * shiny) * EYE_SIZE, pixel);
    spark += max(u_look.y, shiny) * 0.85 * ellipse(vec2(abs(at.x - 0.034), at.y), eye + vec2(0.0, -eyeRadii.y * 0.36), vec2(0.015, min(0.017, eyeRadii.y * 0.25)), pixel);

    // The mouth: its corners rise with a smile and fall with a frown; rounded, it stays open and narrow; bared, it opens
    // wide on clenched teeth. A grimace pulls one corner up; nausea makes it waver.
    // Laughing opens it wide of itself and keeps its smile: a "D".
    float open = max(max(max(u_face.y, u_quirk.x * 0.5), u_mood.w * 0.62), u_wear.z * 0.85);
    float curve = 1.6 * u_feel.x * (1.0 - open + u_wear.z * 0.6);
    float pull = u_dark.w * max(at.x, 0.0) * 0.65;
    float waver = u_dark.y * 0.011 * sin(at.x * 75.0 + u_time * 3.2);
#if FIGURE == 9
    // An owl's mouth is its beak: narrower, and it opens on it.
    float narrow = 0.7;
#else
    float narrow = 1.0;
#endif
    // An animal's mouth opens larger, and downward from under its nose.
    float mouthHigh = (0.013 + 0.085 * open) * MOUTH_SCALE;
    vec2 mouthAt = at - vec2(0.0, MOUTH_Y - MOUTH_DROP * (mouthHigh - 0.013) + at.x * at.x * curve + pull + waver);
    float mouthWide = (0.07 + 0.025 * open + 0.035 * max(u_feel.x - 1.0, 0.0) - 0.028 * u_quirk.x + 0.06 * u_mood.w) * narrow * MOUTH_SCALE;
    float mouth = ellipse(mouthAt, vec2(0.0), vec2(mouthWide, mouthHigh), pixel);
    // Clenched teeth: two rows with a dark seam between them.
    float rows = smoothstep(0.08, 0.2, abs(mouthAt.y) / mouthHigh) * (1.0 - smoothstep(0.66, 0.78, abs(mouthAt.y) / mouthHigh));
    float teeth = mouth * u_mood.w * rows;
    float tongue = 0.0;
    float noseMark = 0.0;
    float whisker = 0.0;

#if FIGURE >= 4 && FIGURE != 9
    // An animal's closed mouth is an "ω" under its nose; it opens into the round mouth as it speaks.
    float front = 0.0;
    float closed = 1.0 - smoothstep(0.06, 0.2, max(open, max(u_mood.w, u_dark.w * 0.5)));
    mouth = max(mouth * (1.0 - closed), omega(at - vec2(0.0, pull + waver), u_feel.x, pixel, front) * closed);
    teeth = max(teeth, front * (1.0 - smoothstep(0.3, 0.5, open)));
    noseMark = nose(at, pixel);
#if FIGURE == 6
    // A dog's tongue shows in its open mouth.
    tongue = mouth * (1.0 - closed) * (1.0 - u_mood.w) * smoothstep(0.1, -0.4, mouthAt.y / mouthHigh);
#endif
#endif
#if FIGURE == 4 || FIGURE == 5 || FIGURE == 7
    whisker = whiskers(at, pixel) * (1.0 - step(5.5, u_wear.y));
#endif

    float turned = smoothstep(0.0, 0.25, face.z);
    float brows = eyebrows(at, eye, eyeRadii.y, pixel);
    float painted = max(max(max(dark * (1.0 - big), eyeLine), mouth), brows) * turned;
    vec2 heartAt = (vec2(abs(at.x), at.y) - eye) / (eyeRadii.x * 1.45);
    float heart = love * heartShape(heartAt, pixel / (eyeRadii.x * 1.45));
    float tear = tears(at, eye, eyeRadii, pixel);
    vec2 cheekAt = (vec2(abs(at.x), at.y) - vec2(0.43, -0.09)) / vec2(0.13, 0.085);

    color = mix(color, blushColor, min(0.8, exp(-dot(cheekAt, cheekAt) * 1.8) * 0.32 * u_feel.w) * turned);
    color = mix(color, ink, whisker * turned * 0.75);
#if FIGURE == 9
    // An owl's eye is its iris round the pupil, ringed dark.
    color = mix(color, linear(u_iris) * (0.75 + 0.35 * diffuse), white * turned);
#else
    color = mix(color, vec3(0.93, 0.95, 0.98) * (0.72 + 0.3 * diffuse), white * turned);
#endif
    color = mix(color, ink, painted);
    color = mix(color, darkInk, dark * big * turned);
#if FIGURE >= 4
    color = mix(color, mix(linear(u_iris) * 0.6, linear(u_iris) * 1.3, 1.0 - smoothstep(-0.09, 0.03, pupilAt.y)), iris * turned);
    color = mix(color, linear(u_skin) * (0.7 + 0.4 * diffuse) + vec3(1.0) * 0.25 * (1.0 - smoothstep(0.0, 0.02, length(at - vec2(-0.015, NOSE_Y + 0.016)))), noseMark * turned);
    color = mix(color, linear(vec3(0.95, 0.45, 0.5)), tongue * turned);
#else
    color = mix(color, mix(mix(core, flow, 0.35) * 0.55, flow, 1.0 - smoothstep(-0.09, 0.03, pupilAt.y)), iris * turned);
#endif
    color = mix(color, linear(vec3(0.95, 0.93, 0.87)), teeth * turned);
    color += vec3(1.0) * spark * dark * 0.85;
    vec3 heartColor = linear(vec3(0.94, 0.16, 0.32)) * (0.8 + 0.3 * diffuse) + vec3(1.0) * 0.5 * (1.0 - smoothstep(0.0, 0.25, length(heartAt - vec2(-0.25, 0.25))));
    color = mix(color, heartColor, heart * turned);
    color = mix(color, linear(vec3(0.62, 0.86, 1.0)) * (0.85 + 0.3 * diffuse), tear * turned * 0.9);
    solid = max(solid, max(painted, max(max(max(dark, white), noseMark), max(heart, tear)) * turned));
    color = facewear(color, at, eye, diffuse, ink, pixel, turned, solid);
    // Behind dark glasses the eyes are hidden: love shows on the lenses instead, a heart in each.
    color = mix(color, heartColor, heart * step(1.5, u_wear.y) * step(u_wear.y, 3.5) * turned);
  }

  // What it wears, lit by the same light; where it meets the body the two colors meet over a pixel.
#if HAT > 0 || OUTFIT > 0
  vec3 tone;
  float cover = 1.0 - smoothstep(-pixel, pixel, worn(headSpace(point), tone) - body(point));
  vec3 cloth = tone * (0.36 + 0.86 * pow(0.5 + 0.5 * dot(normal, key), 1.3)) + tone * rim * 0.35 + vec3(1.0) * (pow(max(dot(normal, halfway), 0.0), 26.0) * 0.3);

  color = mix(color, cloth, cover);
  solid = max(solid, cover);
#endif

  return vec4(color, solid);
}

void main() {
  vec2 screen = (gl_FragCoord.xy * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
  // A hat needs room above the head: the view widens about the floor, so the body keeps standing where it stood.
  vec2 uv = screen * u_look.z + vec2(0.0, BODY * (u_look.z - 1.0));
  float pixel = 2.0 * u_look.z / (min(u_resolution.x, u_resolution.y) * BODY);
  vec3 origin = vec3(0.0, 0.0, CAMERA);
  vec3 ray = normalize(vec3(uv * LENS, -1.0));

  float travelled = CAMERA - 1.6;
  float nearest = 10.0;
  vec3 nearestPoint = origin;
  bool hit = false;

  for (int index = 0; index < 64; index += 1) {
    vec3 point = origin + ray * travelled;
    float distance = scene(point);

    if (distance < nearest) {
      nearest = distance;
      nearestPoint = point;
    }

    // Within half a pixel of the surface is on it: a ray grazing the silhouette stops there instead of creeping
    // along it for dozens of steps (the edge is softened over a pixel and a half anyway).
    if (distance < max(0.001, pixel * 0.5)) {
      hit = true;
      break;
    }

    travelled += distance;

    if (travelled > CAMERA + 1.8) {
      break;
    }
  }

  // The silhouette is one pixel soft: a ray that passes that close takes the body's color, partly.
  float edge = pixel * 1.6;
  float coverage = hit ? 1.0 : 1.0 - smoothstep(0.0, edge, nearest);
  vec3 color = vec3(0.0);

  if (coverage > 0.0) {
    vec4 lit = shade(nearestPoint, surfaceNormal(nearestPoint), -ray, pixel);

    color = pow(lit.rgb, vec3(1.0 / 2.2));
    coverage *= lit.a;
  }

  // Behind the body only the shadow it stands on: no glow round it.
  vec2 floorAt = vec2(uv.x / (0.5 - u_pose.w * 0.6), (uv.y + 0.9) / 0.055);
  float shadow = exp(-dot(floorAt, floorAt) * 1.4) * 0.3 * (1.0 - coverage);

  float alpha = coverage + (1.0 - coverage) * clamp(shadow, 0.0, 1.0);
  vec3 behind = u_core * 0.25 * shadow;

  gl_FragColor = vec4(color * coverage + behind, alpha);
}
`;

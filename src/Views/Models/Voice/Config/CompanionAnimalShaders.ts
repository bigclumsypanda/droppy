/**
 * In the head's own space (a round body's radius is 1, the face toward +z). Each animal is a program of its own
 * (`FIGURE`: 4 cat, 5 rat, 6 dog, 7 hamster, 8 panda, 9 owl); its build (`u_breed`) only moves and sizes its parts, so
 * the builds of one animal share a program.
 *
 * Parts: 1 an ear, 2 a snout or muzzle, 3 a tail, 4 a cheek, 5 a paw or an arm, 6 a beak, 7 an ear tuft, 8 a wing,
 * 9 a foot.
 */
export const COMPANION_ANIMAL_GLSL = `
#if FIGURE >= 4
/* An ellipsoid's distance, near it and far from it alike (the same as the body's). */
float lump(vec3 at, vec3 radii) {
  float scaled = length(at / radii);

  return scaled * (scaled - 1.0) / max(length(at / (radii * radii)), 0.0001);
}

/*
 * A cone from its base to its tip, rounded, its cross-section squeezed to squeeze across facing (an ear, a tuft:
 * thin from front to back). The squeeze shortens the distance, so it is taken short by as much.
 */
float flatCone(vec3 at, vec3 base, vec3 tip, float wide, float narrow, vec3 facing, float squeeze) {
  vec3 axis = normalize(tip - base);
  vec3 across = normalize(facing - axis * dot(facing, axis));
  vec3 from = at - base;
  float deep = dot(from, across);

  return strand(base + from + across * (deep / squeeze - deep), base, tip, wide, narrow) * squeeze;
}

/* How far in on a squeeze cone's front a point is: 1 well inside the rim on the side it faces, 0 on its back or rim. */
float coneFront(vec3 at, vec3 base, vec3 tip, float wide, float narrow, vec3 facing) {
  vec3 along = tip - base;
  float part = clamp(dot(at - base, along) / dot(along, along), 0.0, 1.0);
  vec3 off = at - base - along * part;
  float reach = mix(wide, narrow, part);

  return smoothstep(0.0, 0.03, dot(off, facing)) * (1.0 - smoothstep(0.42, 0.62, length(off - facing * dot(off, facing)) / reach)) * (1.0 - smoothstep(0.72, 0.9, part)) * smoothstep(0.08, 0.2, part);
}

/* A part replaces what is nearest when it is nearer. */
void nearer(inout float best, inout float part, float distance, float id) {
  if (distance < best) {
    best = distance;
    part = id;
  }
}

/*
 * A flat cone, asked about only near it: farther than a little from the round cone that holds it, the distance to that
 * cone will do (it is never more than the flat one's), and costs a ray marching past far less.
 */
float boundCone(vec3 at, vec3 base, vec3 tip, float wide, float narrow, vec3 facing, float squeeze) {
  // The round cone the flat one is squeezed out of holds it, and costs one strand.
  float hull = strand(at, base, tip, wide, narrow);

  if (hull > 0.06) {
    return hull;
  }

  return flatCone(at, base, tip, wide, narrow, facing, squeeze);
}

/* A tail of three strands, swinging gently about its root; far from the capsule that holds it, the distance to that capsule. */
float tail3(vec3 at, vec3 root, vec3 knee, vec3 bend, vec3 end, float thick, float thin, float swing) {
  float hull = strand(at, root, end, 0.42, 0.42);

  if (hull > 0.06) {
    return hull;
  }

  float wave = sin(u_time * 1.6) * swing;
  vec3 k = knee + vec3(wave * 0.3, 0.0, 0.0);
  vec3 b = bend + vec3(wave * 0.7, 0.0, wave * 0.2);
  vec3 e = end + vec3(wave, 0.0, wave * 0.3);
  float mid = mix(thick, thin, 0.5);

  return min(min(strand(at, root, k, thick, mix(thick, mid, 0.6)), strand(at, k, b, mix(thick, mid, 0.6), mid)), strand(at, b, e, mid, thin));
}
#endif

#if FIGURE == 4
/* A cat: pointed ears (u_breed.x their size), lynx tufts on them (y), fluffy cheeks (z) and a tail curling round its side. */
float animal(vec3 at, out float part) {
  vec3 side = vec3(abs(at.x), at.yz);
  vec3 base = vec3(0.46 * u_blob.x, 0.66 * u_blob.y, 0.02);
  vec3 tip = base + vec3(0.2, 0.62, -0.06) * u_breed.x;
  // Each part is asked about only near where it can be; well below it, how far below its lowest point the ray is will
  // do (a bound that is still well above nothing where the part is asked about again, or it would draw a surface).
  float best = at.y > 0.15 ? boundCone(side, base, tip, 0.35, 0.045, vec3(0.25, 0.0, 1.0), 0.42) : 0.22 - at.y;

  part = 1.0;

  if (u_breed.y > 0.5) {
    nearer(best, part, at.y > 0.6 ? strand(side, tip - vec3(0.01, 0.06, 0.0), tip + vec3(0.07, 0.3, -0.02), 0.04, 0.008) : 1.15 - at.y, 7.0);
  }

  if (u_breed.z > 0.0) {
    nearer(best, part, lump(side - vec3(0.62 * u_blob.x, -0.36, 0.42), vec3(0.34, 0.26, 0.3) * u_breed.z), 4.0);
  }

  if (at.z < 0.2 && at.x > -0.3) {
    nearer(best, part, tail3(at, vec3(0.3, -0.72, -0.72), vec3(0.78, -0.72, -0.5), vec3(1.08, -0.42, -0.34), vec3(1.12, 0.06, -0.3), 0.12, 0.085, 0.08), 3.0);
  }

  return best;
}
#endif

#if FIGURE == 5
/* A rat: round ears (u_breed.x their size), low on its sides for a dumbo (y), a pointed snout (z its length), small paws and a long bare tail. */
float animal(vec3 at, out float part) {
  vec3 side = vec3(abs(at.x), at.yz);
  vec3 ear = mix(vec3(0.6, 0.7, -0.08), vec3(0.88, 0.3, 0.06), u_breed.y);
  vec3 facing = normalize(mix(vec3(0.35, 0.15, 1.0), vec3(0.8, 0.1, 0.7), u_breed.y));
  vec3 from = side - ear * u_blob;
  float squeeze = dot(from, facing);
  float best = at.y > -0.25 ? lump(from - facing * squeeze + facing * squeeze / 0.22, vec3(0.3 * u_breed.x)) * 0.22 : -0.13 - at.y;

  part = 1.0;

  if (at.z > 0.2) {
    nearer(best, part, strand(at, vec3(0.0, -0.1, 0.5 * u_blob.z), vec3(0.0, -0.2, u_blob.z + 0.34 * u_breed.z), 0.44, 0.1), 2.0);
    nearer(best, part, length(side - vec3(0.27, -0.8 * u_blob.y, 0.62)) - 0.1, 5.0);
  }

  if (at.z < 0.0) {
    nearer(best, part, tail3(at, vec3(0.0, -0.7, -0.78), vec3(0.3, -0.9, -1.1), vec3(0.8, -0.95, -1.25), vec3(1.25, -0.86, -1.2), 0.075, 0.025, 0.06), 3.0);
  }

  return best;
}
#endif

#if FIGURE == 6
/* A dog: ears (u_breed.x 0 floppy, 1 pricked, 2 folded), a muzzle (y its length), a tail (z 0 a wagging stub, 1 curled over the back). */
float animal(vec3 at, out float part) {
  vec3 side = vec3(abs(at.x), at.yz);
  float best = 9.0;

  if (at.y < -0.5) {
    best = -0.4 - at.y;
  } else if (u_breed.x < 0.5) {
    // Floppy: a flat lobe hanging from the top of the head down its side, widening toward its end.
    best = boundCone(side, vec3(0.6 * u_blob.x, 0.6 * u_blob.y, 0.04), vec3(1.0 * u_blob.x, -0.1, 0.16), 0.12, 0.25, vec3(1.0, 0.1, 0.35), 0.42);
  } else if (u_breed.x < 1.5) {
    vec3 base = vec3(0.48 * u_blob.x, 0.64 * u_blob.y, 0.0);
    best = boundCone(side, base, base + vec3(0.22, 0.56, -0.05), 0.36, 0.07, vec3(0.2, 0.0, 1.0), 0.45);
  } else {
    // Folded: a small flap at each corner of the head, folded over forward and down.
    best = boundCone(side, vec3(0.56 * u_blob.x, 0.6 * u_blob.y, 0.02), vec3(0.84 * u_blob.x, 0.4, 0.3), 0.2, 0.15, vec3(0.45, 0.55, 0.7), 0.42);
  }

  part = 1.0;
  nearer(best, part, lump(at - vec3(0.0, -0.25, 0.62 * u_blob.z + 0.3 * u_breed.y), vec3(0.42, 0.3, 0.3)), 2.0);

  if (at.z < 0.0) {
    if (u_breed.z > 0.5) {
      vec3 ring = at - vec3(0.0, 0.22, -0.96 * u_blob.z);
      ring.yz = turn(ring.yz, 0.7);
      nearer(best, part, length(vec2(length(ring.xy) - 0.2, ring.z)) - 0.1, 3.0);
    } else {
      float wag = sin(u_time * 7.0) * 0.16;
      nearer(best, part, strand(at, vec3(0.0, -0.45, -0.86 * u_blob.z), vec3(wag, -0.05, -1.12 * u_blob.z), 0.11, 0.05), 3.0);
    }
  }

  return best;
}
#endif

#if FIGURE == 7
/* A hamster: cheek pouches (u_breed.x how full), small round ears (y their size), little paws held up and feet. */
float animal(vec3 at, out float part) {
  vec3 side = vec3(abs(at.x), at.yz);
  vec3 ear = side - vec3(0.5 * u_blob.x, 0.74 * u_blob.y, 0.06);
  ear.xy = turn(ear.xy, -0.4);
  float best = lump(ear, vec3(0.18, 0.16, 0.08) * u_breed.y);

  part = 1.0;
  nearer(best, part, lump(side - vec3(0.56 * u_blob.x, -0.24, 0.5), vec3(0.36, 0.3, 0.32) * u_breed.x), 4.0);
  nearer(best, part, length(side - vec3(0.2, -0.5, 0.88 * u_blob.z)) - 0.09, 5.0);
  nearer(best, part, lump(side - vec3(0.36, -0.86 * u_blob.y, 0.5), vec3(0.13, 0.08, 0.15)), 9.0);

  return best;
}
#endif

#if FIGURE == 8
/* A panda: round ears, a short muzzle, arms and feet (u_breed.x a cub: rounder, with smaller arms). */
float animal(vec3 at, out float part) {
  vec3 side = vec3(abs(at.x), at.yz);
  float cub = u_breed.x;
  float best = lump(side - vec3(0.6 * u_blob.x, 0.72 * u_blob.y, -0.04), vec3(0.27, 0.26, 0.17) * mix(1.0, 1.12, cub));

  part = 1.0;
  nearer(best, part, lump(at - vec3(0.0, -0.24, 0.76 * u_blob.z), vec3(0.32, 0.22, 0.24)), 2.0);
  nearer(best, part, lump(side - vec3(0.74 * u_blob.x, -0.46, 0.36), vec3(0.24, 0.32, 0.24) * mix(1.0, 0.8, cub)), 5.0);
  nearer(best, part, lump(side - vec3(0.42, -0.84 * u_blob.y, 0.44), vec3(0.24, 0.16, 0.26) * mix(1.0, 0.85, cub)), 9.0);

  return best;
}
#endif

#if FIGURE == 9
/* An owl: ear tufts (u_breed.x their size), a fluffy chest (y), wings folded at its sides, a small hooked beak and feet. */
float animal(vec3 at, out float part) {
  vec3 side = vec3(abs(at.x), at.yz);
  float best = 9.0;

  part = 7.0;

  if (u_breed.x > 0.0) {
    vec3 base = vec3(0.38 * u_blob.x, 0.76 * u_blob.y, 0.12);
    best = at.y > 0.4 ? boundCone(side, base, base + vec3(0.26, 0.5, -0.06) * u_breed.x, 0.2, 0.02, vec3(0.15, 0.0, 1.0), 0.35) : 0.52 - at.y;
  }

  vec3 wing = side - vec3(0.84 * u_blob.x, -0.16, -0.1);
  wing.xy = turn(wing.xy, -0.12);
  nearer(best, part, lump(wing, vec3(0.2, 0.56, 0.5)), 8.0);
  nearer(best, part, strand(at, vec3(0.0, 0.0, 0.86 * u_blob.z), vec3(0.0, -0.2, 1.06 * u_blob.z), 0.1, 0.018), 6.0);
  nearer(best, part, lump(side - vec3(0.24, 0.09 - u_blob.y, 0.42), vec3(0.11, 0.07, 0.15)), 9.0);

  if (u_breed.y > 0.0) {
    nearer(best, part, lump(at - vec3(0.0, -0.42, 0.52), vec3(0.6, 0.48, 0.44) * u_breed.y), 4.0);
  }

  return best;
}
#endif
`;

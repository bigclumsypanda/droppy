/**
 * In the head's own space (a round body's radius is 1). The shader's `figure` holds the same numbers
 * (`CompanionBodyShaders`): change both together.
 */
export const COMPANION_BODY_SHAPES = Object.freeze(
  {
    /** A strand from inside the ball to its point. */
    tip: { from: [0, 0.66, 0], to: [0.1, 1.42, 0], thick: 0.72, thin: 0.035, melt: 0.09 },
    cube: { half: 0.84, round: 0.3 },
    /** A box `half` wide squeezed from `bottom` to `top`; `slack` is what the squeezing takes from the distance. */
    trapezoid: { half: 0.8, high: 0.84, bottom: 1, top: 0.6, round: 0.3, slack: 0.72 },
    /**
     * The cushion thins from `domeFrom` to `domeTo` by the distance from the middle, not from the outline, whose corners
     * would show as creases.
     */
    star: { reach: 0.8, waist: 0.66, round: 0.27, deep: 0.34, domeFrom: 0.05, domeTo: 0.9, slack: 0.7 },
    /** cos and -sin of 36 degrees: what a five-pointed star is folded by. */
    starFold: [0.809016994375, -0.587785252292],
  } as const,
);

/**
 * Directions from the body's middle where each thing sits on a round body; on another body it sits where that
 * direction meets the surface (`CompanionAnchors`).
 */
export const COMPANION_ANCHOR_DIRECTIONS = Object.freeze(
  {
    temple: [0.5, 0.62, 0.6],
    tail: [0.52, 0.56, -0.4],
    /** An eye: the face is as large as the body is far away there. */
    eye: [0.27, 0.1, 0.96],
  } as const,
);

/**
 * Round the neck (`over` above the body's lowest point), and on the body's front at these places beside (x) and above
 * (y) the neck's height.
 */
export const COMPANION_NECK = Object.freeze(
  {
    over: 0.5,
    /** A bow tie, the clasp of a cape, a cup of the headphones (the other is its mirror), the hanging end of a scarf. */
    tie: [0, -0.07],
    clasp: [0, 0.03],
    cup: [0.58, -0.04],
    end: [0.33, -0.22],
  } as const,
);

/**
 * A bangs lies on the forehead, on the body's front: its middle lock this far over the eyes but no nearer the
 * top of the head than `underTop`, and a lock at each side, `aside` from the middle and a little lower.
 */
export const COMPANION_FRINGE = Object.freeze({ overEyes: 0.66, underTop: 0.24, aside: 0.35, lower: 0.08 });

/**
 * A tuft's side spikes: how far from the body's axis they stand (farther on a tip, which stands in the middle),
 * how deep they are rooted, and how much lower the head may be there for its top to count as broad (a middle spike
 * stands on a broad top only).
 */
export const COMPANION_TUFT = Object.freeze({ aside: 0.2, asideOfTip: 0.3, sunk: 0.08, broadWithin: 0.14 });

/** Hats are above this height and outfits below it on a round body; it is lower where the bow at the temple sits lower, less this much. */
export const COMPANION_SPLIT = Object.freeze({ high: 0.3, underTemple: 0.25 });

/** How a body's sinking when it rolls is measured (`CompanionAnchorSet.sinks`): at every `step` radians up to `steps` of them. */
export const COMPANION_SINK = Object.freeze({ step: 0.05, steps: 10 });

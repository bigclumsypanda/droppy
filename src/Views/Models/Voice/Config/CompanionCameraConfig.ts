/**
 * Distance from the body's middle, lens width, and how far up the canvas the body's middle is. Anything the companion
 * places on the page is projected with the same numbers.
 */
export const COMPANION_CAMERA = Object.freeze({ distance: 4.2, lens: 0.306, body: 0.8 });

/** In the head's own axes (a round body's radius is 1); it turns with the head. */
export const COMPANION_BUBBLE_SPOT = Object.freeze({ across: 0, over: 0.3, forward: 0.25 });

/**
 * In the head's own axes: on the body's front, `down` this share of the way from its middle to its lowest point. It
 * turns with the body.
 */
export const COMPANION_WORN_SPOT = Object.freeze({ down: 0.62, forward: 0.82 });

/** Over the body's top; it turns with the head. */
export const COMPANION_CROWN_SPOT = Object.freeze({ over: 0.42 });

/**
 * The floating Droppy's own size, in CSS pixels at 100 %: its bubble, name tag and captions are sized for a companion
 * this large, and a larger one that keeps their proportions (the Droppy page's portrait) enlarges them by as much.
 */
export const COMPANION_FLOATING_SIZE = 112;

/** How the bubble hangs at its spot: its tail's point is this far in from its left edge, and it is turned in this much perspective (px). */
export const COMPANION_BUBBLE_HOLD = Object.freeze({ tail: 12, perspective: 360 });

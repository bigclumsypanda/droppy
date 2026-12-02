import type { CompanionPose } from "../Interfaces/CompanionPose";
import type { VoicePhase } from "../Interfaces/VoiceSnapshot";

/**
 * Speaking, it looks straight at the user (it follows neither the pointer nor a glance). The feeling of the words is
 * another layer over these (`COMPANION_EXPRESSIONS`).
 */
export const COMPANION_POSES: Readonly<Record<VoicePhase, CompanionPose>> = {
  idle: { ripple: 0.008, gain: 0, speed: 0.5, hue: 0, swirl: 0, eyes: 1, roll: 0, attention: 1 },
  listening: { ripple: 0.012, gain: 0.04, speed: 0.8, hue: 1, swirl: 0, eyes: 1.14, roll: 0.14, attention: 0.6 },
  thinking: { ripple: 0.02, gain: 0, speed: 1.5, hue: 0.35, swirl: 1, eyes: 0.82, roll: -0.06, attention: 0 },
  speaking: { ripple: 0.012, gain: 0.035, speed: 1, hue: 0, swirl: 0, eyes: 1, roll: 0, attention: 0 },
};

export const COMPANION_MOTION = Object.freeze({
  /** How fast a pose is taken (per second, exponential): unhurried, so going into thinking and out of it is a turn, not a cut. */
  poseRate: 3.5,
  levelRise: 18,
  levelFall: 6,
  mouthRise: 30,
  mouthFall: 14,
  gazeRate: 5,
  /** The farthest the head turns, in radians. */
  maxYaw: 0.5,
  maxPitch: 0.32,
  /** How far away, in pixels, the pointer turns the head all the way. */
  pointerReach: 520,
  /** Seconds between blinks (a random moment in the range) and how long one takes. */
  blinkEvery: [1.6, 4.4] as const,
  blinkFor: 0.18,
  /** How often a blink is followed at once by a second one, as living eyes do, and how soon. */
  doubleBlink: 0.25,
  doubleBlinkIn: 0.12,
  /**
   * The longest step of time one frame may take, in seconds. While the video
   * card is busy the companion is drawn a few times a second: a step capped
   * low would slow it down with the frames, and a blink would hold its eyes
   * shut for seconds.
   */
  longestStep: 0.25,
  /** Seconds between the glances it takes by itself. */
  glanceEvery: [2.5, 6] as const,
  thinkingGaze: { x: 0.55, y: 0.75, drift: 0.7 },
});

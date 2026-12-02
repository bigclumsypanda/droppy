import type { ObserverTuning } from "../Interfaces/ObserverTuning";

export const OBSERVER_CONFIG = Object.freeze({
  /** Share of the print's cells that must change for the screen to count as changed. */
  changedShare: 0.04,
  /** Brightness change of one print cell, 0..255. */
  cellChange: 14,
  /** Nothing changed for this long: the agent hears so, without a picture. */
  quietMs: 60_000,
  /**
   * A watching turn ended without the agent ending observer mode (the user cut in, a Stop): it ends after this long
   * without a new turn.
   */
  graceMs: 25_000,
  /** Pixels. */
  glanceSide: 1024,
  /** The screen taken as the user began to speak goes with their words if their turn starts within this long. */
  spokenScreenMs: 120_000,
  /** Heard sound is sent this often… */
  soundEveryMs: 18_000,
  /** …unless something is being said: it has this long to pause before it is cut and sent. */
  soundGraceMs: 3000,
  soundCheckMs: 250,
  /** Where Droppy's own voice is not left out of the capture, sound this soon after Droppy spoke is its echo. */
  ownVoiceTailMs: 600,
  /** Unless the agent asks otherwise. */
  storyboard: { count: 6, perSecond: 3, maxCount: 16, maxPerSecond: 10 },
  /** Recording on and on: frames a second, changed frames kept for a look, each frame's longest side. */
  recording: { perSecond: 2, frames: 8, side: 768 },
});

export const OBSERVER_TUNING_DEFAULT: ObserverTuning = Object.freeze({
  pictureSide: OBSERVER_CONFIG.glanceSide,
  storyboardSide: OBSERVER_CONFIG.glanceSide,
  frames: OBSERVER_CONFIG.storyboard.count,
  framesPerSecond: OBSERVER_CONFIG.storyboard.perSecond,
  changedShare: OBSERVER_CONFIG.changedShare,
  quietMs: OBSERVER_CONFIG.quietMs,
  soundEveryMs: OBSERVER_CONFIG.soundEveryMs,
  recordEveryMs: 1000 / OBSERVER_CONFIG.recording.perSecond,
  recordFrames: OBSERVER_CONFIG.recording.frames,
  recordSide: OBSERVER_CONFIG.recording.side,
});

export const OBSERVER_NUDGE = "Observer mode is on: go on with your work, call watch_screen to wait for the next look, or watch_screen with stop: true to end it.";

export const OBSERVER_UNHEARD =
  "[The user did not hear that: only say is heard, plain text stays unspoken in the chat. Say what they should hear with say. Observer mode is on: call watch_screen to go on watching (beside the say), or watch_screen with stop: true to end it.]";

export const OBSERVER_NOTE =
  "Observer mode is on: you were watching the user's screen (watch_screen), and the picture with their message is their screen as they spoke. Answer them; it stays on while you work, new looks coming with your calls' results. Call watch_screen to wait for the next, or with stop: true to end it.";

export const OBSERVER_REQUEST = "[The user switched on observer mode: call watch_screen and talk about what they do on their screen.]";

export const OBSERVER_RECORD_REQUEST =
  "[The user switched on observer mode with the screen recorded on and on: call watch_screen and talk about what happens there. Each look brings every frame that changed since the last one, on one sheet.]";

export const OBSERVER_GOES_ON = "[Observer mode goes on: call watch_screen.]";

export const SPOKEN_SCREEN_NOTE = "[The picture with this message is the user's screen as they began to speak.]";

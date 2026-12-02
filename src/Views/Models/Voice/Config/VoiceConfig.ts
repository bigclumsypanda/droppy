import type { HeardSpeech } from "../Interfaces/HeardSpeech";
import type { WhiteboardCues } from "../Interfaces/WhiteboardCues";

export const VOICE_CONFIG = Object.freeze({
  /** For a caption whose voice failed. */
  readingCharsPerSecond: 15,
  /** The guess a caption is paced by until a sentence generated in parts is whole. */
  spokenCharsPerSecond: 13,
  rateSampleSeconds: 1.5,
  /**
   * Counted from when the voice was last heard, not when its words were recognized: recognizing (half a second and more
   * on the GPU) is part of the wait.
   */
  endOfTurnSilenceMs: 1100,
  listenTimeoutCheckMs: 5_000,
  /** The capture worklet resamples to it. */
  sampleRate: 16_000,
  /** 30 s at 16 kHz, for a model that hears. */
  maxAudioSamples: 16_000 * 30,
  /** Said captions kept; those still to be heard are all kept. */
  keptSentences: 3,
  orbEdgePoints: 120,
  /** The middle ones follow the voice most. */
  meterBars: [0.5, 0.85, 1, 0.7, 0.45],
});

export const SILENT_SPEECH: HeardSpeech = { finals: [], partial: "", speaking: false };

export const OPEN_CUES: WhiteboardCues = { turn: 0, open: true, started: [] };

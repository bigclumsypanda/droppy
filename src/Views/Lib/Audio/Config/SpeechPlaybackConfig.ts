export const SPEECH_PLAYBACK = Object.freeze({
  /** A breath between sentences, in seconds. */
  gapSeconds: 0.12,
  /**
   * Speech this far behind (seconds of audio queued and not yet heard) is late for what the agent already does:
   * every pause asked for shrinks to `gapSeconds` until it catches up.
   */
  backlogSeconds: 1.5,
  /** How soon a part that came late (the one before it has ended) starts, in seconds. */
  lateStartSeconds: 0.01,
  /** How soon speech starts while the output is already playing, in seconds. */
  startSeconds: 0.03,
  /**
   * How soon speech starts after silence, in seconds. An output gone quiet (a Bluetooth headset, an HDMI receiver) takes
   * a moment to open again and swallows the first syllable; a noise bed far below hearing plays through that moment.
   */
  wakeSeconds: 0.18,
  /** The wake bed's level: about −80 dB, far below hearing, yet not digital silence. */
  wakeLevel: 0.0001,
  /**
   * Seconds kept after the last sample, on top of the output's latency, before speech counts as heard: opening the
   * microphone at once can cut the last word (a headset changes its mode).
   */
  tailSeconds: 0.25,
});

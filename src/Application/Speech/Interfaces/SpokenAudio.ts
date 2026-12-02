/** Mono samples at their own rate. */
export interface SpokenAudio
{
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

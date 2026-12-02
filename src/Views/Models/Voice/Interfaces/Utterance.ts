/** Audio at 16 kHz, for models that hear. */
export interface Utterance
{
  readonly text: string;
  readonly audio: Float32Array;
}

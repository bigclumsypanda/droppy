/** One effect's nodes between the voice and the output. */
export interface EffectChain
{
  readonly input: AudioNode;
  readonly output: GainNode;
  /** Seconds it is still heard after the voice ends (an echo, a hall), down to `audibleTail`. */
  readonly tailSeconds: number;
  /** Its oscillators stop and its nodes let go. */
  readonly dispose: () => void;
}

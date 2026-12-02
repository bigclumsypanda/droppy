/**
 * A finished turn as the model saw it, in Pi's provider-neutral message shape. Replayed byte-identical so the provider's
 * prompt cache and reasoning signatures hold.
 */
export interface AgentTurnReplay
{
  readonly messages: readonly Readonly<Record<string, unknown>>[];
  readonly leading?: Readonly<Record<string, unknown>>;
  /**
   * Earlier whole turns that went to the model as their words when this turn ran; its reasoning holds only while that
   * stays so.
   */
  readonly droppedTurns?: number;
}

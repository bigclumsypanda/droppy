/**
 * The abort reason when the user's new message cut into a turn, rather than the user stopping it: tools end their work
 * the way an interruption asks (a command goes on in the background), and the turn is recorded as interrupted.
 */
export class TurnInterruption extends Error
{
  constructor()
  {
    super("interrupted by the user's new message");
    // Read as an abort wherever an abort is told apart from a failure.
    this.name = "AbortError";
  }

  static of(signal: AbortSignal | undefined): boolean
  {
    return signal?.aborted === true && signal.reason instanceof TurnInterruption;
  }
}

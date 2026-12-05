export interface TurnState
{
  readonly running: boolean;
  /** A mouse or keys call is under way, or the agent's desktop session is on. */
  readonly controlling: boolean;
  /** A new turn would cut Droppy's last answer short. */
  readonly speaking: boolean;
  readonly toldStop: boolean;
}

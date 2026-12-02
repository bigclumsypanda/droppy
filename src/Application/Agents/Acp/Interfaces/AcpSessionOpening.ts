export interface AcpSessionOpening
{
  readonly cwd: string;
  /** Read only when a session opens. */
  readonly instructions: () => string;
  /** The companion's name and instructions as one text: a session opens again when they changed. */
  readonly persona: string;
  /** Sorted. */
  readonly disallowed: readonly string[];
  /** A session already open keeps what it has. */
  readonly muted: readonly string[];
  /** Null: the agent's model of choice. */
  readonly model: string | null;
  /** Null: as it is. */
  readonly effort: string | null;
}
